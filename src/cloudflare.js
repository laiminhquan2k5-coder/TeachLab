import { readFile, writeFile } from 'node:fs/promises';

const keyFile = new URL('../khoa-ai.json', import.meta.url);

export async function readKey() {
  try {
    return JSON.parse(await readFile(keyFile, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  }
}

export const writeKey = (key) => writeFile(keyFile, `${JSON.stringify(key, null, 2)}\n`);

export function connectAi({ accountId, token }) {
  return {
    async run(model, input) {
      const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (!response.ok) throw new Error(`Cloudflare trả về ${response.status}: ${await response.text()}`);
      return input.stream ? response.body : (await response.json()).result;
    },
  };
}

export class KeyProblem extends Error {}

export async function checkKey({ accountId, token }) {
  if (!/^[0-9a-f]{32}$/i.test(accountId)) throw new KeyProblem('Account ID gồm đúng 32 chữ số và chữ cái từ a đến f.');
  if (!/^[\w-]{20,}$/.test(token)) throw new KeyProblem('API Token chưa đúng. Chép lại cả đoạn, không có dấu cách.');
  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/models/search?per_page=1`;
  const { ok, status } = await fetch(url, { headers: { authorization: `Bearer ${token}` } })
    .catch(() => { throw new KeyProblem('Chưa kết nối được Cloudflare. Kiểm tra mạng rồi thử lại.'); });
  if (status === 429 || status >= 500) throw new KeyProblem('Cloudflare đang bận. Chờ một phút rồi thử lại.');
  if (!ok) throw new KeyProblem('Cloudflare không nhận khoá này. Kiểm tra lại Account ID và API Token.');
}
