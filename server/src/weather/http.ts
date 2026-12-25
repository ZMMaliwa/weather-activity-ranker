import { WeatherProviderError } from "./types.ts";

const TIMEOUT_MS = 8_000;

/**
 * GETs JSON with a timeout. Any failure becomes a WeatherProviderError, so callers
 * only need to handle one error type. The URL is kept out of the message because
 * it can contain an API key.
 */
export async function getJson<T>(
  fetchFn: typeof fetch,
  baseUrl: string,
  params: Record<string, string>,
): Promise<T> {
  const url = `${baseUrl}?${new URLSearchParams(params)}`;
  const host = new URL(baseUrl).host;
  let response: Response;
  try {
    response = await fetchFn(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (cause) {
    throw new WeatherProviderError(`Request to ${host} failed`, { cause });
  }
  if (!response.ok) throw new WeatherProviderError(`${host} responded with HTTP ${response.status}`);
  try {
    return (await response.json()) as T;
  } catch (cause) {
    throw new WeatherProviderError(`${host} sent invalid JSON`, { cause });
  }
}
