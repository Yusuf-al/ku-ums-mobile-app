# Backend notes for the mobile app

Everything the screens call already exists in `ku-ums-backend`, except two small gaps that
`backend-patches/mobile-app-support.patch` closes (`git apply` it in the backend repo; no migration needed).

## What the patch changes
1. **Socket auth reads the mobile token** (`src/socket/socket.auth.ts`). The socket only read the `accessToken`
   cookie, so a native app could not connect. It now also accepts `io(url, { auth: { token } })`. REST routes already accept
   `Authorization: Bearer`, so nothing else is needed there.
2. **Refresh token from the body** (`src/modules/auth/auth.controller.ts`). `POST /auth/refresh-token` read only
   `req.cookies.refreshToken`. The app stores the refresh token and sends it in the body, which keeps a user signed in across a
   full day. Without this the app signs the user out when the access token expires.

## Endpoints used (all existing)
| Role | Screen | Endpoint |
|---|---|---|
| Both | Sign in / out, refresh | `POST /auth/login`, `/auth/logout`, `/auth/refresh-token` |
| Both | Chat | `/chat/*` and Socket.IO |
| Student | Home, schedule | `GET /class-schedule/student/my-class-schedule`, `GET /attendance/daily-attendance` |
| Student | Attendance | `GET /attendance/average-attendance` |
| Student | Courses, assessments | `GET /academic-term/registered-courses`, `GET /student/my-assessments` |
| Student | Results and CGPA | `GET /term-results/my/cumulative`, `GET /term-results/my/terms/:termId?includeAssessments=true` |
| Student | Exam routine | `GET /exam/my-routine` |
| Student | Term registration | `GET /academic-term/all`, `GET /course/offer-courses/all`, `POST /academic-term/term-registration` |
| Teacher | Schedule | `GET /class-schedule/teacher/my-class-schedule` |
| Teacher | Attendance | `POST /attendance/check-marked/:id`, `GET /attendance/:offeredCourseId/students`, `POST /attendance/mark` |
| Teacher | Assessments | `GET /course-assessment/assessment/all`, `GET /course-assessment/assessment/:id`, `POST /teacher/create-ca/:offeredCourseId`, `PATCH` and `DELETE /course-assessment/assessment/:id` |
| Teacher | Courses | `GET /teacher/assigned-courses` |

## Rules the app follows (taken from the backend, not invented)
- Attendance can only be submitted for **today's** class, for a course the teacher is an instructor of (otherwise 401/403); it must include
  **every** registered student, `PRESENT` or `ABSENT`, and it can be submitted **once**. The app blocks partial submissions and shows
  submitted attendance read-only.
- A **suspended** account gets 403 "SUSPENDED" on every route; the app signs the user out and shows that message.
- **There is no attendance cut-off time in the backend.** "Class not taken" means: the class has ended today and nothing was submitted.
- Assessments: name 2-100 characters and **unique per course**; max marks greater than 0 and at most 9999.99; section is required (Section 1 or 2)
  for every type except Midterm; **Attendance and Final Exam cannot be created** (their marks are entered on the web Create Result page).
  Only the creator can edit or delete an assessment, and not once the course results are finalised (the server's message is shown).
  Deleting an assessment also deletes the marks entered for it.
- Term registration is checked by the backend again on submit: term status `REGISTRATION_OPEN`, today inside the registration dates, the student
  active and not already registered for the term, and every selected course `OPEN` for the student's own discipline, year and term.

## Worth knowing
- `GET /course/offer-courses/all` and `GET /course/offered-course/:id` have no login guard and filter only by query parameters.
  The app sends the student's own discipline, term and year (like the web), and registration is validated on the server, so students cannot
  register outside their discipline. Adding `auth()` and forcing `disciplineId` for students would enforce it on the list too.
- Unread chat counts are limited to 30 groups because there is no "my groups" endpoint.

## Known limitations
- "Taken / not taken" is checked for **today's** classes only.
- Completed and cancelled offerings are hidden from the teaching views and the chat list.
- Quiz attempts and quiz management, marks entry and result generation are on the web only.
