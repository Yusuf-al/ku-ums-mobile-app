import { requestData } from "@/lib/http";
import { asArray } from "@/lib/format";
import type { RegistrationTerm, TermRegistrationPayload } from "@/types/termRegistration";

export const getTermsApi = async ({ signal }: { signal?: AbortSignal } = {}) =>
  asArray<RegistrationTerm>(await requestData<unknown>("/academic-term/all", { signal }));

/** The backend re-checks the term window, the discipline and every selected course. */
export const registerForTermApi = (payload: TermRegistrationPayload) =>
  requestData<unknown>("/academic-term/term-registration", { method: "POST", body: payload });
