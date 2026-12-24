import assert from 'node:assert/strict';
import { test } from 'node:test';
import { KeyProblem, checkKey, connectAi } from '../src/cloudflare.js';

const key = { accountId: 'a'.repeat(32), token: 'khoa-thu-nghiem-khong-co-that' };

test('gọi AI đúng tài khoản, đúng khoá, và trả nguyên luồng chữ', async (context) => {
  const fetchMock = context.mock.method(globalThis, 'fetch', async () => Response.json({ result: { text: 'xin chào' } }));
  const ai = connectAi(key);
  assert.deepEqual(await ai.run('@cf/mo-hinh', { prompt: 'a' }), { text: 'xin chào' });
  assert.ok(await ai.run('@cf/mo-hinh', { stream: true }) instanceof ReadableStream);
  const [url, { headers }] = fetchMock.mock.calls[0].arguments;
  assert.equal(url, `https://api.cloudflare.com/client/v4/accounts/${key.accountId}/ai/run/@cf/mo-hinh`);
  assert.equal(headers.authorization, `Bearer ${key.token}`);
});

test('khoá sai dạng thì không gửi đi đâu, khoá bị từ chối thì báo rõ', async (context) => {
  const fetchMock = context.mock.method(globalThis, 'fetch', async () => new Response('', { status: 403 }));
  await assert.rejects(checkKey({ ...key, accountId: 'abc' }), KeyProblem);
  await assert.rejects(checkKey({ ...key, token: 'có dấu cách' }), KeyProblem);
  assert.equal(fetchMock.mock.callCount(), 0);
  await assert.rejects(checkKey(key), /không nhận khoá này/);
  fetchMock.mock.mockImplementation(async () => new Response('', { status: 429 }));
  await assert.rejects(checkKey(key), /đang bận/);
});
