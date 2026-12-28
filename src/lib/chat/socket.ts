import { io, type Socket } from "socket.io-client";
import { env } from "@/config/env";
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
 * One shared connection. The access token goes in the handshake `auth`
 * payload (read fresh on every reconnect). The backend must read
 * `socket.handshake.auth.token`; see the README for the middleware snippet.
 */
export function getChatSocket(): Socket {
  if (!socket) {
    socket = io(resolveSocketUrl(), {
      auth: (cb) => cb({ token: getToken() }),
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });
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

/** Emits and resolves with the `data` of the server acknowledgement. */
export function emitWithAck<T>(sock: Socket, event: string, payload: unknown): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    sock.timeout(10_000).emit(event, payload, (error: Error | null, ack?: SocketAck<T>) => {
      if (error) return reject(new Error("The server did not respond. Please try again."));
      if (!ack?.success) return reject(new Error(ack?.message ?? `${event} failed`));
      resolve(ack.data as T);
    });
  });
}
