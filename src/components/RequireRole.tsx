import { Redirect } from "expo-router";
import { useAuth } from "@/context/AuthContext";

/**
 * Keeps a screen to one role. The server enforces the same rule on every
 * endpoint; this stops a wrong-role user (for example through a deep link)
 * from landing on a screen whose requests would only be refused.
 * Wrap the screen so its queries never start for the wrong role.
 */
export function RequireRole({ role, children }: { role: "STUDENT" | "TEACHER"; children: React.ReactNode }) {
  const { role: current } = useAuth();
  if (current !== role) return <Redirect href={current === "TEACHER" ? "/teacher" : "/"} />;
  return <>{children}</>;
}
