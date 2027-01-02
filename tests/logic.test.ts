// Run with: npm test
import { notificationIcon, relativeTime, resolveNotificationTarget, unreadBadge } from "../src/lib/notifications";
import { SCOPE_LABELS, safeFileName, blocksToText, decodeEntities, formatFileSize, getAudience, getAuthorLine, htmlToBlocks } from "../src/lib/announcements";
import {
  ASSESSMENT_WEIGHT, buildMarksPayload, changedStudents, hasMarkErrors, isMarksEditable, isScaled, lockMessage, marksError, sanitizeMarksInput, scaledMarks, toRow, toRows,
} from "../src/lib/teacher/marks";
import {
  ageLabel, applyLiveUpdate, cleanDeviceId, clockSkewMs, compassPoint, freshnessOf, isFixFresh, isValidCoordinate, isValidDeviceId, keepNewer, parseLiveUpdate, positionAgeMs, sortBuses, speedKmh, toLocationPayload, toMapPoints, validateBusLogin,
} from "../src/lib/bus/rules";
import { buildMapHtml, buildPointsScript } from "../src/lib/bus/mapHtml";
import { bearing, distanceMetres, EMPTY_FILTER, filterFix, isSendDue, type Fix } from "../src/lib/bus/gps";
import type { LiveBusList, PublicBus } from "../src/types/bus";
import "./setup";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import { toMinutes, formatMinutes, zonedNow, weekDates, formatCalDate, weekdayIndex, parseDateKey } from "../src/lib/datetime";
import { changeText, classesOnDate, takesPlace, upcomingOccurrences, todaysClasses } from "../src/lib/schedule";
import { normalizeCumulative, normalizeTermResult, standingLabel } from "../src/lib/results";
import { getSectionLabel, isSectionExempt, isQuizType, matchesSectionFilter, CREATABLE_ASSESSMENT_TYPES } from "../src/lib/assessmentRules";
import { countdownLabel, daysUntilExam, formatExamDate, groupExamsByDate, upcomingExams } from "../src/lib/exam";
import { buildNotices, findCurrentTerm, getClosedReason, isOpenForRegistration, missingForSubmit, selectedCourseIds, totalCredits } from "../src/lib/termRegistration";
import type { ExamRoutineItem } from "../src/types/exam";
import type { RegistrationTerm } from "../src/types/termRegistration";
import type { OfferedCourse } from "../src/types/course";
import { getAttendanceLevel, buildSessionLookup, sessionStatusFor, sessionStatusLabel } from "../src/lib/attendance";
import type { DailyAttendance } from "../src/types/attendance";
import { chatFileSource, photoThumbnail } from "../src/lib/chat/files";
import { linkify, toSafeHref } from "../src/lib/chat/linkify";
import { normalizePickedName, validateChatFile, extOf } from "../src/lib/chat/upload.rules";
import { canSendMessage, sendBlockedReason } from "../src/lib/chat/permission";
import { chatDayLabel, formatChatTime } from "../src/lib/chat/time";
import { createOutboxItem, hasGap, mergeMessages, newMessageId, withOutbox } from "../src/lib/chat/outbox";
import type { ChatMember, ChatMessage, MessagesPage } from "../src/types/chat";
import { buildMarkPayload, canChangeClass, checkBodyFor, countMarks, isActiveOffering, marksFromSession, schedulesHeldToday, taskState } from "../src/lib/teacher/attendance";
import { validateAssessmentForm, valuesFromAssessment, EMPTY_ASSESSMENT_FORM, type AssessmentFormValues } from "../src/lib/teacher/assessmentForm";
import type { AttendanceRoster, CheckMarkedResponse } from "../src/types/teacher";
import type { ClassChange, ClassScheduleItem } from "../src/types/schedule";
import { calendarEvents, monthWeeks, shiftMonth } from "../src/lib/calendar";
import { channelId, isOurChannel, TONES } from "../src/lib/tones";
import { isStrongPassword } from "../src/lib/password";
import { ACCENT_OPTIONS, withAccent } from "../src/theme/accents";
import { darkColors, lightColors } from "../src/theme/tokens";

// --- time parsing: every format the backend has been seen to send
assert.equal(toMinutes("01:00 PM"), 13 * 60);
assert.equal(toMinutes("12:00 AM"), 0);
assert.equal(toMinutes("12:30 PM"), 12 * 60 + 30);
assert.equal(toMinutes("09:30"), 9 * 60 + 30);
assert.equal(toMinutes("1970-01-01T09:30:00.000Z"), 9 * 60 + 30);
assert.equal(toMinutes("nonsense"), null);
assert.equal(formatMinutes(13 * 60), "01:00 PM");
assert.equal(formatMinutes(0), "12:00 AM");

// --- Dhaka is UTC+6: 20:00 UTC Sunday is already 02:00 Monday in Dhaka
const z = zonedNow(new Date("2025-12-14T20:00:00Z"));
assert.equal(z.dateKey, "2025-12-15");
assert.equal(z.weekday, 1); // Monday
assert.equal(z.minutes, 2 * 60);

// --- week strip is Sunday-first and crosses month boundaries
const week = weekDates(zonedNow(new Date("2025-12-31T06:00:00Z")), 0);
assert.equal(week[0].weekday, 0);
assert.equal(formatCalDate(week[6]), "Sat, 3 Jan");
assert.equal(weekdayIndex("MONDAY"), 1);

// --- schedule occurrences
const mk = (id: string, day: string, s: string, e: string): ClassScheduleItem => ({
  id, day, startTime: s, endTime: e,
  classroom: { roomNo: "201", academicBuilding: { name: "CSE Building" } },
  offeredCourse: { id: `oc-${id}`, course: { courseCode: `CSE ${id}`, title: `Course ${id}`, credit: 3 } },
});
const items = [mk("1", "MONDAY", "11:00 AM", "12:00 PM"), mk("2", "MONDAY", "02:00 PM", "03:00 PM"), mk("3", "TUESDAY", "10:00 AM", "11:00 AM")];

// Monday 12:30 Dhaka (= 06:30 UTC): class 1 ended, class 2 upcoming
const monNoon = new Date("2025-12-15T06:30:00Z");
const today = todaysClasses(items, zonedNow(monNoon), new Map());
assert.deepEqual(today.map((c) => [c.courseCode, c.state]), [["CSE 2", "upcoming"], ["CSE 1", "ended"]]);

const next = upcomingOccurrences(items, monNoon, new Map(), { limit: 3 });
assert.deepEqual(next.map((c) => c.courseCode), ["CSE 2", "CSE 3", "CSE 1"]); // ended class skipped today; next Monday comes after Tuesday
assert.equal(next[2].isToday, false);

// Ongoing: Monday 11:30 Dhaka
const ongoing = todaysClasses(items, zonedNow(new Date("2025-12-15T05:30:00Z")), new Map());
assert.equal(ongoing[0].state, "ongoing");

