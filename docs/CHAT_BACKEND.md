# Chat: what the backend needs for the mobile app

The mobile app uses the same endpoints and Socket.IO events as the web chat
(including the rich-media upgrade). The server changes below are the only
things the app needs that the web app did not.

## 1. Apply the zip's backend changes (if not done yet)
Copy the files from `chat-media-upgrade/backend/courseChat/` and run the migration:

```bash
npx prisma migrate dev --name add_chat_attachments && npx prisma generate
```
This adds nullable columns to `chat_messages` (`fileUrl`, `fileName`, `filePublicId`,
`fileMimeType`, `fileSize`, `fileResourceType`). No enum change is needed.

No new npm packages or environment variables are needed on the server.
Cloudinary refuses public links to PDF, ZIP and Office files, so the app downloads documents through
`GET /chat/messages/:messageId/download`, like the web. The Media and files screen reads
`GET /chat/groups/:groupId/files?kind=media|document&cursor=&limit=`. Behind nginx set `client_max_body_size 16m;`.

## 2. REST auth must accept a Bearer token
The web app authenticates with an httpOnly cookie. The app sends
`Authorization: Bearer <accessToken>` (the token from `POST /auth/login`).
In your `auth` middleware, read the token from either place:

```ts
const header = req.headers.authorization;
const token =
  (header?.startsWith("Bearer ") ? header.slice(7) : undefined) ??
  req.cookies?.<YOUR_COOKIE_NAME>;
```
This covers every chat route, including `POST /chat/groups/:groupId/attachments`.

## 3. Socket.IO handshake must accept the token
The app connects with `io(url, { auth: { token } })` and re-reads the token on each reconnect.
Where you create the `Server` and set `socket.data.user`, accept it from the handshake
as well as the cookie:

```ts
io.use((socket, next) => {
  try {
    const token =
      (socket.handshake.auth?.token as string | undefined) ??
      parseCookie(socket.handshake.headers.cookie ?? "")[<YOUR_COOKIE_NAME>];
    if (!token) return next(new Error("Unauthorized"));

    const payload = jwt.verify(token, config.jwt_access_secret) as { id: string };
    socket.data.user = { id: payload.id }; // SocketUser.id is the users.id used by chatServices
    next();
  } catch {
    next(new Error("Unauthorized"));
  }
});
```
`registerCourseChatEvents` itself needs no change.

## 4. Optional: a "my groups" endpoint (recommended)
There is no endpoint that lists a student's chat groups or unread counts, so the app builds the
chat list from the registered courses: one `GET /chat/groups/by-course/:offeredCourseId` and one
`GET /chat/groups/:groupId/messages?limit=30` per course. Unread counts are therefore capped at 30.
A single endpoint would replace all of that:

```
GET /chat/my-groups  ->  [{ group, lastMessage, unreadCount }]
```
(`unreadCount` = messages in the group not sent by me with no `MessageReadReceipt` for my member id.)

## 5. Chat groups must exist
`POST /chat/create-chat-group { offeredCourseId }` creates a group. A course with no group shows
"Chat isn't available yet" in the app.

## Mobile environment variables
- `EXPO_PUBLIC_API_BASE_URL`: already required.
- `EXPO_PUBLIC_SOCKET_URL` (optional): Socket.IO origin. Defaults to the origin of the API URL.
- Plain `http://` works in Expo Go on your LAN. Production builds need https/wss (iOS App Transport
  Security and Android cleartext rules).
