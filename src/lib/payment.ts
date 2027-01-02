import type { PaymentOutcome, TermPayment } from "@/types/payment";
import { MONTHS_SHORT } from "@/lib/datetime";
import { env } from "@/config/env";
import { SLIP_LOGO } from "@/lib/slipLogo";

/** 1705 -> "৳1,705". Written out because Intl differs between phones. */
export function formatTaka(amount: number, sign = "৳"): string {
  const [whole, decimals] = String(Number(amount.toFixed(2))).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+$)/g, ",");
  return `${sign}${grouped}${decimals ? `.${decimals.padEnd(2, "0")}` : ""}`;
}

/** University time: "30 Dec 2026, 13:04" */
export function formatPaidAt(iso: string | null): string {
  const time = iso ? Date.parse(iso) : NaN;
  if (Number.isNaN(time)) return "-";
  const local = new Date(time + env.utcOffsetMinutes * 60_000);
  const two = (value: number) => String(value).padStart(2, "0");
  return `${two(local.getUTCDate())} ${MONTHS_SHORT[local.getUTCMonth()]} ${local.getUTCFullYear()}, ${two(local.getUTCHours())}:${two(local.getUTCMinutes())}`;
}

/** "BKASH-BKash" -> "BKash", "VISA-Dutch Bangla" -> "VISA (Dutch Bangla)" */
export function formatMethod(method: string | null): string {
  if (!method) return "-";
  const [brand, ...rest] = method.split("-");
  const name = rest.join("-").trim();
  if (!name) return brand;
  return name.toLowerCase().startsWith(brand.toLowerCase()) ? name : `${brand} (${name})`;
}

const OUTCOMES: readonly string[] = ["paid", "failed", "cancelled", "pending"];

/** The payment page is finished when it reaches our own server's result page. */
export function outcomeFromUrl(url: string): PaymentOutcome | null {
  const outcome = /^https?:\/\/[^/?#]+\/api\/v1\/payment\/result\?payment=([a-z]+)$/.exec(url)?.[1];
  return outcome && OUTCOMES.includes(outcome) ? (outcome as PaymentOutcome) : null;
}

const escapeHtml = (value: string | number) =>
  String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

/** The slip as a page, which the phone turns into a PDF. Same content as the website's slip. */
export function buildSlipHtml(slip: TermPayment): string {
  const details: [string, string][] = [
    ["Name", slip.studentName],
    ["Slip no.", slip.slipNo],
    ["Student ID", slip.studentId],
    ["Status", "Paid"],
    ["Discipline", slip.disciplineName],
    ["Paid on", formatPaidAt(slip.paidAt)],
    ["Admission session", slip.admissionSession ?? "-"],
    ["Paid with", formatMethod(slip.method)],
    ["Term", `${slip.termName} (${slip.academicSession})`],
    ["Transaction ID", slip.transactionId ?? "-"],
    ["Year / Term", `${slip.academicYear} / ${slip.academicTerm}`],
  ];
  const money = (amount: number) => formatTaka(amount, "BDT ");

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Payment slip ${escapeHtml(slip.slipNo)}</title>
<style>
@page { size: A4; margin: 14mm; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { font: 12px/1.45 Helvetica, Arial, sans-serif; color: #222; margin: 0; }
header { position: relative; min-height: 68px; padding-top: 12px; margin-bottom: 14px; }
header img { position: absolute; left: 0; top: 0; height: 68px; }
h1 { font-size: 21px; color: #075477; text-align: center; margin: 0; }
h2 { font-size: 14px; font-weight: normal; text-align: center; margin: 2px 0 0; }
.details { display: flex; flex-wrap: wrap; margin-bottom: 14px; }
.details div { width: 50%; padding: 3px 8px 3px 0; display: flex; overflow-wrap: anywhere; }
.details b { width: 108px; flex-shrink: 0; }
table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
th { background: #075477; color: #fff; text-align: left; }
th, td { padding: 6px 8px; border-bottom: 1px solid #dde6ea; }
tr { break-inside: avoid; }
.n { text-align: right; white-space: nowrap; }
.total td { background: #e6f5fb; color: #075477; font-weight: bold; font-size: 14px; }
footer { color: #6e6e6e; font-size: 10px; }
</style></head><body>
<header><img src="${SLIP_LOGO}" alt=""><h1>Khulna University</h1><h2>Term Registration Payment Slip</h2></header>
<div class="details">${details.map(([label, value]) => `<div><b>${label}</b><span>${escapeHtml(value)}</span></div>`).join("")}</div>
<table><tr><th>Code</th><th>Course</th><th class="n">Credits</th></tr>${slip.courses
    .map((course) => `<tr><td>${escapeHtml(course.courseCode)}</td><td>${escapeHtml(course.title)}</td><td class="n">${escapeHtml(course.credits)}</td></tr>`)
    .join("")}</table>
<table><tr><th>Fee</th><th class="n">Amount</th></tr>${slip.feeItems
    .map((item) => `<tr><td>${escapeHtml(item.label)}</td><td class="n">${money(item.amount)}</td></tr>`)
    .join("")}<tr class="total"><td>Total paid</td><td class="n">${money(slip.amount)}</td></tr></table>
<footer>Created by the university management system. No signature is needed.</footer>
</body></html>`;
}