// --- results (shapes of /term-results/my/cumulative and /my/terms/:termId)
const cumulative = normalizeCumulative({
  cumulativeGpa: "3.67",
  totalCreditsAttempted: "9.00",
  totalCreditsEarned: 9,
  academicStanding: "GOOD_STANDING",
  terms: [{ termId: "t1", termName: "1st Year 1st Term", termGpa: "3.67", cumulativeGpa: "3.67", creditsAttempted: 9, creditsEarned: 9 }],
});
assert.equal(cumulative?.cgpa, 3.67);
assert.equal(cumulative?.creditsAttempted, 9);
assert.equal(cumulative?.terms[0].termGpa, 3.67);
assert.equal(standingLabel("GOOD_STANDING"), "Good Standing");
assert.equal(normalizeCumulative(null), null);
const termResult = normalizeTermResult({
  term: { id: "t1", name: "1st Year 1st Term" },
  courses: [
    {
      id: "r1", courseCode: "CSE 1101", title: "X", credits: "3.00", gradePoint: "4.00", letterGrade: "A+",
      finalExamMarks: "50.5", attendanceMarks: 9, totalMarks: "92.5", isFinalized: true,
      assessments: [{ id: "a1", name: "CT 1", type: "CONTINUOUS_ASSESSMENT", maxMarks: "20.00", marksObtained: "18", section: "SECTION_1" }],
    },
  ],
  summary: { termGpa: "3.67", cumulativeGpa: "3.67", creditsAttempted: 9, creditsEarned: "9" },
});
assert.equal(termResult?.courses[0].credits, 3);
assert.equal(termResult?.courses[0].finalExamMarks, 50.5);
assert.equal(termResult?.courses[0].assessments[0].marksObtained, 18);
assert.equal(termResult?.creditsEarned, 9);
assert.equal(normalizeTermResult(null), null);

// --- assessment rules mirror the web (lib/assesment.utils.ts)
assert.equal(isSectionExempt("MIDTERM"), true);
assert.equal(isSectionExempt("LAB"), false);
assert.equal(getSectionLabel("MIDTERM", null), "No section");
assert.equal(getSectionLabel("LAB", "SECTION_2"), "Section 2");
assert.equal(getSectionLabel("LAB", null), "Section not set");
assert.deepEqual(
  CREATABLE_ASSESSMENT_TYPES.map((type) => type.value).filter((v) => v === "ATTENDANCE" || v === "FINAL_EXAM"),
  []
);

// --- assessment contribution and attendance bands (< 75 low, 75-85 warning, > 85 good)
assert.equal(getAttendanceLevel(74.9), "LOW");
assert.equal(getAttendanceLevel(75), "WARNING");
assert.equal(getAttendanceLevel(85), "WARNING");
assert.equal(getAttendanceLevel(85.1), "GOOD");

// --- per-class attendance on a date (Monday 15 Dec 2025, Dhaka)
const rec = (scheduleId: string, sessionDate: string, status: string): DailyAttendance => ({
  status,
  classSession: {
    sessionDate, startTime: "11:00 AM", endTime: "12:00 PM",
    classSchedule: { id: scheduleId, day: "MONDAY", startTime: "11:00 AM", endTime: "12:00 PM", offeredCourse: { id: "oc", course: { title: "T" } } },
  },
});
const lookup = buildSessionLookup([
  rec("1", "2025-12-15T00:00:00.000Z", "PRESENT"),   // stored as UTC midnight
  rec("2", "2025-12-14T18:00:00.000Z", "absent"),    // stored as Dhaka midnight, lower-case status
]);
const nowZ = zonedNow(new Date("2025-12-15T06:30:00Z")); // Mon 15 Dec 12:30 Dhaka
const mon = { year: 2025, month: 11, day: 15, weekday: 1 };
const nextMon = { year: 2025, month: 11, day: 22, weekday: 1 };
const lastMon = { year: 2025, month: 11, day: 8, weekday: 1 };
assert.equal(sessionStatusFor(lookup, "1", mon, nowZ), "PRESENT");
assert.equal(sessionStatusFor(lookup, "2", mon, nowZ), "ABSENT");
assert.equal(sessionStatusFor(lookup, "3", mon, nowZ), "NOT_MARKED"); // today, no record
assert.equal(sessionStatusFor(lookup, "1", lastMon, nowZ), "NOT_MARKED"); // past date, other week
assert.equal(sessionStatusFor(lookup, "1", nextMon, nowZ), null); // future: nothing shown
assert.equal(sessionStatusLabel("NOT_MARKED"), "Not marked yet");
assert.equal(sessionStatusLabel("PRESENT"), "Present");

// --- chat: links
assert.deepEqual(linkify("see https://ku.ac.bd/results, then www.example.com."), [
  { type: "text", value: "see " },
  { type: "link", value: "https://ku.ac.bd/results", href: "https://ku.ac.bd/results" },
  { type: "text", value: ", then " },
  { type: "link", value: "www.example.com", href: "https://www.example.com/" },
  { type: "text", value: "." },
]);
assert.equal(linkify("no links here").length, 1);
assert.equal(linkify("bare.com is not linked").some((p) => p.type === "link"), false);
assert.equal(toSafeHref("javascript:alert(1)"), null);
assert.equal(toSafeHref("https://trusted.com@evil.com"), null); // credential trick
assert.equal(linkify("(see https://a.bd/x)").find((p) => p.type === "link")?.value, "https://a.bd/x");

// --- chat: file rules (must match the backend rules)
assert.equal(validateChatFile({ uri: "f", name: "notes.pdf", size: 1000 }), null);
assert.match(validateChatFile({ uri: "f", name: "run.exe", size: 10 }) ?? "", /not a supported/);
assert.match(validateChatFile({ uri: "f", name: "big.zip", size: 16 * 1024 * 1024 }) ?? "", /Maximum size is 15 MB/);
assert.match(validateChatFile({ uri: "f", name: "a.png", size: 0 }) ?? "", /empty/);
assert.equal(validateChatFile({ uri: "f", name: "a.png" }), null); // unknown size: the server re-checks
assert.equal(normalizePickedName({ uri: "f", name: "IMG_1.HEIC", mimeType: "image/jpeg" }), "IMG_1.jpg");
assert.equal(normalizePickedName({ uri: "f", name: "clip", mimeType: "video/mp4" }), "clip.mp4");
assert.equal(normalizePickedName({ uri: "f", name: "a.docx", mimeType: "application/zip" }), "a.docx");
assert.equal(extOf("Report.Final.PDF"), "pdf");

// --- chat: where a shared file is downloaded from
{
  const fileUrl = "https://res.cloudinary.com/demo/raw/upload/v1/university/chat/g/a.pdf";
  const api = "https://api.example.com/api/v1";
  // Cloudinary refuses public PDF links, so documents come from our server, with the token
  assert.deepEqual(chatFileSource({ id: "m1", fileUrl, fileResourceType: "raw" }, api), { url: `${api}/chat/messages/m1/download`, withToken: true });
  // The token never goes to another address
  for (const type of ["image", "video"] as const) {
    assert.deepEqual(chatFileSource({ id: "m1", fileUrl, fileResourceType: type }, api), { url: fileUrl, withToken: false });
  }
  assert.equal(photoThumbnail("https://x/image/upload/v1/a.png"), "https://x/image/upload/c_fill,w_320,h_320,q_auto/v1/a.png");
}

// --- chat: who may send (mirrors the backend)
assert.equal(canSendMessage("MEMBER", "ALL_MEMBERS", false), true);
assert.equal(canSendMessage("MEMBER", "SPECIFIC_STUDENTS", false), false);
assert.equal(canSendMessage("MEMBER", "SPECIFIC_STUDENTS", true), true);
assert.equal(canSendMessage("MODERATOR", "ADMIN_AND_MODERATOR_ONLY", false), true);
assert.equal(canSendMessage("MEMBER", "ADMIN_ONLY", true), false);
assert.equal(canSendMessage("ADMIN", "ADMIN_ONLY", false), true);
assert.match(sendBlockedReason("MEMBER", "ADMIN_ONLY"), /Only teachers/);

