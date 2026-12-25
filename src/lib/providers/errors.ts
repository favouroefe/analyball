// Provider-neutral error. Callers catch ProviderError and switch on `kind`;
// each provider throws its own subclass (e.g. ApiFootballError) for clearer logs.

export type ProviderErrorKind =
  | "missing-key" // API key not configured
  | "network" // request never got a response (offline, DNS, timeout)
  | "http" // server answered with a non-2xx status
  | "api" // server answered but reported an error (bad key, quota, plan limits)
  | "invalid-response"; // body wasn't the shape we expect

export class ProviderError extends Error {
  readonly kind: ProviderErrorKind;

  constructor(kind: ProviderErrorKind, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "ProviderError";
    this.kind = kind;
  }
}
