import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { getUserDataApi, loginApi, logoutApi } from "@/api/auth.api";
import { ApiError, setUnauthorizedHandler } from "@/lib/http";
import { disconnectChatSocket } from "@/lib/chat/socket";
import { queryClient } from "@/lib/queryClient";
import { clearToken, decodeToken, getRefreshToken, isTokenExpired, loadToken, saveRefreshToken, saveToken } from "@/lib/session";
import { APP_ROLES, type UserData, type UserRole } from "@/types/auth";

/**
 * booting      reading the keychain / checking the session
 * signedOut    no valid session
 * needsSetup   signed in, but the account must finish setup on the web portal
 * signedIn     ready
 * unreachable  could not verify the session (offline); offer a retry
 */
export type AuthStatus = "booting" | "signedOut" | "needsSetup" | "signedIn" | "unreachable";

interface AuthContextValue {
  status: AuthStatus;
  user: UserData | null;
  /** STUDENT or TEACHER once signed in. */
  role: UserRole | null;
  /** Why the session ended, for example "Your account has been SUSPENDED". Cleared on the next sign-in. */
  sessionNotice: string | null;
  signIn: (uid: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  retry: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const UNSUPPORTED_ROLE = "This app is for students and teachers. Please use the web portal for your account.";

const isSupportedRole = (role?: string): role is UserRole => APP_ROLES.includes(role as UserRole);

function statusFor(user: UserData): AuthStatus {
  // Same order as the web AuthGuard: password first, then email.
  if (user.isFirstPasswordChanged === false) return "needsSetup";
  if (user.isEmailVerified === false) return "needsSetup";
  return "signedIn";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("booting");
  const [user, setUser] = useState<UserData | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const signingOut = useRef(false);

  const endSession = useCallback(async (notice?: string) => {
    setSessionNotice(notice ?? null);
    disconnectChatSocket();
    await clearToken();
    queryClient.clear(); // never leak one student's data into the next session
    setUser(null);
    setStatus("signedOut");
  }, []);

  const bootstrap = useCallback(async () => {
    const token = await loadToken();
    // An old access token is renewed with the refresh token by the first request below
    if (!token || (isTokenExpired(token) && !getRefreshToken())) {
      await endSession();
      return;
    }

    try {
      const data = await getUserDataApi();
      if (!isSupportedRole(data.role)) {
        await endSession();
        return;
      }
      setUser(data);
      setStatus(statusFor(data));
    } catch (error) {
      if (error instanceof ApiError && error.isNetwork) {
        setStatus("unreachable");
      } else {
        await endSession();
      }
    }
  }, [endSession]);

  useEffect(() => {
    // Reads the keychain (an external system) once on launch; state is set after the awaits.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void bootstrap();
  }, [bootstrap]);

  // Any 401 from the API ends the session.
  useEffect(() => {
    setUnauthorizedHandler((reason) => {
      if (signingOut.current) return;
      void endSession(reason);
    });
    return () => setUnauthorizedHandler(null);
  }, [endSession]);

  const signIn = useCallback(
    async (uid: string, password: string) => {
      setSessionNotice(null);
      const { accessToken, refreshToken } = await loginApi({ uid: uid.trim(), password });
      if (!accessToken) throw new Error("Sign-in succeeded but no access token was returned.");

      // Reject staff and admin accounts before anything is stored.
      const claims = decodeToken(accessToken);
      if (!isSupportedRole(claims?.role)) throw new Error(UNSUPPORTED_ROLE);

      await saveToken(accessToken);
      if (refreshToken) await saveRefreshToken(refreshToken);

      try {
        const data = await getUserDataApi();
        if (!isSupportedRole(data.role)) throw new Error(UNSUPPORTED_ROLE);
        queryClient.clear();
        setUser(data);
        setStatus(statusFor(data));
      } catch (error) {
        await clearToken();
        throw error;
      }
    },
    []
  );

  const signOut = useCallback(async () => {
    signingOut.current = true;
    try {
      await logoutApi().catch(() => undefined); // best effort; the token is dropped either way
      await endSession();
    } finally {
      signingOut.current = false;
    }
  }, [endSession]);

  const value = useMemo(
    () => ({
      status,
      user,
      role: user && isSupportedRole(user.role) ? user.role : null,
      sessionNotice,
      signIn,
      signOut,
      retry: () => {
        setStatus("booting");
        void bootstrap();
      },
    }),
    [status, user, sessionNotice, signIn, signOut, bootstrap]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