// --- chat: messages shown before the server has them, and catching up
{
  const me = { id: "me", user: { id: "u1", name: "Me" } } as ChatMember;
  const msg = (id: string, minute: number, content = id) =>
    ({ id, chatGroupId: "g", senderId: "x", content, type: "TEXT", createdAt: `2026-12-29T10:${String(minute).padStart(2, "0")}:00.000Z`, readReceipts: [] }) as unknown as ChatMessage;
  const page = (messages: ChatMessage[], hasMore = false): MessagesPage => ({ messages, hasMore, nextCursor: null });
  const ids = (list: ChatMessage[]) => list.map((m) => m.id).join();

  assert.match(newMessageId(), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);

  const text = createOutboxItem({ groupId: "g", sender: me, content: "hi", replyTo: msg("a", 1), file: null, id: "p" });
  assert.equal(text.message.type, "TEXT");
  assert.deepEqual(text.message.local, { status: "sending", progress: null });
  assert.equal(text.message.replyTo?.content, "a");
  const photo = createOutboxItem({ groupId: "g", sender: me, content: "", replyTo: null, file: { uri: "file:///x.heic", name: "x.heic", mimeType: "image/jpeg" } });
  assert.equal(photo.message.type, "IMAGE");
  assert.equal(photo.message.fileName, "x.jpg");
  assert.equal(photo.message.local?.progress, 0);

  const saved = [msg("a", 1), msg("b", 2)];
  assert.equal(ids(withOutbox(saved, [text])), "a,b,p");
  assert.equal(withOutbox([...saved, msg("p", 3)], [text]).length, 3); // saved already: shown once
  assert.equal(withOutbox(saved, []), saved);

  const pages = [page([msg("c", 3), msg("e", 5)]), page(saved)];
  assert.equal(mergeMessages(pages, [msg("a", 1), msg("e", 5)]), pages); // nothing new: same array
  assert.equal(ids(mergeMessages(pages, [msg("f", 6), msg("d", 4)])[0]!.messages), "c,d,e,f");
  const edited = mergeMessages(pages, [msg("a", 1, "changed")]);
  assert.equal(edited[1]!.messages[0]!.content, "changed");
  assert.equal(edited[0], pages[0]);

  assert.equal(hasGap(pages, page([msg("y", 8), msg("z", 9)], true)), true);
  assert.equal(hasGap(pages, page([msg("e", 5), msg("z", 9)], true)), false);
  assert.equal(hasGap([page([])], page([msg("z", 9)], true)), false);
}

// --- chat: time (Dhaka)
assert.equal(formatChatTime("2025-12-15T06:30:00Z"), "12:30 PM");
const nowChat = new Date("2025-12-15T06:30:00Z");
assert.equal(chatDayLabel("2025-12-15T03:00:00Z", nowChat), "Today");
assert.equal(chatDayLabel("2025-12-14T10:00:00Z", nowChat), "Yesterday");
assert.equal(chatDayLabel("2025-12-10T10:00:00Z", nowChat), "Wed, 10 Dec 2025");
// 20:00Z on the 14th is already 02:00 on the 15th in Dhaka, so it is "Today"
assert.equal(chatDayLabel("2025-12-14T20:00:00Z", nowChat), "Today");

// --- teacher: attendance state of a class
assert.equal(taskState({ state: "upcoming" }, false), "PENDING");
assert.equal(taskState({ state: "ongoing" }, false), "DUE");
assert.equal(taskState({ state: "ended" }, false), "NOT_TAKEN"); // "Class not taken"
assert.equal(taskState({ state: "ended" }, true), "TAKEN");
assert.equal(taskState({ state: "upcoming" }, true), "TAKEN");
assert.equal(taskState({ state: "ended" }, undefined), "UNKNOWN"); // check still loading or failed
assert.equal(isActiveOffering("IN_PROGRESS"), true);
assert.equal(isActiveOffering("completed"), false);
assert.equal(isActiveOffering("CANCELLED"), false);

// --- teacher: check-marked body matches how the backend stores session times
const sched = mk("9", "MONDAY", " 11:00 am ", "12:00 pm");
assert.deepEqual(checkBodyFor(sched, "2025-12-15"), { courseId: "oc-9", sessionDate: "2025-12-15", startTime: "11:00 AM", endTime: "12:00 PM" });

// --- teacher: submitting attendance needs EVERY registered student marked (the backend rejects partial lists)
const roster = {
  offeredCourse: { id: "oc-9", courseCode: "CSE 9", courseTitle: "T" },
  summary: { totalStudents: 3, averageAttendancePercentage: 0 },
  students: ["s1", "s2", "s3"].map((id) => ({ studentId: id, studentCode: id.toUpperCase(), name: id, totalConductedLectures: 0, totalPresent: 0, totalAbsent: 0, attendancePercentage: 0 })),
} as AttendanceRoster;
const partial = buildMarkPayload("oc-9", "sch-9", roster, { s1: "PRESENT", s2: "ABSENT" });
assert.deepEqual(partial, { ok: false, unmarked: 1 });
const full = buildMarkPayload("oc-9", "sch-9", roster, { s1: "PRESENT", s2: "ABSENT", s3: "PRESENT" });
assert.ok(full.ok);
if (full.ok) {
  assert.equal(full.payload.classScheduleId, "sch-9"); // always sent: a course may have two classes a day
  assert.equal(full.payload.attendances.length, 3);
  assert.deepEqual(full.payload.attendances[1], { studentId: "s2", status: "ABSENT" });
}
assert.deepEqual(countMarks(roster, { s1: "PRESENT", s2: "ABSENT" }), { total: 3, present: 1, absent: 1, unmarked: 1 });
assert.equal(buildMarkPayload("oc", "sc", { ...roster, students: [] }, {}).ok, false);

const checked = {
  alreadyMarked: true, message: "", session: null,
  students: [{ attendanceId: "a", status: "ABSENT", student: { id: "s2", studentId: "S2" } }],
} as CheckMarkedResponse;
assert.deepEqual(marksFromSession(checked), { s2: "ABSENT" });

