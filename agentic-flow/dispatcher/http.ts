export type Fetch = typeof fetch;

const ensureOk = async (response: Response, url: string, init: RequestInit) => {
  if (!response.ok) {
    throw new Error(`${init.method ?? 'GET'} ${url} failed with HTTP ${response.status}: ${await response.text()}`);
  }
};

export const requestJson = async <T>(fetchFn: Fetch, url: string, init: RequestInit = {}): Promise<T> => {
  const response = await fetchFn(url, init);
  await ensureOk(response, url, init);
  return response.json();
};

export const send = async (fetchFn: Fetch, url: string, init: RequestInit): Promise<void> => {
  const response = await fetchFn(url, init);
  await ensureOk(response, url, init);
};
