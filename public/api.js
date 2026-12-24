const TIMEOUT_MS = 20_000;

export async function callApi(path, body = {}, { timeoutMs = TIMEOUT_MS } = {}) {
  return (await post(path, body, timeoutMs)).json();
}

export async function makeVoice(request) {
  return URL.createObjectURL(await (await post('/api/voice', request, TIMEOUT_MS)).blob());
}

async function post(path, body, timeoutMs) {
  const response = await fetch(path, {
    method: 'POST',
    body: body instanceof Blob ? body : JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error((await response.json()).error);
  return response;
}
