// API-Football HTTP client. The only code in Analyball that talks to API-Football.
//
// Design notes:
// - The API key and fetch function are passed in (dependency injection), so tests can
//   use a fake fetch and this file never reads environment variables itself.
// - Every failure becomes an ApiFootballError with a `kind`, so callers can react to
//   "bad key" differently from "network down" without parsing message strings.
// - This file must only use `import type` from other project files, so the plain-Node
//   script in scripts/ can run it directly.

export const API_FOOTBALL_BASE_URL = "https://v3.football.api-sports.io";

export type ApiFootballErrorKind =
  | "missing-key" // FOOTBALL_API_KEY not configured
  | "network" // request never got a response (offline, DNS, timeout)
  | "http" // server answered with a non-2xx status
  | "api" // HTTP 200 but API-Football reported errors (bad key, quota, plan limits)
  | "invalid-response"; // body wasn't the shape we expect

export class ApiFootballError extends Error {
  readonly kind: ApiFootballErrorKind;

  constructor(kind: ApiFootballErrorKind, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "ApiFootballError";
    this.kind = kind;
  }
}

/** Daily request quota, read from response headers. null when the header is missing. */
export interface Quota {
  dailyLimit: number | null;
  dailyRemaining: number | null;
}

export interface ApiFootballResult<T> {
  data: T;
  quota: Quota;
}

/** Our own summary of the account. Personal details (name, email) are deliberately dropped. */
export interface AccountStatus {
  plan: string;
  active: boolean;
  subscriptionEnds: string | null;
  requestsToday: number;
  dailyLimit: number;
}

export interface ApiFootballClientOptions {
  apiKey: string | undefined;
  fetchFn?: typeof fetch;
  baseUrl?: string;
}

type QueryParams = Record<string, string | number>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * API-Football returns `errors` as an empty array when all is well, or as an
 * object like { token: "..." } (sometimes an array of strings) when something failed.
 */
function listErrors(errors: unknown): string[] {
  if (Array.isArray(errors)) return errors.map(String);
  if (isRecord(errors)) return Object.entries(errors).map(([field, msg]) => `${field}: ${String(msg)}`);
  return [];
}

function readNumberHeader(headers: Headers, name: string): number | null {
  const raw = headers.get(name);
  if (raw === null) return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

export function createApiFootballClient({
  apiKey,
  fetchFn = fetch,
  baseUrl = API_FOOTBALL_BASE_URL,
}: ApiFootballClientOptions) {
  /** GET an endpoint and return its `response` payload, unvalidated (callers validate the shape). */
  async function get(path: string, params: QueryParams = {}): Promise<ApiFootballResult<unknown>> {
    if (!apiKey) {
      throw new ApiFootballError("missing-key", "FOOTBALL_API_KEY is not set. Add it to .env.local.");
    }

    const url = new URL(path, baseUrl);
    for (const [name, value] of Object.entries(params)) {
      url.searchParams.set(name, String(value));
    }

    let res: Response;
    try {
      res = await fetchFn(url, { headers: { "x-apisports-key": apiKey } });
    } catch (cause) {
      throw new ApiFootballError("network", `Could not reach API-Football (${path}).`, { cause });
    }

    if (!res.ok) {
      throw new ApiFootballError("http", `API-Football responded with HTTP ${res.status} for ${path}.`);
    }

    let body: unknown;
    try {
      body = await res.json();
    } catch (cause) {
      throw new ApiFootballError("invalid-response", `Response from ${path} was not valid JSON.`, { cause });
    }

    if (!isRecord(body) || !("response" in body)) {
      throw new ApiFootballError("invalid-response", `Response from ${path} is missing the "response" field.`);
    }

    // The quirk: failures can arrive with HTTP 200, so res.ok alone isn't enough.
    const apiErrors = listErrors(body.errors);
    if (apiErrors.length > 0) {
      throw new ApiFootballError("api", `API-Football rejected ${path}: ${apiErrors.join("; ")}`);
    }

    return {
      data: body.response,
      quota: {
        dailyLimit: readNumberHeader(res.headers, "x-ratelimit-requests-limit"),
        dailyRemaining: readNumberHeader(res.headers, "x-ratelimit-requests-remaining"),
      },
    };
  }

  /** Account plan and today's usage, from the /status endpoint. */
  async function getStatus(): Promise<ApiFootballResult<AccountStatus>> {
    const { data, quota } = await get("/status");

    const subscription = isRecord(data) ? data.subscription : undefined;
    const requests = isRecord(data) ? data.requests : undefined;
    if (
      !isRecord(subscription) ||
      !isRecord(requests) ||
      typeof subscription.plan !== "string" ||
      typeof requests.current !== "number" ||
      typeof requests.limit_day !== "number"
    ) {
      throw new ApiFootballError("invalid-response", "Unexpected shape in /status response.");
    }

    return {
      data: {
        plan: subscription.plan,
        active: subscription.active === true,
        subscriptionEnds: typeof subscription.end === "string" ? subscription.end : null,
        requestsToday: requests.current,
        dailyLimit: requests.limit_day,
      },
      quota,
    };
  }

  return { get, getStatus };
}

export type ApiFootballClient = ReturnType<typeof createApiFootballClient>;
