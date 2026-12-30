import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getLiveBusesApi } from "@/api/bus.api";
import { getChatSocket } from "@/lib/chat/socket";
import { applyLiveUpdate, clockSkewMs, keepNewer, parseLiveUpdate, POLL_INTERVAL_MS } from "@/lib/bus/rules";
import type { LiveBusList } from "@/types/bus";

export const busKeys = { live: ["bus", "live"] as const };

/** The list plus the moment it arrived, to correct a wrong phone clock. */
export type LiveBusSnapshot = LiveBusList & { receivedAt: number };

/**
 * Students and teachers: every active bus with its last position.
 * The server pushes "bus:location" / "bus:status" over the same socket as the chat when it can,
 * and the list is fetched every few seconds anyway, so the map also works on a host without sockets.
 */
export function useLiveBuses() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const socket = getChatSocket();
    const subscribe = () => {
      socket.emit("bus:subscribe", {}, () => undefined);
    };
    const onUpdate = (payload: unknown) => {
      const update = parseLiveUpdate(payload);
      if (!update) return;
      queryClient.setQueryData<LiveBusSnapshot>(busKeys.live, (current) => (current ? applyLiveUpdate(current, update) : current));
    };

    subscribe(); // already connected
    socket.on("connect", subscribe);
    socket.on("bus:location", onUpdate);
    socket.on("bus:status", onUpdate);
    return () => {
      socket.off("connect", subscribe);
      socket.off("bus:location", onUpdate);
      socket.off("bus:status", onUpdate);
      socket.emit("bus:unsubscribe", {}, () => undefined);
    };
  }, [queryClient]);

  const query = useQuery({
    queryKey: busKeys.live,
    queryFn: async ({ signal }): Promise<LiveBusSnapshot> => {
      const list = await getLiveBusesApi({ signal });
      return keepNewer({ ...list, receivedAt: Date.now() }, queryClient.getQueryData<LiveBusSnapshot>(busKeys.live));
    },
    refetchInterval: POLL_INTERVAL_MS,
    retry: false,
  });

  const snapshot = query.data;
  const skewMs = snapshot ? clockSkewMs(snapshot.serverTime, snapshot.receivedAt) : 0;
  return { ...query, snapshot, skewMs };
}
