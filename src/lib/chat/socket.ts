import { io, type Socket } from "socket.io-client";
import { env } from "@/config/env";
import { refreshAccessToken } from "@/lib/http";
import { getToken } from "@/lib/session";
import type { SocketAck } from "@/types/chat";

/** Socket origin: EXPO_PUBLIC_SOCKET_URL, else the origin of the API base URL. */
function resolveSocketUrl(): string {
  if (env.socketUrl) return env.socketUrl;
  try {
    return new URL(env.apiBaseUrl).origin;
  } catch {
    return "";
  }
}

let socket: Socket | null = null;

/**
 * Socket.IO reconnects by itself after a network problem, but not after the server refused or
 * closed the connection, which is what happens when the access token has expired. Without this
 * the chat stays offline until the app is restarted.
 */
function reconnectWhenRefused(current: Socket) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let delay = 2_000;

  const reconnect = async () => {
    const refreshed = await refreshAccessToken();
    if (socket !== current || !getToken() || current.active) return;
    if (refreshed) current.connect();
    else schedule();
  };

  const schedule = () => {
    if (timer) return;
    timer = setTimeout(() => {
      timer = null;
      void reconnect();
    }, delay);
    delay = Math.min(delay * 2, 60_000);
  };

  current.on("connect", () => {
    delay = 2_000;
  });
  // `active` is false when Socket.IO will not try again on its own
  current.on("connect_error", () => {
    if (!current.active) schedule();
  });
  current.on("disconnect", (reason) => {
    if (reason === "io server disconnect") schedule();
  });
}

/**
 * One shared connection. The access token goes in the handshake `auth`
 * payload (read fresh on every reconnect). The backend must read
 * `socket.handshake.auth.token`; see the README for the middleware snippet.
 */
export function getChatSocket(): Socket {
  if (!socket) {
    socket = io(resolveSocketUrl(), {
      auth: (cb) => cb({ token: getToken() }),
      // Long polling needs every request to reach the same server, which Vercel does not promise
      transports: ["websocket"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });
    reconnectWhenRefused(socket);
  }
  return socket;
}

/** Called on sign-out so the next student never inherits the connection. */
export function disconnectChatSocket() {
  if (!socket) return;
  socket.removeAllListeners();
  socket.disconnect();
  socket = null;
}

/** No answer in time. The server may or may not have handled the event. */
export class SocketTimeoutError extends Error {}

/** Emits and resolves with the `data` of the server acknowledgement. */
export function emitWithAck<T>(sock: Socket, event: string, payload: unknown, timeoutMs = 10_000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    sock.timeout(timeoutMs).emit(event, payload, (error: Error | null, ack?: SocketAck<T>) => {
      if (error) return reject(new SocketTimeoutError("The server did not respond. Please try again."));
      if (!ack?.success) return reject(new Error(ack?.message ?? `${event} failed`));
      resolve(ack.data as T);
    });
  });
}
