import { ApiError, requestData } from "@/lib/http";
import { normalizeCumulative, normalizeTermResult } from "@/lib/results";
import type { CumulativeResult, RawCumulativeResult, RawTermResult, TermResult } from "@/types/result";

type Opts = { signal?: AbortSignal };

/**
 * The backend answers 404 ("No published results yet" / "Result not published
 * yet") until the university publishes a term, which is a normal empty state
 * and not an error. Network, 5xx and 401 failures still throw.
 */
async function nullOnNotFound<T>(load: () => Promise<T | null>): Promise<T | null> {
  try {
    return await load();
  } catch (error) {
    if (error instanceof ApiError && error.isNotFound) return null;
    throw error;
  }
}

export const getMyCumulativeResultApi = ({ signal }: Opts = {}): Promise<CumulativeResult | null> =>
  nullOnNotFound(async () =>
    normalizeCumulative(await requestData<RawCumulativeResult | null>("/term-results/my/cumulative", { signal }))
  );

/** Always asks for the assessment breakdown, like the web results page. */
export const getMyTermResultApi = (termId: string, { signal }: Opts = {}): Promise<TermResult | null> =>
  nullOnNotFound(async () =>
    normalizeTermResult(
      await requestData<RawTermResult | null>(
        `/term-results/my/terms/${encodeURIComponent(termId)}?includeAssessments=true`,
        { signal }
      )
    )
  );
