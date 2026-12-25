import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const hashPassword = promisify(scrypt);
const KEY_LENGTH = 64;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 200;
const LOGIN_DAYS = 30;
const DAY_MS = 86_400_000;
const MAX_TRIES = 5;
const TRY_WINDOW_MS = 60_000;
const MAX_SESSIONS = 200;
const FILE = 'tai-khoan';
const empty = () => ({ users: [], logins: [] });

export class AccountProblem extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

const tokenHash = (token) => createHash('sha256').update(token).digest('hex');
const sessionsOf = (userId) => `buoi-luyen-${userId}`;
const forOwner = ({ id, name, email }) => ({ id, name, email });

export function createAccounts(store, { now = Date.now } = {}) {
  const tries = new Map();

  function checkTries(email) {
    const recent = (tries.get(email) ?? []).filter((time) => now() - time < TRY_WINDOW_MS);
    tries.set(email, recent);
    if (recent.length >= MAX_TRIES) throw new AccountProblem('Bạn thử quá nhiều lần. Chờ một phút rồi thử lại.', 429);
  }

  async function startLogin(userId) {
    const token = randomBytes(32).toString('base64url');
    await store.change(FILE, empty(), ({ logins }) => {
      const alive = logins.filter(({ expiresAt }) => expiresAt > now());
      logins.splice(0, logins.length, ...alive, { hash: tokenHash(token), userId, expiresAt: now() + LOGIN_DAYS * DAY_MS });
    });
    return token;
  }

  return {
    // Chỉ tạo tài khoản, chưa đăng nhập. Người dùng tự đăng nhập sau đó.
    async register({ name, email, password }) {
      const person = { name: readName(name), email: readEmail(email) };
      checkNewPassword(password);
      const salt = randomBytes(16).toString('hex');
      const hash = (await hashPassword(password, salt, KEY_LENGTH)).toString('hex');
      const user = await store.change(FILE, empty(), ({ users }) => {
        if (users.some((other) => other.email === person.email)) throw new AccountProblem('Email này đã có tài khoản. Bạn đăng nhập nhé.', 409);
        const created = { id: randomUUID(), ...person, salt, hash, createdAt: now() };
        users.push(created);
        return created;
      });
      return forOwner(user);
    },

    async login({ email, password }) {
      const address = readEmail(email);
      checkTries(address);
      const { users } = await store.read(FILE, empty());
      const user = users.find((other) => other.email === address);
      // Email lạ vẫn tính băm, để không đoán được email nào đã đăng ký qua thời gian trả lời.
      const given = await hashPassword(String(password ?? '').slice(0, MAX_PASSWORD_LENGTH), user?.salt ?? 'khong-co', KEY_LENGTH);
      if (!user || !timingSafeEqual(given, Buffer.from(user.hash, 'hex'))) {
        tries.get(address).push(now());
        throw new AccountProblem('Email hoặc mật khẩu chưa đúng.', 401);
      }
      tries.delete(address);
      return { user: forOwner(user), token: await startLogin(user.id) };
    },

    async logout(token) {
      if (token) await store.change(FILE, empty(), ({ logins }) => { logins.splice(0, logins.length, ...logins.filter(({ hash }) => hash !== tokenHash(token))); });
    },

    async whoIs(token) {
      if (!token) return undefined;
      const { users, logins } = await store.read(FILE, empty());
      const login = logins.find(({ hash, expiresAt }) => hash === tokenHash(token) && expiresAt > now());
      const user = login && users.find(({ id }) => id === login.userId);
      return user && forOwner(user);
    },

    async remove({ id }) {
      await store.change(FILE, empty(), (content) => {
        content.users = content.users.filter((user) => user.id !== id);
        content.logins = content.logins.filter(({ userId }) => userId !== id);
      });
      await store.remove(sessionsOf(id));
    },

    // Luyện lại cùng một buổi thì cập nhật buổi cũ, không thêm buổi mới.
    saveSession: ({ id }, session) => store.change(sessionsOf(id), [], (sessions) => {
      const saved = readSession(session);
      const others = sessions.filter((other) => other.id !== saved.id);
      sessions.splice(0, sessions.length, saved, ...others.slice(0, MAX_SESSIONS - 1));
    }),
    async listSessions({ id }) {
      return (await store.read(sessionsOf(id), [])).map(({ review, ...summary }) => summary);
    },
    async readSession({ id }, sessionId) {
      const found = (await store.read(sessionsOf(id), [])).find((session) => session.id === sessionId);
      if (!found) throw new AccountProblem('Không tìm thấy buổi luyện này.', 404);
      return found;
    },
  };
}

function readName(name) {
  const text = String(name ?? '').trim();
  if (text === '' || text.length > 60) throw new AccountProblem('Bạn điền tên từ 1 đến 60 ký tự nhé.');
  return text;
}

function readEmail(email) {
  const text = String(email ?? '').trim().toLowerCase();
  if (text.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) throw new AccountProblem('Email chưa đúng.');
  return text;
}

function checkNewPassword(password) {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) throw new AccountProblem(`Mật khẩu cần ít nhất ${MIN_PASSWORD_LENGTH} ký tự.`);
  if (password.length > MAX_PASSWORD_LENGTH) throw new AccountProblem('Mật khẩu dài quá.');
}

function readSession({ id, situationId, title, startedAt, isResolved, rank, reason, turns, seconds, mode, address, language, goals, review } = {}) {
  if (typeof id !== 'string' || typeof situationId !== 'string' || !Array.isArray(goals)) throw new AccountProblem('Buổi luyện gửi lên bị thiếu phần.');
  return { id, situationId, title, startedAt, isResolved: Boolean(isResolved), rank, reason, turns, seconds, mode, address, language, goals, review };
}
