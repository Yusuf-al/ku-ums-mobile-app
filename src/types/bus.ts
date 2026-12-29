export type BusDeviceStatus = "UNBOUND" | "PENDING_APPROVAL" | "APPROVED" | "REVOKED";

/** What students and teachers get: where the bus is, nothing about its people or phone. */
export interface PublicBus {
  id: string;
  busId: string;
  registrationNumber: string;
  route: string;
  isTrackingActive: boolean;
  latitude: number | null;
  longitude: number | null;
  speed: number | null;
  heading: number | null;
  /** ISO time of the last position. */
  updatedAt: string | null;
}

export interface LiveBusList {
  /** The server clock when the list was made, to correct a wrong phone clock. */
  serverTime: string;
  /** A position older than this counts as "not live". */
  liveWindowMs: number;
  data: PublicBus[];
}

/** Socket events "bus:location" and "bus:status". */
export interface BusLiveUpdate {
  id: string;
  busId: string;
  isTrackingActive: boolean;
  latitude: number | null;
  longitude: number | null;
  speed: number | null;
  heading: number | null;
  updatedAt: string | null;
}

export interface BusSummary {
  id: string;
  busId: string;
  registrationNumber: string;
  route: string;
  isTrackingActive: boolean;
}

export interface BusLoginResult {
  status: BusDeviceStatus;
  /** null while the phone waits for approval. */
  token: string | null;
  bus: BusSummary;
}

export interface BusMe extends BusSummary {
  deviceStatus: BusDeviceStatus;
  lastUpdatedAt: string | null;
}

export interface LocationPayload {
  latitude: number;
  longitude: number;
  speed?: number;
  heading?: number;
}

export type BusFreshness = "live" | "stale" | "idle";
