import { spawn } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, sep } from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { handleApi } from './src/api.js';
import { createAccounts } from './src/accounts.js';
import { checkKey, connectAi, readKey, writeKey } from './src/cloudflare.js';
import { createStore } from './src/store.js';
import { createVoiceService } from './src/voice-service.js';

const PORT = 8787;
const ADDRESS = `http://localhost:${PORT}`;
const shouldOpenBrowser = process.argv.includes('--open');
const publicFolder = fileURLToPath(new URL('./public', import.meta.url));
const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};

const savedKey = await readKey();
const voice = createVoiceService(fileURLToPath(new URL('./giong-noi', import.meta.url)));
const services = {
  voice,
  accounts: createAccounts(createStore(fileURLToPath(new URL('./du-lieu', import.meta.url)))),
  AI: savedKey && connectAi(savedKey),
  async turnOnAi(key) {
    await checkKey(key);
    await writeKey(key);
    services.AI = connectAi(key);
  },
};

const server = createServer(async (request, response) => {
  try {
    if (!isFromThisMachine(request)) sendText(response, 403, 'Chỉ dùng được từ chính máy này');
    else if (request.url.startsWith('/api/')) await sendApiAnswer(request, response);
    else await sendFile(request, response);
  } catch (error) {
    console.error(error);
    if (!response.headersSent) sendText(response, 500, 'Máy chủ gặp lỗi');
    response.end();
  }
});

// Chặn trang web lạ gửi yêu cầu tới máy chủ này để dùng lượt AI của nhóm.
function isFromThisMachine({ headers: { host, origin } }) {
  return [`localhost:${PORT}`, `127.0.0.1:${PORT}`].includes(host) && (!origin || origin === `http://${host}`);
}

function sendText(response, status, text) {
  response.writeHead(status, { 'content-type': 'text/plain; charset=utf-8' }).end(text);
}

async function sendApiAnswer(request, response) {
  const answer = await handleApi(new Request(ADDRESS + request.url, {
    method: request.method,
    headers: { 'content-type': request.headers['content-type'] ?? '', cookie: request.headers.cookie ?? '' },
    body: request.method === 'POST' ? Readable.toWeb(request) : undefined,
    duplex: 'half',
  }), services);
  response.writeHead(answer.status, Object.fromEntries(answer.headers));
  Readable.fromWeb(answer.body).pipe(response);
}

async function sendFile(request, response) {
  const { pathname } = new URL(request.url, ADDRESS);
  const path = join(publicFolder, decodeURIComponent(pathname === '/' ? '/index.html' : pathname));
  const file = path.startsWith(publicFolder + sep) && await stat(path).catch(() => undefined);
  if (!file || !file.isFile()) {
    sendText(response, 404, 'Không có trang này');
    return;
  }
  response.writeHead(200, {
    'content-type': contentTypes[extname(path)] ?? 'application/octet-stream',
    'content-length': file.size,
    'cache-control': 'no-cache',
  });
  createReadStream(path).pipe(response);
}

function openBrowser() {
  if (shouldOpenBrowser) spawn('cmd', ['/c', 'start', '', 'msedge', ADDRESS], { stdio: 'ignore' });
}

server.on('error', async (error) => {
  if (error.code !== 'EADDRINUSE') throw error;
  const isTeachLab = await fetch(`${ADDRESS}/api/status`, { method: 'POST' }).then(({ ok }) => ok, () => false);
  if (isTeachLab) {
    openBrowser();
    return;
  }
  console.error(`Cổng ${PORT} đang bị chương trình khác dùng. Tắt chương trình đó rồi mở lại TeachLab.`);
  process.exitCode = 1;
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`TeachLab đang chạy tại ${ADDRESS}`);
  console.log(services.AI ? 'AI đang bật.' : 'Chưa bật AI. Bạn bật ở biểu tượng góc dưới bên trái trang chọn tình huống.');
  console.log('Đóng cửa sổ này để tắt.');
  openBrowser();
  voice.openIfDownloaded();
});