// --- teacher: assessment form = the web New Assessment dialog (backend createCourseAssessmentSchema + section rules)
const ctx = { existingNames: ["Class Test 1"] };
const good: AssessmentFormValues = { ...EMPTY_ASSESSMENT_FORM, name: "  Assignment 2 ", type: "ASSIGNMENT", maxMarks: "20", section: "SECTION_1" };
const ok = validateAssessmentForm(good, ctx);
assert.ok(ok.ok);
if (ok.ok) {
  assert.deepEqual(ok.payload, { name: "Assignment 2", type: "ASSIGNMENT", status: "PLANNED", maxMarks: 20, section: "SECTION_1", isRequired: true });
}
const bad = (patch: Partial<AssessmentFormValues>, c = ctx) => {
  const r = validateAssessmentForm({ ...good, ...patch }, c);
  return r.ok ? {} : r.errors;
};
assert.match(bad({ name: "A" }).name ?? "", /at least 2/);
assert.match(bad({ name: "x".repeat(101) }).name ?? "", /exceed 100/);
assert.match(bad({ name: "Class Test 1" }).name ?? "", /already has/); // unique per course in the database
assert.equal(bad({ name: "Class Test 2" }).name, undefined);
assert.match(bad({ type: null }).type ?? "", /Select a type/);
assert.ok(bad({ type: "ATTENDANCE" }).type); // marks are entered on the web Create Result page
assert.ok(bad({ type: "FINAL_EXAM" }).type);
assert.match(bad({ maxMarks: "" }).maxMarks ?? "", /Enter the maximum marks/);
assert.match(bad({ maxMarks: "0" }).maxMarks ?? "", /greater than zero/);
assert.match(bad({ maxMarks: "10000" }).maxMarks ?? "", /9999.99/);
assert.match(bad({ maxMarks: "12.345" }).maxMarks ?? "", /2 decimal/);
assert.equal(bad({ maxMarks: "9999.99" }).maxMarks, undefined);
assert.match(bad({ section: null }).section ?? "", /Select Section 1 or Section 2/); // required for sectional types
// Midterm never carries a section, even if one was picked before the type changed
const midterm = validateAssessmentForm({ ...good, type: "MIDTERM", section: "SECTION_2" }, ctx);
assert.ok(midterm.ok);
if (midterm.ok) assert.equal(midterm.payload.section, null);
assert.ok(validateAssessmentForm({ ...good, type: "MIDTERM", section: null }, ctx).ok);
// Editing keeps an old attendance assessment's own type
assert.ok(validateAssessmentForm({ ...good, type: "ATTENDANCE", section: null }, { existingNames: [], allowedTypes: ["ATTENDANCE"] }).ok);
assert.deepEqual(valuesFromAssessment({ name: "CT", type: "LAB", status: "IN_PROGRESS", maxMarks: "15.00", section: "SECTION_2", isRequired: false }), {
  name: "CT", type: "LAB", status: "IN_PROGRESS", maxMarks: "15", section: "SECTION_2", isRequired: false,
});
assert.equal(matchesSectionFilter({ section: null }, "NONE"), true);
assert.equal(matchesSectionFilter({ section: "SECTION_1" }, "SECTION_2"), false);
assert.equal(isQuizType("QUIZ"), true);

// --- exam routine (GET /exam/my-routine)
const zExam = { year: 2027, month: 0, day: 10, weekday: 0, minutes: 11 * 60, dateKey: "2027-01-10" };
const examItem = (date: string, start: string, end: string) =>
  ({ examSessionId: date + start, examType: "MIDTERM", examDate: date, startTime: start, endTime: end, room: { buildingNumber: "A", roomNumber: "1" }, course: { courseCode: "CSE 1", title: "T" }, discipline: { name: "CSE" } }) as ExamRoutineItem;
assert.equal(formatExamDate("2027-01-10"), "Sun, 10 Jan 2027");
const exams = [examItem("2027-01-12", "10:00", "13:00"), examItem("2027-01-10", "09:00", "10:30"), examItem("2027-01-10", "14:00", "16:00")];
assert.deepEqual(groupExamsByDate(exams).map(([date, list]) => [date, list.length]), [["2027-01-10", 2], ["2027-01-12", 1]]);
// at 11:00 on exam day the 09:00-10:30 exam is over, the 14:00 one is next
assert.equal(upcomingExams(exams, zExam)[0].startTime, "14:00");
assert.equal(upcomingExams(exams, zExam).length, 2);
assert.equal(daysUntilExam("2027-01-12", zExam), 2);
assert.equal(countdownLabel("2027-01-10", zExam), "Today");
assert.equal(countdownLabel("2027-01-11", zExam), "Tomorrow");
assert.equal(countdownLabel("2027-01-12", zExam), "In 2 days");

// --- term registration: same window rules as the web page and the backend
const openTerm = { id: "t", name: "1st Term 2027", academicSession: "2026-27", status: "REGISTRATION_OPEN", isCurrent: true, registrationStart: "2027-01-05T00:00:00.000Z", registrationEnd: "2027-01-15T00:00:00.000Z" } as RegistrationTerm;
assert.equal(getClosedReason(openTerm, "2027-01-05"), null); // both dates are inclusive
assert.equal(getClosedReason(openTerm, "2027-01-15"), null);
assert.match(getClosedReason(openTerm, "2027-01-04") ?? "", /starts on/);
assert.match(getClosedReason(openTerm, "2027-01-16") ?? "", /ended on/);
assert.match(getClosedReason({ ...openTerm, status: "IN_PROGRESS" }, "2027-01-10") ?? "", /has ended/);
assert.match(getClosedReason({ ...openTerm, registrationEnd: null }, "2027-01-10") ?? "", /not set yet/);
assert.match(getClosedReason(undefined, "2027-01-10") ?? "", /no academic term open/);
assert.equal(findCurrentTerm([{ ...openTerm, id: "old", isCurrent: false }, openTerm])?.id, "t");
const offer = (id: string, isCompulsory: boolean, status: string, credit: number | string) =>
  ({ id, isCompulsory, status, course: { id: "c" + id, courseCode: "C" + id, title: "T", credit } }) as OfferedCourse;
const offered = [offer("a", true, "OPEN", "3.00"), offer("b", false, "OPEN", 1.5), offer("c", false, "OPEN", 3), offer("d", false, "PLANNED", 3), offer("e", true, "IN_PROGRESS", 3), offer("f", false, "CANCELLED", 3)];
const open = offered.filter(isOpenForRegistration);
assert.deepEqual(open.map((c) => c.id), ["a", "b", "c"]);
assert.deepEqual(selectedCourseIds(open, ["b", "d", "zzz"]), ["a", "b"]); // compulsory always, optional only if open
assert.equal(totalCredits(open, ["a", "b"]), 4.5);
assert.deepEqual(buildNotices(offered).map((n) => n.key), ["planned", "in-progress", "ended"]);
assert.deepEqual(missingForSubmit({ academicYear: "", hasTerm: false, regTerm: "", selectedCount: 0 }), ["academic year", "academic session", "registration term", "at least one course"]);

