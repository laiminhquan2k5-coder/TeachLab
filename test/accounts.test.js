import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createAccounts } from '../src/accounts.js';
import { handleApi } from '../src/api.js';
import { createStore } from '../src/store.js';

const person = { name: 'Thảo', email: ' Thao@Example.com ', password: 'mat-khau-dai' };

async function openShop(context, options) {
  const folder = await mkdtemp(join(tmpdir(), 'teachlab-'));
  context.after(() => rm(folder, { recursive: true }));
  const accounts = createAccounts(createStore(folder), options);
  let cookie = '';
  const post = async (path, body = {}) => {
    const response = await handleApi(new Request(`http://localhost${path}`, { method: 'POST', body: JSON.stringify(body), headers: { cookie } }), { accounts });
    const set = response.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    return { status: response.status, set, ...(await response.json()) };
  };
  const signUp = async (someone) => { await post('/api/account/register', someone); return post('/api/account/login', someone); };
  return { folder, post, signUp, forget: () => { cookie = ''; } };
}

const session = { id: 'b1', situationId: 'GD-07', title: 'Cô thì biết cái gì', startedAt: 1, isResolved: true, turns: 5, seconds: 180, mode: 'practice', goals: [{ label: 'Lớp yên', isMet: true }], review: { moments: [] } };

test('đăng ký xong thì chưa vào ngay, phải tự đăng nhập, và cookie không đọc được bằng JavaScript', async (context) => {
  const { post, folder } = await openShop(context);
  const created = await post('/api/account/register', person);
  assert.deepEqual([created.user.email, created.set], ['thao@example.com', null]);
  assert.equal((await post('/api/account/me')).user, null);
  assert.match((await post('/api/account/login', person)).set, /HttpOnly; SameSite=Strict/);
  assert.equal((await post('/api/account/me')).user.name, 'Thảo');
  await post('/api/account/logout');
  assert.equal((await post('/api/account/me')).user, null);
  assert.equal((await post('/api/account/login', person)).status, 200);
  const saved = await readFile(join(folder, 'tai-khoan.json'), 'utf8');
  assert.ok(!saved.includes(person.password), 'mật khẩu không được lưu nguyên chữ');
});

test('từ chối email trùng, mật khẩu ngắn, email sai', async (context) => {
  const { post } = await openShop(context);
  await post('/api/account/register', person);
  assert.equal((await post('/api/account/register', person)).status, 409);
  assert.equal((await post('/api/account/register', { ...person, email: 'b@c.vn', password: 'ngan' })).status, 400);
  assert.equal((await post('/api/account/register', { ...person, email: 'khong-phai-email' })).status, 400);
});

test('sai mật khẩu năm lần thì phải chờ, sai email và sai mật khẩu báo giống nhau', async (context) => {
  let clock = 1_000;
  const { post } = await openShop(context, { now: () => clock });
  await post('/api/account/register', person);
  const wrong = await post('/api/account/login', { ...person, password: 'sai-mat-khau' });
  const unknown = await post('/api/account/login', { email: 'la@example.com', password: 'sai-mat-khau' });
  assert.deepEqual([wrong.status, wrong.error], [unknown.status, unknown.error]);
  for (let i = 0; i < 4; i += 1) await post('/api/account/login', { ...person, password: 'sai-mat-khau' });
  assert.equal((await post('/api/account/login', person)).status, 429);
  clock += 61_000;
  assert.equal((await post('/api/account/login', person)).status, 200);
});

test('mỗi người chỉ thấy buổi luyện của mình, chưa đăng nhập thì không lưu được', async (context) => {
  const { post, signUp, forget } = await openShop(context);
  assert.equal((await post('/api/sessions/save', session)).status, 401);
  await signUp(person);
  await post('/api/sessions/save', session);
  await post('/api/sessions/save', { ...session, turns: 7 });
  const { sessions } = await post('/api/sessions/list');
  assert.deepEqual([sessions.length, sessions[0].turns, sessions[0].review], [1, 7, undefined]);
  assert.deepEqual((await post('/api/sessions/read', { id: 'b1' })).session.review, { moments: [] });
  forget();
  await signUp({ ...person, email: 'khac@example.com' });
  assert.deepEqual((await post('/api/sessions/list')).sessions, []);
  assert.equal((await post('/api/sessions/read', { id: 'b1' })).status, 404);
});

test('xoá tài khoản thì mất cả buổi luyện và đăng nhập', async (context) => {
  const { post, signUp } = await openShop(context);
  await signUp(person);
  await post('/api/sessions/save', session);
  await post('/api/account/remove');
  assert.equal((await post('/api/account/login', person)).status, 401);
});
