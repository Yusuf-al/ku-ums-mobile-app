# Bus tracking

Live position of the university buses. Bus staff share the position from one approved phone; students and teachers watch it in the app (More > Bus tracking). The web portal only manages the buses (Super Admin > Bus Tracking).

## Who does what

| Who | Where | What |
| --- | --- | --- |
| Super Admin | Web portal, Bus Tracking | Add / edit / deactivate buses, set the passkey, approve / revoke / reset the phone |
| Bus staff | App, login screen > "Bus driver or staff?" | Sign in with the Bus ID (or registration number) and passkey, start / stop sharing |
| Student, teacher | App, More > Bus tracking | See the live buses on a map |

Bus staff are **not users**: there is no row in `users`, no user token, and signing in as bus staff never touches a student or teacher session. The bus token and the user token are different JWTs and each backend guard refuses the other.

## One bus, one phone

1. The first sign-in from a phone sends its device id. The bus goes to `PENDING_APPROVAL`. The phone gets no token and cannot share.
2. The Super Admin approves it on the web. Only then `deviceUniqueId` is set (unique) and the next sign-in returns a token.
3. Every bus request carries `Authorization: Bearer <bus token>` and `X-Device-Id`. The server compares both with the approved phone on every request, so Revoke / Reset / Deactivate stop a phone at once, even with a valid token.
4. A different phone is refused until the Super Admin resets the bus (lost or replaced phone).

The device id is the Android ID / iOS vendor id (or a random id kept in the secure store). It is an identifier, not a secret: the approval is what protects the bus.

## How the position travels

```
bus phone --POST /bus/location (every 2 s, 10 s when standing)--> API --> database (latest position only)
                                                 \--> Socket.IO "bus:location" / "bus:status" --> viewers
viewers   --GET /bus/live (every 5 s)--------> API
```

The bus phone sends its position over normal HTTPS requests. Viewers get each position over Socket.IO, and also fetch the list every 5 seconds as a safety net. The marker glides from one position to the next.

Before a reading is sent, `src/lib/bus/gps.ts` drops poor and impossible ones and keeps a standing bus in one place.

A position older than 2 minutes counts as "No recent signal"; a bus that is not sharing is "Not running" and has no marker.

## Limits to know

- On Android, sharing goes on with the screen locked or another app open: a foreground service with a permanent notification keeps it running (`src/lib/bus/sharing.ts`). Closing the app from the recent apps list stops it. Some phones also need Battery set to Unrestricted for the app.
- In Expo Go and on iOS, the app has to stay open; the screen is kept on.
- The viewer's own position (blue dot) stays on the phone.
- Only the latest position is stored. There is no trip history.
- The map is Leaflet with OpenStreetMap tiles inside a WebView: no API key. Keep the usage small (a university's students), and see https://operations.osmfoundation.org/policies/tiles/ before a very large rollout; a tile provider can be set in `src/lib/bus/mapHtml.ts`.
- Students and teachers see the Bus ID, registration number, route and position. Driver and staff names and phones are never sent to them.
- Five wrong passkeys lock a bus's sign-in for 15 minutes. A new passkey or a reset lifts the lock.

## Setup

- Backend: apply `bus-tracking-backend.patch`, run `npx prisma migrate deploy` (migration `20261229180000_buses`), rebuild (`npm run build`, `dist/` is committed) and deploy. Optional env `JWT_BUS_SECRET`; without it the bus token secret is derived from `JWT_ACCESS_SECRET`.
- Web: apply `bus-tracking-frontend.patch`. Super Admin menu > Bus Tracking.
- App: `npm install`, and rebuild the native app (new native modules: `expo-location`, `expo-device`, `expo-application`, `expo-keep-awake`, `expo-task-manager`, `react-native-webview`). Expo Go includes them for testing.
- Background sharing needs the settings that `node scripts/enable-bus-background.mjs` writes to `app.json`.