// --- teacher marks entry (mirrors the web student-marks-table)
{
  assert.equal(ASSESSMENT_WEIGHT, 30);
  assert.equal(isMarksEditable("IN_PROGRESS"), true);
  assert.equal(isMarksEditable("in_progress"), true);
  for (const status of ["PLANNED", "COMPLETED", "CANCELLED"]) {
    assert.equal(isMarksEditable(status), false);
    assert.ok(lockMessage(status).length > 10);
  }
  assert.equal(marksError("", 20), null);
  assert.equal(marksError("20", 20), null);
  assert.equal(marksError("0", 20), null);
  assert.equal(marksError("20.5", 20), "Max 20");
  assert.equal(marksError("-1", 20), "Invalid marks");
  assert.equal(marksError(".", 20), "Invalid marks");
  assert.equal(sanitizeMarksInput("12,5"), "12.5");
  assert.equal(sanitizeMarksInput("1a2"), "12");
  assert.equal(sanitizeMarksInput("3.456"), "3.45");
  assert.equal(sanitizeMarksInput("-4"), "4");
  assert.equal(scaledMarks("10", 20), "15.00");
  assert.equal(scaledMarks("", 20), "-");
  assert.equal(scaledMarks("25", 20), "-");
  assert.equal(isScaled("CONTINUOUS_ASSESSMENT"), true);
  assert.equal(isScaled("MIDTERM"), false);

  const students = [
    { studentId: "s1", name: "A", uid: "1", isFinalized: false, marksObtained: "18.00", remarks: null },
    { studentId: "s2", name: "B", uid: "2", isFinalized: false, marksObtained: null, remarks: "absent" },
    { studentId: "s3", name: "C", uid: "3", isFinalized: true, marksObtained: 10, remarks: null },
  ];
  assert.deepEqual(toRow(students[0]), { marks: "18", remarks: "" });
  assert.deepEqual(toRow(students[1]), { marks: "", remarks: "absent" });
  const rows = toRows(students);
  assert.equal(changedStudents(students, rows, true).length, 0);

  const edited = { ...rows, s1: { marks: "19", remarks: "" }, s2: { marks: "7.5", remarks: "  late  " }, s3: { marks: "1", remarks: "x" } };
  const changed = changedStudents(students, edited, true);
  assert.deepEqual(changed.map((s) => s.studentId), ["s1", "s2"]); // finalized rows are never sent
  assert.deepEqual(buildMarksPayload(changed, edited), [
    { studentId: "s1", marksObtained: 19, remarks: null },
    { studentId: "s2", marksObtained: 7.5, remarks: "late" },
  ]);
  assert.equal(changedStudents(students, edited, false).length, 0); // locked assessment
  const cleared = buildMarksPayload([students[0]], { ...rows, s1: { marks: "", remarks: "" } });
  assert.deepEqual(cleared, [{ studentId: "s1", marksObtained: null, remarks: null }]);
  assert.equal(hasMarkErrors(students, { ...rows, s1: { marks: "99", remarks: "" } }, 20), true);
  assert.equal(hasMarkErrors(students, rows, 20), false);
}

// --- announcements (read-only, mirrors the web feed)
{
  assert.equal(getAudience({ scope: "UNIVERSITY", admissionSession: null, discipline: null, school: null }), "Whole university");
  assert.equal(getAudience({ scope: "SCHOOL", admissionSession: null, discipline: null, school: { id: "1", name: "Life Science School" } }), "Life Science School");
  assert.equal(getAudience({ scope: "DISCIPLINE", admissionSession: null, discipline: { id: "1", name: "CSE" }, school: null }), "CSE");
  assert.equal(getAudience({ scope: "ADMISSION_SESSION", admissionSession: "2025-2026", discipline: null, school: null }), "Session 2025-2026 · All disciplines");
  assert.equal(getAudience({ scope: "ADMISSION_SESSION", admissionSession: "2025-2026", discipline: { id: "1", name: "CSE" }, school: null }), "Session 2025-2026 · CSE");
  assert.equal(SCOPE_LABELS.ADMISSION_SESSION, "Admission session");
  assert.equal(getAuthorLine({ author: { name: "Dr. A", profileImage: null, postedAs: "SCHOOL_DEAN" } }), "Dr. A, School Dean");
  assert.equal(safeFileName("Exam routine.pdf"), "Exam routine.pdf");
  assert.equal(safeFileName("../../etc/passwd"), "_.._etc_passwd");
  assert.equal(safeFileName("a:b*c?.pdf"), "a_b_c_.pdf");
  assert.equal(safeFileName("..."), "attachment");
  assert.equal(formatFileSize(512), "512 B");
  assert.equal(formatFileSize(2048), "2 KB");
  assert.equal(formatFileSize(3 * 1024 * 1024), "3.0 MB");
  assert.equal(decodeEntities("Tom &amp; Jerry &#39;s &nbsp;x &#x41;"), "Tom & Jerry 's  x A");

  const blocks = htmlToBlocks(
    '<h2>Notice</h2><p>Hello <strong>all</strong> <em>students</em> &amp; <a href="https://ku.ac.bd/x">link</a> <a href="javascript:alert(1)">bad</a></p>' +
      '<ul><li>One</li><li>Two</li></ul><ol start="3"><li>Three</li></ol><p style="text-align:center;color:#ff0000">mid</p><hr><img src="https://x/y.png" alt="pic"><img src="http://x/y.png"><p></p>'
  );
  assert.deepEqual(blocks.map((b) => b.type), ["text", "text", "text", "text", "text", "text", "rule", "image"]);
  const [heading, para, one, two, three, mid] = blocks;
  assert.ok(heading.type === "text" && heading.heading === 2);
  assert.ok(para.type === "text");
  if (para.type === "text") {
    assert.equal(para.runs.map((r) => r.text).join(""), "Hello all students & link bad");
    assert.equal(para.runs.find((r) => r.text === "all")?.bold, true);
    assert.equal(para.runs.find((r) => r.text === "students")?.italic, true);
    assert.equal(para.runs.find((r) => r.text === "link")?.href, "https://ku.ac.bd/x");
    assert.equal(para.runs.find((r) => r.text === "bad")?.href, undefined); // javascript: links are dropped
  }
  assert.ok(one.type === "text" && one.bullet === "•" && two.type === "text" && two.bullet === "•");
  assert.ok(three.type === "text" && three.bullet === "3.");
  assert.ok(mid.type === "text" && mid.align === "center" && mid.runs[0].color === "#ff0000");
  assert.equal(blocks[7].type === "image" && blocks[7].src, "https://x/y.png"); // only https images
  assert.equal(blocksToText(htmlToBlocks("<p>a</p><p>b<br>c</p>")), "a\nb\nc");
  assert.deepEqual(htmlToBlocks(""), []);
}

// --- notifications (backend `link` -> screen of the app)
{
  const portal = "https://ku.netlify.app/login";
  const to = (link: string, role: "STUDENT" | "TEACHER") => resolveNotificationTarget(link, role, portal);
  assert.deepEqual(to("/announcements?id=abc", "STUDENT"), { kind: "app", href: "/announcements/abc" });
  assert.deepEqual(to("/announcements?id=abc", "TEACHER"), { kind: "app", href: "/announcements/abc" });
  assert.deepEqual(to("/announcements?tab=mine&id=abc", "TEACHER"), { kind: "app", href: "/announcements/abc" });
  assert.deepEqual(to("/announcements", "STUDENT"), { kind: "app", href: "/announcements" });
  assert.deepEqual(to("/announcements?tab=approvals&id=abc", "TEACHER"), {
    kind: "web",
    url: "https://ku.netlify.app/teacher/dashboard/announcements?tab=approvals&id=abc",
  });
  assert.deepEqual(to("/results", "STUDENT"), { kind: "app", href: "/results" });
  assert.deepEqual(to("/assessments", "STUDENT"), { kind: "app", href: "/assessments" });
  assert.deepEqual(to("/assessments", "TEACHER"), { kind: "app", href: "/teacher/assessments" });
  assert.deepEqual(to("/exam-routine", "STUDENT"), { kind: "app", href: "/exam-routine" });
  assert.deepEqual(to("/term-registration", "STUDENT"), { kind: "app", href: "/term-registration" });
  assert.deepEqual(to("/my-courses", "STUDENT"), { kind: "app", href: "/courses" });
  // Student-only screens never open for a teacher: they fall back to the web portal
  assert.deepEqual(to("/exam-routine", "TEACHER"), { kind: "web", url: "https://ku.netlify.app/teacher/dashboard/exam-routine" });
  assert.deepEqual(to("/result-review", "TEACHER"), { kind: "web", url: "https://ku.netlify.app/teacher/dashboard/result-review" });
  assert.deepEqual(resolveNotificationTarget("/result-review", "TEACHER", ""), { kind: "web", url: null });

  const now = Date.parse("2026-12-29T12:00:00Z");
  assert.equal(relativeTime("2026-12-29T11:59:40Z", now), "just now");
  assert.equal(relativeTime("2026-12-29T11:59:00Z", now), "1 minute ago");
  assert.equal(relativeTime("2026-12-29T11:15:00Z", now), "45 minutes ago");
  assert.equal(relativeTime("2026-12-29T09:00:00Z", now), "3 hours ago");
  assert.equal(relativeTime("2026-12-27T12:00:00Z", now), "2 days ago");
  assert.equal(relativeTime("2026-12-01T12:00:00Z", now), "1 Dec 2026");
  assert.equal(relativeTime("2026-12-30T12:00:00Z", now), "just now"); // clock skew never shows a negative time
  assert.equal(relativeTime("nope", now), "");
  assert.equal(unreadBadge(7), "7");
  assert.equal(unreadBadge(100), "99+");
  assert.equal(notificationIcon("ANNOUNCEMENT_PUBLISHED"), "megaphone-outline");
  assert.equal(notificationIcon("SOMETHING_NEW"), "megaphone-outline");
}

