import { readLines } from './lines.js';

const TIMEOUT_MS = 20_000;

export async function callApi(path, body) {
  return (await post(path, body)).json();
}

export async function makeVoice(request) {
  return URL.createObjectURL(await (await post('/api/voice', request)).blob());
}

export async function* streamReplies(request) {
  const { body } = await post('/api/turn', request);
  for await (const line of readLines(body)) yield JSON.parse(line);
}

async function post(path, body) {
  const response = await fetch(path, {
    method: 'POST',
    body: body instanceof Blob ? body : JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error((await response.json()).error);
  return response;
}
