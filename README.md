# KU UMS (React Native / Expo): Student and Teacher app

Mobile app for the Khulna University UMS for **students and teachers only**, built from `ku-ums-frontend` and `ku-ums-backend`.
The web app is the source of truth: fields, rules and response shapes follow it. Quizzes stay on the web.
Expo SDK 58, Expo Router, TypeScript (strict), TanStack Query.

## Run

```bash
cp .env.example .env        # set EXPO_PUBLIC_API_BASE_URL (same value as NEXT_PUBLIC_BASE_API on web)
npm install
npx expo start              # press i / a, or scan with a development build
npm run typecheck && npm run lint && npm test
```
`expo-secure-store` and the rest of the stack work in Expo Go; for store builds use `eas build`.

## Structure

```
src/
  app/            Expo Router routes. Student: (tabs)/{index,schedule,attendance,results,more}, courses, assessments,
                  exam-routine, term-registration, upcoming-classes. Teacher: teacher/(tabs), teacher/attendance,
                  teacher/{create-assessment,edit-assessment,assessment}. Shared: chat, login, setup-required
  api/            typed service clients (auth, student, results, exam, term registration, teacher, chat)
  hooks/          React Query hooks + one central queryKeys map, pull-to-refresh, useNow
  context/        AuthContext (boot, login, logout, 401 handling, role + setup gating)
  lib/            http client, secure session, Dhaka-time utils, schedule/attendance/assessment/result logic
  theme/          tokens.ts (from globals.css) + ThemeProvider (light/dark)
  components/     ui primitives + feature components
tests/            logic tests (time zone, schedule, GPA, attendance bands)
```

## Scope

| Student | Teacher |
|---|---|
| Today's classes and attendance status, full timetable, attendance records and summaries, courses, assessments (read-only), results and CGPA, exam routine, term registration, chat | Today's classes, weekly timetable, take attendance (own courses, today), create / edit / delete assessments, chat |

Not in the app: quiz attempts and quiz management (web only), marks entry, result generation, and every staff / super-admin tool.
Quiz-type assessments are listed read-only with "Take on web".

## Role-based access

- The role comes from the login response. Students land on `/`, teachers on `/teacher`; staff and super-admin logins are rejected.
- The layouts redirect the wrong role, and every student-only screen is wrapped in `RequireRole` so a deep link cannot open it.
- The backend enforces the same rules on every endpoint (`auth([UserRole.STUDENT])` / `auth([UserRole.TEACHER])`); the client guards are for UX.
- `npm test` fails if a quiz endpoint or quiz-attempt code appears in `src/`, or if a student-only screen lacks its guard.

## Backend contracts the app uses

- **Auth:** Bearer token (login returns `data.accessToken` and `data.refreshToken`). See `docs/TEACHER_BACKEND.md` for the two small changes needed (socket token, refresh token in the body).
- **Results:** `GET /term-results/my/cumulative` and `GET /term-results/my/terms/:termId?includeAssessments=true` (the same ones the web uses). A 404 means "No results published yet".
- **Exam routine:** `GET /exam/my-routine`. **Terms:** `GET /academic-term/all`, `POST /academic-term/term-registration`.
- **Term registration** follows the web page: only the current term, only while its status is `REGISTRATION_OPEN` and today (Asia/Dhaka) is between `registrationStart` and `registrationEnd`; courses are filtered by the student's own discipline, term, year and registration term; compulsory courses are always selected; only `OPEN` courses can be registered. The backend validates everything again on submit.
- **Assessments** have no weight or due date in the backend: name, type, max marks, section, required, status. Names are unique per course.

## Teacher role

One app, two roles. After sign-in the role in the token decides the navigation: students land on `/`, teachers on `/teacher`
(`src/app/teacher/`). Role guards live in the layouts, so a student can never open a teacher screen or the reverse.

Teacher screens: Home (today's classes with Attendance taken / Pending / Take attendance now / Class not taken),
Schedule (full weekly timetable), Take attendance (`teacher/attendance/[classScheduleId]`, only for courses the teacher is assigned to),
Assessments (the teacher's assessments grouped by course, section filter) with New / Edit / Delete assessment exactly as in the web dialog
(name, type, status, max marks, section, "students must attempt"), and the shared Course chat. See `docs/TEACHER_BACKEND.md` and apply
`backend-patches/mobile-app-support.patch` to your backend (socket token, refresh token in the body).

New package: `zod`.

## Course chat

Real-time course chat (Socket.IO) with replies, edit, read receipts, typing indicator, and
image/video/document attachments up to 15 MB. Entry: the chat icon on Home (with an unread badge).
Every chat screen has a labelled **Home** button. See `docs/CHAT_BACKEND.md` for the server changes
(Bearer auth on REST and on the socket handshake, the Prisma migration, optional "my groups" endpoint).

New native packages: `socket.io-client`, `expo-image-picker`, `expo-document-picker`.
`expo-image-picker` adds a photo-library permission, so rebuild a development/EAS build after
installing; Expo Go already includes both pickers.

## Alerts, ringtones and offline

- **Alerts** use `expo-notifications` and Firebase. Once: `npx expo install expo-notifications`, put `google-services.json` (package `bd.ac.ku.ums.student`) next to `app.json`, run `node scripts/enable-push.mjs`, upload the FCM V1 service account key to the Expo project, and build a new app. Never commit that key. Alerts do not work in Expo Go.
- **Ringtones** are the files in `assets/sounds`. A new one also goes in `src/lib/tones.ts` and in `PUSH_TONES` on the backend, then run the script again. Android fixes the sound of a channel for good, so every choice has its own channel (`src/lib/push.ts`).
- **Offline**: `src/lib/offline.ts` keeps the last timetable, exam routine, results, attendance and calendar in a file. It is deleted on sign-out. To keep another query, add its key there.
- **Settings of the phone** (dark mode, theme colour, sounds) are in `src/lib/preferences.ts`. Theme colours are for students only.

## Scope decisions

- First-login password change and email verification stay on the web: the app shows a
  "Finish setting up your account" screen with a link (needs `EXPO_PUBLIC_WEB_PORTAL_URL`).
- Non-student / non-teacher accounts are rejected at login before anything is stored.
- The web login prefilled a default password (`Abc@123`); this app does not.
- Attendance and final-exam marks are entered on the web Create Result page, so those two types cannot be created as assessments (the backend refuses them too).