// --- scope guards: no quiz screens or API calls, and every screen is limited to its role
const sourceFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.(ts|tsx)$/.test(entry.name) ? [full] : [];
  });
const appRoot = join(__dirname, "..", "src");
sourceFiles(appRoot).forEach((file) => {
  const text = readFileSync(file, "utf8");
  // The app never calls a quiz endpoint (quizzes stay on the web).
  assert.ok(!/["'`]\/quiz(-attempt|-portal)?(\/|["'`?])/.test(text), `quiz endpoint or route in ${file}`);
  assert.ok(!/quiz-attempt|quizAttempt|attemptQuiz|startQuiz/i.test(text), `quiz attempt code in ${file}`);
  // Announcements are read-only: only the feed and one announcement, never posting, approving or withdrawing.
  assert.ok(!/\/announcement\/(approvals|approval-route|options|my)|\/announcement\/attachments["'`?]|\/announcement\/[^"'`]*\/(approve|reject|withdraw)/.test(text), `announcement write endpoint in ${file}`);
  assert.ok(!/["'`]\/announcement["'`]/.test(text) || !/method:\s*"(POST|PATCH|PUT|DELETE)"/.test(text.split("/announcement")[1] ?? ""), `announcement write call in ${file}`);
});
// Shared by both roles: notifications are per user on the backend, and everybody has the calendar, settings and a password.
const screensOutsideRoleFolders = sourceFiles(join(appRoot, "app")).filter(
  (file) => !/[\\/](_layout|login|setup-required|notifications|calendar|settings|change-password)\.tsx$/.test(file) && !/[\\/](\(tabs\)|teacher|chat|announcements|bus|bus-staff)[\\/]/.test(file)
);
assert.ok(screensOutsideRoleFolders.length >= 7);
screensOutsideRoleFolders.forEach((file) =>
  assert.ok(readFileSync(file, "utf8").includes('<RequireRole role="STUDENT">'), `student-only screen without a role guard: ${file}`)
);
// Announcements are shared by both roles: the backend feed only returns what belongs to the signed-in user.
assert.ok(sourceFiles(join(appRoot, "app", "announcements")).length === 2);
assert.ok(readFileSync(join(appRoot, "api", "announcement.api.ts"), "utf8").includes('"/announcement/feed"'));
assert.ok(readFileSync(join(appRoot, "app", "teacher", "_layout.tsx"), "utf8").includes('role !== "TEACHER"'));
assert.ok(readFileSync(join(appRoot, "app", "(tabs)", "_layout.tsx"), "utf8").includes("TEACHER"));


// ---------- bus tracking ----------
{
  const NOW = Date.parse("2026-12-29T10:00:00Z");
  const bus = (over: Partial<PublicBus> = {}): PublicBus => ({
    id: "b1", busId: "BUS-01", registrationNumber: "DM-11", route: "Campus - City", isTrackingActive: true,
    latitude: 22.8, longitude: 89.5, speed: 5, heading: 90, updatedAt: new Date(NOW - 10_000).toISOString(), ...over,
  });
  const WINDOW = 120_000;

  // coordinates and the body sent to the server
  assert.ok(isValidCoordinate(22.8, 89.5) && isValidCoordinate(-90, 180));
  assert.ok(!isValidCoordinate(91, 0) && !isValidCoordinate(0, 181) && !isValidCoordinate(NaN, 0) && !isValidCoordinate("1", 2));
  assert.deepEqual(toLocationPayload({ latitude: 22.8123456789, longitude: 89.5, speed: 8.26, heading: 370.4 }), { latitude: 22.812346, longitude: 89.5, speed: 8.3, heading: 10 });
  assert.deepEqual(toLocationPayload({ latitude: 22.8, longitude: 89.5, speed: -1, heading: -1 }), { latitude: 22.8, longitude: 89.5 });
  assert.deepEqual(toLocationPayload({ latitude: 22.8, longitude: 89.5, speed: null, heading: null }), { latitude: 22.8, longitude: 89.5 });
  assert.equal(toLocationPayload({ latitude: 22.8, longitude: 89.5, speed: 500 })?.speed, 100);
  assert.equal(toLocationPayload({ latitude: 0, longitude: 0 }), null);
  assert.equal(toLocationPayload({ latitude: 95, longitude: 10 }), null);
  assert.ok(isFixFresh(NOW - 5_000, NOW) && !isFixFresh(NOW - 30_000, NOW) && !isFixFresh(NOW + 60_000, NOW));

  // live / stale / idle, also with a phone clock that is wrong
  assert.equal(freshnessOf(bus(), WINDOW, NOW), "live");
  assert.equal(freshnessOf(bus({ updatedAt: new Date(NOW - 3 * 60_000).toISOString() }), WINDOW, NOW), "stale");
  assert.equal(freshnessOf(bus({ isTrackingActive: false }), WINDOW, NOW), "idle");
  assert.equal(freshnessOf(bus({ updatedAt: null }), WINDOW, NOW), "stale");
  assert.equal(freshnessOf(bus({ latitude: null }), WINDOW, NOW), "stale");
  const skew = clockSkewMs(new Date(NOW).toISOString(), NOW - 10 * 60_000); // phone is 10 minutes slow
  assert.equal(skew, 10 * 60_000);
  assert.equal(freshnessOf(bus(), WINDOW, NOW - 10 * 60_000, skew), "live");
  assert.equal(clockSkewMs("not a date", NOW), 0);
  assert.equal(positionAgeMs(null, NOW), null);
  assert.equal(positionAgeMs(new Date(NOW + 5_000).toISOString(), NOW), 0);

  assert.equal(ageLabel(null), "No position yet");
  assert.equal(ageLabel(3_000), "just now");
  assert.equal(ageLabel(40_000), "40 s ago");
  assert.equal(ageLabel(5 * 60_000), "5 min ago");
  assert.equal(ageLabel(2 * 3_600_000), "2 h ago");
  assert.equal(ageLabel(24 * 3_600_000), "1 day ago");
  assert.equal(speedKmh(10), 36);
  assert.equal(speedKmh(null), null);
  assert.equal(speedKmh(-1), null);
  assert.equal(compassPoint(0), "N");
  assert.equal(compassPoint(95), "E");
  assert.equal(compassPoint(359), "N");
  assert.equal(compassPoint(null), null);

  // the list: live first, then by bus id in natural order
  const list: LiveBusList = {
    serverTime: new Date(NOW).toISOString(), liveWindowMs: WINDOW,
    data: [bus({ id: "i", busId: "BUS-10", isTrackingActive: false }), bus({ id: "a", busId: "BUS-02" }), bus({ id: "s", busId: "BUS-03", updatedAt: new Date(NOW - 9 * 60_000).toISOString() }), bus({ id: "l", busId: "BUS-01" })],
  };
  assert.deepEqual(sortBuses(list.data, list, NOW).map((b) => b.id), ["l", "a", "s", "i"]);
  assert.deepEqual(toMapPoints(list.data, list, NOW).map((p) => p.id).sort(), ["a", "l", "s"]); // the idle bus has nothing to show
  assert.equal(toMapPoints([bus({ latitude: null })], list, NOW).length, 0);

  // socket updates
  const update = parseLiveUpdate({ id: "a", busId: "BUS-02", isTrackingActive: true, latitude: 22.9, longitude: 89.6, speed: 3, heading: 10, updatedAt: "2026-12-29T10:00:01Z" });
  assert.ok(update);
  const applied = applyLiveUpdate(list, update!);
  assert.equal(applied.data.find((b) => b.id === "a")?.latitude, 22.9);
  assert.equal(applied.data.find((b) => b.id === "l")?.latitude, 22.8);
  assert.equal(applied.liveWindowMs, WINDOW);
  assert.equal(applyLiveUpdate(list, { ...update!, id: "unknown" }), list);
  assert.equal(parseLiveUpdate(null), null);
  assert.equal(parseLiveUpdate({ id: "a" }), null);
  assert.equal(parseLiveUpdate({ id: "a", busId: "B", isTrackingActive: true, latitude: 999, longitude: 1 })?.latitude, null);
  assert.equal(parseLiveUpdate({ id: "a", busId: "B", isTrackingActive: false, latitude: null, longitude: null, updatedAt: 5 })?.updatedAt, null);

  // an update that is older than what is shown never moves the bus back
  assert.equal(applyLiveUpdate(applied, { ...update!, latitude: 1, updatedAt: "2020-01-01T00:00:00Z" }), applied);
  const older = { ...list, data: list.data.map((b) => ({ ...b, updatedAt: "2020-01-01T00:00:00Z", latitude: 1 })) };
  assert.equal(keepNewer(older, applied).data.find((b) => b.id === "a")?.latitude, 22.9);
  assert.equal(keepNewer(applied, older).data.find((b) => b.id === "a")?.latitude, 22.9);
  assert.equal(keepNewer(list, undefined), list);

  // GPS readings
  {
    const T = 1_000_000;
    const M = 1 / 111_195; // one metre of latitude in degrees
    const fix = (over: Partial<Fix> = {}): Fix => ({ latitude: 22.8, longitude: 89.5, speed: 10, heading: 90, accuracy: 5, time: T, ...over });
    assert.ok(Math.abs(distanceMetres(fix(), fix({ latitude: 22.8 + 100 * M })) - 100) < 0.5);
    assert.equal(Math.round(bearing(fix(), fix({ longitude: 89.6 }))), 90);
    assert.equal(Math.round(bearing(fix(), fix({ latitude: 22.7 }))), 180);

    const first = filterFix(EMPTY_FILTER, fix());
    assert.ok(first.accepted);
    const next = (over: Partial<Fix>) => filterFix(first.state, fix({ time: T + 2_000, ...over }));
    assert.equal(next({ latitude: 22.8 + 20 * M }).accepted?.latitude, 22.8 + 20 * M);
    assert.equal(next({ time: T }).accepted, null); // the same reading twice
    assert.equal(next({ latitude: 0, longitude: 0 }).accepted, null);
    // poor accuracy: dropped, but better than nothing after a while, and never when it is useless
    assert.equal(next({ accuracy: 60 }).accepted, null);
    assert.ok(next({ accuracy: 60, time: T + 25_000 }).accepted);
    assert.equal(next({ accuracy: 500, time: T + 60_000 }).accepted, null);
    // a jump of 2 km in 2 s is dropped, unless the readings keep saying so
    const far = (n: number) => fix({ latitude: 22.8 + 2_000 * M, time: T + n * 2_000 });
    const j1 = filterFix(first.state, far(1));
    const j2 = filterFix(j1.state, far(2));
    const j3 = filterFix(j2.state, far(3));
    assert.deepEqual([j1.accepted, j2.accepted], [null, null]);
    assert.ok(j3.accepted);
    // standing still: no wandering, and the direction stays
    const still = next({ speed: 0.2, heading: 251, latitude: 22.8 + 5 * M }).accepted!;
    assert.deepEqual([still.latitude, still.heading, still.speed], [22.8, 90, 0]);
    // moving without a direction from the GPS: worked out from the movement
    assert.equal(Math.round(next({ heading: null, latitude: 22.8 + 20 * M }).accepted!.heading!), 0);

    const moved = fix({ latitude: 22.9 });
    assert.equal(isSendDue(fix(), null, 0, 0), true);
    assert.equal(isSendDue(moved, fix(), 0, 1_000), false);
    assert.equal(isSendDue(moved, fix(), 0, 1_900), true);
    assert.equal(isSendDue(fix(), fix(), 0, 5_000), false);
    assert.equal(isSendDue(fix(), fix(), 0, 10_000), true);
  }

  // sign-in form and device id
  assert.ok(validateBusLogin("", "1234"));
  assert.ok(validateBusLogin("BUS-01", ""));
  assert.ok(validateBusLogin("x".repeat(61), "1234"));
  assert.ok(validateBusLogin("BUS-01", "x".repeat(33)));
  assert.equal(validateBusLogin(" BUS-01 ", "1234"), null);
  assert.ok(isValidDeviceId("android-9774d56d682e549c") && !isValidDeviceId("short") && !isValidDeviceId("has space in it") && !isValidDeviceId("x".repeat(129)));
  assert.equal(cleanDeviceId("ios-AB12 CD/34#"), "ios-AB12CD34");

  // the map script cannot be broken out of by a strange bus id
  const evil = buildPointsScript([{ id: "x", label: "</script><script>alert(1)</script>\u2028", latitude: 1, longitude: 2, heading: null, freshness: "live" }], "x", true);
  assert.ok(!/<\/?script/i.test(evil) && !evil.includes("\u2028\n"));
  assert.ok(evil.startsWith("window.__setPoints &&") && evil.endsWith("true;"));
  const html = buildMapHtml();
  assert.ok(html.includes("integrity=\"sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=\"") && html.includes("integrity=\"sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=\""));
  assert.ok(!html.includes("innerHTML"));

  // bus staff stay apart from users, and users never reach the admin endpoints
  const read = (...parts: string[]) => readFileSync(join(appRoot, ...parts), "utf8");
  const http = read("lib", "bus", "busHttp.ts");
  assert.ok(http.includes('credentials: "omit"') && !/from "@\/lib\/session"/.test(http) && !http.includes("getToken("));
  assert.ok(!/BusStaff|useBusStaff/.test(read("context", "AuthContext.tsx")));
  assert.ok(!/AuthContext|lib\/session/.test(read("context", "BusStaffContext.tsx")) && !/AuthContext|lib\/session/.test(read("lib", "bus", "busSession.ts")));
  assert.ok(read("lib", "bus", "busSession.ts").includes("ku_ums_bus_token") && !read("lib", "session.ts").includes("ku_ums_bus"));
  const busApi = read("api", "bus.api.ts");
  assert.ok(busApi.includes('requestData<LiveBusList>("/bus/live"'));
  sourceFiles(appRoot).forEach((file) => {
    const text = readFileSync(file, "utf8");
    // Managing buses and approving phones is the Super Admin's job on the web
    assert.ok(!/\/device\/(approve|revoke|reset)|\/bus\/[^"'`]*\/active|(requestData|busRequestData)(<[^()]*>)?\(\s*["'`]\/bus["'`]/.test(text), `bus admin endpoint in ${file}`);
    // Bus staff screens never ask for user data, and the user screens never use the bus token
    if (/[\\/]bus-staff[\\/]/.test(file)) assert.ok(!/useAuth\(/.test(text), `user session used on a bus staff screen: ${file}`);
    if (/[\\/]app[\\/]bus[\\/]/.test(file)) assert.ok(!/useBusStaff\(|getBusToken/.test(text), `bus token used on a viewer screen: ${file}`);
  });
  assert.ok(read("app", "_layout.tsx").includes('busStatus === "signedOut"'));
}

console.log("All logic tests passed");

// ---------- cancelled and moved classes ----------
{
  const change = (over: Partial<ClassChange>): ClassChange => ({
    id: "c1", date: "2025-12-15", status: "CANCELLED", newDate: null, newStartTime: null, newEndTime: null, note: null, newClassroom: null, ...over,
  });
  const room = { id: "r2", roomNo: "305" };
  // Monday 15 Dec 2025, 10:30 in Dhaka
  const monday = zonedNow(new Date("2025-12-15T04:30:00Z"));
  const on = (items: ClassScheduleItem[], key: string) => classesOnDate(items, parseDateKey(key)!, monday, new Map());

  const cancelled = { ...mk("k1", "MONDAY", "10:00 AM", "11:00 AM"), changes: [change({ note: "Conference" })] };
  const [gone] = on([cancelled], "2025-12-15");
  assert.equal(gone.notice, "CANCELLED");
  assert.equal(takesPlace(gone), false);
  assert.equal(on([cancelled], "2025-12-22")[0].notice, null); // only that one date
  assert.deepEqual(schedulesHeldToday([cancelled], monday), []);
  assert.equal(canChangeClass(gone, monday, null), true); // can still be put back before its end

  const moved = {
    ...mk("k1", "MONDAY", "10:00 AM", "11:00 AM"),
    changes: [change({ status: "MOVED", newDate: "2025-12-16", newStartTime: "02:00 PM", newEndTime: "03:00 PM", newClassroom: room })],
  };
  const [away] = on([moved], "2025-12-15");
  assert.equal(away.notice, "MOVED_AWAY");
  assert.equal(away.startMinutes, 600); // the original time stays visible
  assert.equal(changeText(away), "Moved to Tue, 16 Dec, 02:00 PM, room 305");
  const [here] = on([moved], "2025-12-16");
  assert.equal(here.notice, "MOVED_HERE");
  assert.equal(here.startMinutes, 14 * 60);
  assert.equal(here.room, "305");
  assert.equal(here.originalDate, "2025-12-15"); // what the server wants to hear
  assert.equal(on([{ ...moved, changes: undefined }], "2025-12-16").length, 0); // an older server

  // To another time on the same day: both are in the list, with different keys
  const sameDay = {
    ...mk("k1", "MONDAY", "09:00 AM", "10:00 AM"),
    changes: [change({ status: "MOVED", newDate: "2025-12-15", newStartTime: "02:00 PM", newEndTime: "03:00 PM", newClassroom: room })],
  };
  const both = on([sameDay], "2025-12-15");
  assert.deepEqual(both.map((c) => c.notice), ["MOVED_AWAY", "MOVED_HERE"]);
  assert.equal(new Set(both.map((c) => c.key)).size, 2);
  assert.equal(schedulesHeldToday([sameDay], monday).length, 1);
  assert.equal(canChangeClass(both[1], monday, "PENDING"), true);
  assert.equal(canChangeClass(both[1], monday, "TAKEN"), false);
  const over = on([mk("k2", "MONDAY", "09:00 AM", "10:00 AM")], "2025-12-15")[0];
  assert.equal(canChangeClass(over, monday, "NOT_TAKEN"), false);
}

// ---------- academic calendar ----------
{
  const weeks = monthWeeks("2027-02"); // starts on a Monday, 28 days
  assert.equal(weeks.length, 5);
  assert.equal(weeks[0][1].day, 1);
  assert.equal(monthWeeks("2026-02").length, 4); // starts on a Sunday, 28 days
  assert.equal(shiftMonth("2026-12", 1), "2027-01");
  assert.equal(shiftMonth("2027-01", -1), "2026-12");
  const events = calendarEvents(
    [{ date: "2027-02-21", type: "HOLIDAY", title: "Language Day" }, { date: "2027-02-10", type: "EXAM_DAY", title: null }],
    []
  );
  assert.deepEqual(events.map((e) => e.title), ["Exam day", "Language Day"]);
}

// ---------- alerts, password, colours ----------
{
  assert.equal(channelId("message", "pop", true), "message-pop-vibrate"); // the same names as on the backend
  assert.equal(channelId("alert", null, false), "alert-none-still");
  assert.ok(isOurChannel("alert-none-still") && !isOurChannel("expo_notifications_fallback_notification_channel"));
  TONES.forEach(({ id }) => assert.ok(existsSync(join(__dirname, "..", "assets", "sounds", `${id}.wav`)), id));
  assert.deepEqual(resolveNotificationTarget("/schedule", "TEACHER", ""), { kind: "app", href: "/teacher/schedule" });
  assert.deepEqual(resolveNotificationTarget("/schedule", "STUDENT", ""), { kind: "app", href: "/schedule" });
  assert.equal(isStrongPassword("Abc12!"), true);
  assert.equal(isStrongPassword("abcdef1"), false);

  const luminance = (hex: string) =>
    [1, 3, 5]
      .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
      .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
  const contrast = (a: string, b: string) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  (["light", "dark"] as const).forEach((scheme) =>
    ACCENT_OPTIONS.filter((o) => o.id !== "blue").forEach(({ id }) => {
      const c = withAccent(scheme === "dark" ? darkColors : lightColors, id, scheme);
      assert.ok(contrast(c.primary, c.primaryForeground) >= 4.5, `${id} ${scheme} button`);
      assert.ok(contrast(c.secondary, c.secondaryForeground) >= 4.5, `${id} ${scheme} tint`);
      assert.ok(contrast(c.primary, c.card) >= 4.5, `${id} ${scheme} link`);
      assert.ok(contrast(c.heroTo, "#ffffff") >= 3, `${id} ${scheme} hero`);
    })
  );
}
