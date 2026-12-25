import { WeatherProviderError } from "./types.ts";

/** Upstreams occasionally hang, so the first try gives up sooner and the retry gets longer. */
const ATTEMPT_TIMEOUTS_MS = [5_000, 8_000];

class RetryableError extends Error {}

/**
 * GETs JSON with a timeout, retrying once on timeouts, network errors and 5xx
 * responses (but not 4xx, which won't change). Any failure becomes a
 * WeatherProviderError, so callers only need to handle one error type. Only the
 * host goes in the message, so query strings never end up in logs.
 */
export async function getJson<T>(
  fetchFn: typeof fetch,
  baseUrl: string,
  params: Record<string, string>,
  headers?: Record<string, string>,
): Promise<T> {
  const url = `${baseUrl}?${new URLSearchParams(params)}`;
  const host = new URL(baseUrl).host;
  let lastError: unknown;

  for (const timeout of ATTEMPT_TIMEOUTS_MS) {
    try {
      return await attempt<T>(fetchFn, url, host, timeout, headers);
    } catch (error) {
      if (!(error instanceof RetryableError)) throw error;
      lastError = error.cause;
    }
  }
  throw new WeatherProviderError(`Request to ${host} failed`, { cause: lastError });
}

async function attempt<T>(
  fetchFn: typeof fetch,
  url: string,
  host: string,
  timeoutMs: number,
  headers?: Record<string, string>,
): Promise<T> {
  let response: Response;
  try {
    response = await fetchFn(url, { headers, signal: AbortSignal.timeout(timeoutMs) });
  } catch (cause) {
    throw new RetryableError("network", { cause });
  }
  if (response.status >= 500) {
    throw new RetryableError("server", { cause: new Error(`${host} responded with HTTP ${response.status}`) });
  }
  if (!response.ok) throw new WeatherProviderError(`${host} responded with HTTP ${response.status}`);
  try {
    return (await response.json()) as T;
  } catch (cause) {
    throw new WeatherProviderError(`${host} sent invalid JSON`, { cause });
  }
}
