// Run with: npx tsx tests/payment.test.ts
import "./setup";
import assert from "node:assert/strict";
import { buildSlipHtml, formatMethod, formatPaidAt, formatTaka, outcomeFromUrl } from "../src/lib/payment";
import type { TermPayment } from "../src/types/payment";

assert.equal(formatTaka(1705), "৳1,705");
assert.equal(formatTaka(1234567.5), "৳1,234,567.50");
assert.equal(formatTaka(50), "৳50");

// University time, also over midnight
assert.equal(formatPaidAt("2026-12-30T19:04:00.000Z"), "31 Dec 2026, 01:04");
assert.equal(formatPaidAt(null), "-");

assert.equal(formatMethod("BKASH-BKash"), "BKash");
assert.equal(formatMethod("VISA-Dutch Bangla"), "VISA (Dutch Bangla)");
assert.equal(formatMethod(null), "-");

const result = "https://ku.example/api/v1/payment/result?payment=";
assert.equal(outcomeFromUrl(`${result}paid`), "paid");
assert.equal(outcomeFromUrl(`${result}cancelled`), "cancelled");
assert.equal(outcomeFromUrl(`${result}other`), null);
assert.equal(outcomeFromUrl("https://bank.example/pay?next=/api/v1/payment/result?payment=paid"), null);

const slip: TermPayment = {
  id: "1", slipNo: "KU1", status: "PAID", termName: "Term One", academicSession: "2026-2027",
  academicYear: "1st Year", academicTerm: "1st Term", studentId: "230201",
  studentName: `<script>alert("x")</script>`, disciplineName: "CSE & Data", admissionSession: null, credits: 3,
  courses: [{ courseCode: "CSE 1101", title: "Structured Programming", credits: 3 }],
  feeItems: [{ label: "Library", amount: 100 }], amount: 1705,
  paidAt: "2026-12-30T07:04:00.000Z", method: "NAGAD-Nagad", transactionId: "BANK1",
};
const html = buildSlipHtml(slip);
assert.ok(!html.includes("<script>"));
assert.ok(html.includes('<img src="data:image/png;base64,'));
["KU1", "230201", "CSE &#38; Data", "BDT 1,705", "30 Dec 2026, 13:04", "Nagad", "BANK1", "Structured Programming"].forEach((text) =>
  assert.ok(html.includes(text), text)
);

console.log("payment tests passed");
