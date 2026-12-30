export interface PaymentConfig {
  /** Off on the server = nothing about payments is shown */
  enabled: boolean;
  canPayOnline: boolean;
}

/** A bill, and once it is paid also the payment slip */
export interface TermPayment {
  id: string;
  slipNo: string;
  status: "UNPAID" | "PAID";
  termName: string;
  academicSession: string;
  academicYear: string;
  academicTerm: string;
  studentId: string;
  studentName: string;
  disciplineName: string;
  admissionSession: string | null;
  credits: number;
  courses: { courseCode: string; title: string; credits: number }[];
  feeItems: { label: string; amount: number }[];
  amount: number;
  paidAt: string | null;
  method: string | null;
  transactionId: string | null;
}

export interface MyPayment extends TermPayment {
  registrationStatus: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED" | null;
}

/** How the payment page ended */
export type PaymentOutcome = "paid" | "failed" | "cancelled" | "pending";
