// Run with: npx tsx tests/offeredCourses.test.ts
import "./setup";
import assert from "node:assert/strict";
import { groupOfferedCourses } from "../src/lib/termRegistration";
import type { OfferedCourse } from "../src/types/course";

const course = (courseCode: string, academicYear?: string, academicTerm?: string, status = "OPEN"): OfferedCourse => ({
  id: courseCode,
  isCompulsory: true,
  status,
  academicYear,
  academicTerm,
  course: { id: courseCode, courseCode, title: courseCode, credit: "3" },
});

const groups = groupOfferedCourses([
  course("X 1"),
  course("B 2201", "2nd Year", "2nd Term"),
  course("A 1206", "1st Year", "2nd Term"),
  course("A 1205", "1st Year", "2nd Term"),
  course("A 1101", "1st Year", "1st Term"),
  course("A 1207", "1st Year", "2nd Term", "CANCELLED"),
]);
assert.deepEqual(
  groups.map(([label, items]) => [label, items.map((item) => item.id)]),
  [
    ["1st Year · 1st Term", ["A 1101"]],
    ["1st Year · 2nd Term", ["A 1205", "A 1206"]],
    ["2nd Year · 2nd Term", ["B 2201"]],
    ["Other courses", ["X 1"]],
  ]
);
assert.deepEqual(groupOfferedCourses([]), []);

console.log("offered courses tests passed");
