import { createServer } from 'node:http';
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { copyFile, mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { INITIAL_COMPLAINTS } from './src/data/mockComplaints.js';
import { createComplaintRecord } from './src/data/complaintFactory.js';

const ROOT = dirname(fileURLToPath(import.meta.url));
const DB_PATH = resolve(process.env.CIVICEYE_DB_PATH || resolve(ROOT, '.data', 'civiceye.json'));
const PORT = Number(process.env.API_PORT) || 3001;
const MAX_BODY_BYTES = 15 * 1024 * 1024;
const sessions = new Map();
const DEFAULT_USER = {
  name: 'Alex Morgan',
  email: 'alex.morgan@civicmail.org',
  phone: '+1 (555) 234-5678',
  ward: 'Ward 7 - Metro Central',
  address: '742 Evergreen Terrace, Sector 4',
  avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
  joinDate: 'October 2023',
  citizenId: 'CIV-8921-OK',
  notificationPrefs: { email: true, sms: false, aiUpdates: true }
};
const VALID_STATUSES = ['Submitted', 'Under Review', 'Assigned', 'In Progress', 'Resolved'];

const passwordHash = (password, salt) =>
  scryptSync(password, salt, 64).toString('hex');

const publicUser = ({ passwordHash: _hash, salt: _salt, ...user }) => user;

const send = (response, status, payload) => {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  response.end(JSON.stringify(payload));
};

const readBody = (request) => new Promise((resolveBody, reject) => {
  let size = 0;
  const chunks = [];
  request.on('data', (chunk) => {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      reject(Object.assign(new Error('Request body exceeds 15 MB'), { status: 413 }));
      request.destroy();
      return;
    }
    chunks.push(chunk);
  });
  request.on('end', () => {
    try {
      resolveBody(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
    } catch {
      reject(Object.assign(new Error('Request body must be valid JSON'), { status: 400 }));
    }
  });
  request.on('error', reject);
});

let pendingSave = Promise.resolve();
const persist = () => {
  const snapshot = JSON.stringify(database, null, 2);
  pendingSave = pendingSave.catch(() => {}).then(async () => {
    const temporaryPath = `${DB_PATH}.${randomUUID()}.tmp`;
    await writeFile(temporaryPath, snapshot, 'utf8');
    await copyFile(temporaryPath, DB_PATH);
    await unlink(temporaryPath);
  });
  return pendingSave;
};

const initialize = async () => {
  await mkdir(dirname(DB_PATH), { recursive: true });
  try {
    database = JSON.parse(await readFile(DB_PATH, 'utf8'));
    if (!Array.isArray(database.users) || !Array.isArray(database.complaints)) {
      throw new Error('Stored database has an invalid shape');
    }
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    const salt = randomBytes(16).toString('hex');
    database = {
      users: [{
        ...DEFAULT_USER,
        salt,
        passwordHash: passwordHash('CitySafe2024!', salt)
      }],
      complaints: structuredClone(INITIAL_COMPLAINTS)
    };
    await persist();
  }
};

let database;

const getSessionUser = (request) => {
  const token = request.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
  const email = token && sessions.get(token);
  return email ? database.users.find((user) => user.email === email) : undefined;
};

const requireUser = (request, response) => {
  const user = getSessionUser(request);
  if (!user) send(response, 401, { error: 'Please sign in to continue.' });
  return user;
};

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
    const route = url.pathname;
    const method = request.method;

    if (method === 'GET' && route === '/api/health') {
      send(response, 200, { status: 'ok' });
      return;
    }

    if (method === 'POST' && route === '/api/auth/login') {
      const { email, password } = await readBody(request);
      const user = database.users.find((entry) => entry.email === String(email || '').trim().toLowerCase());
      const candidate = user ? Buffer.from(passwordHash(String(password || ''), user.salt), 'hex') : Buffer.alloc(64);
      const expected = user ? Buffer.from(user.passwordHash, 'hex') : Buffer.alloc(64);
      if (!user || candidate.length !== expected.length || !timingSafeEqual(candidate, expected)) {
        send(response, 401, { error: 'Email or password is incorrect.' });
        return;
      }
      const token = randomBytes(32).toString('hex');
      sessions.set(token, user.email);
      send(response, 200, { token, user: publicUser(user) });
      return;
    }

    if (method === 'POST' && route === '/api/auth/register') {
      const { name, email, password } = await readBody(request);
      const normalizedEmail = String(email || '').trim().toLowerCase();
      if (!String(name || '').trim() || !/^\S+@\S+\.\S+$/.test(normalizedEmail) || String(password || '').length < 6) {
        send(response, 400, { error: 'Provide a name, valid email, and password with at least 6 characters.' });
        return;
      }
      if (database.users.some((user) => user.email === normalizedEmail)) {
        send(response, 409, { error: 'An account with this email already exists.' });
        return;
      }
      const salt = randomBytes(16).toString('hex');
      const user = {
        ...DEFAULT_USER,
        name: String(name).trim(),
        email: normalizedEmail,
        citizenId: `CIV-${Math.floor(1000 + Math.random() * 9000)}-NW`,
        joinDate: new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
        salt,
        passwordHash: passwordHash(String(password), salt)
      };
      database.users.push(user);
      await persist();
      const token = randomBytes(32).toString('hex');
      sessions.set(token, user.email);
      send(response, 201, { token, user: publicUser(user) });
      return;
    }

    if (method === 'GET' && route === '/api/auth/me') {
      const user = requireUser(request, response);
      if (user) send(response, 200, { user: publicUser(user) });
      return;
    }

    if (method === 'POST' && route === '/api/auth/logout') {
      const token = request.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
      if (token) sessions.delete(token);
      send(response, 200, { status: 'ok' });
      return;
    }

    if (method === 'PUT' && route === '/api/auth/profile') {
      const user = requireUser(request, response);
      if (!user) return;
      const fields = await readBody(request);
      const name = fields.name === undefined ? user.name : String(fields.name).trim();
      const email = fields.email === undefined ? user.email : String(fields.email).trim().toLowerCase();
      if (!name || !/^\S+@\S+\.\S+$/.test(email)) {
        send(response, 400, { error: 'Provide a name and a valid email address.' });
        return;
      }
      if (database.users.some((entry) => entry.email === email && entry !== user)) {
        send(response, 409, { error: 'That email address is already in use.' });
        return;
      }
      const previousEmail = user.email;
      user.name = name;
      user.email = email;
      for (const field of ['phone', 'ward', 'address', 'avatar', 'notificationPrefs']) {
        if (fields[field] !== undefined) user[field] = fields[field];
      }
      for (const [token, sessionEmail] of sessions) {
        if (sessionEmail === previousEmail) sessions.set(token, email);
      }
      for (const complaint of database.complaints) {
        if (complaint.reporter?.email === previousEmail) {
          complaint.reporter.email = email;
          complaint.reporter.name = name;
        }
      }
      await persist();
      send(response, 200, { user: publicUser(user) });
      return;
    }

    if (method === 'GET' && route === '/api/complaints') {
      const user = getSessionUser(request);
      const complaints = user
        ? database.complaints
        : database.complaints.map((complaint) => ({
          ...complaint,
          reporter: { name: complaint.reporter?.name || 'CivicEye Citizen' }
        }));
      send(response, 200, { complaints });
      return;
    }

    if (method === 'POST' && route === '/api/complaints') {
      const user = requireUser(request, response);
      if (!user) return;
      const issue = await readBody(request);
      if (!String(issue.title || '').trim() || !String(issue.description || '').trim() || !String(issue.category || '').trim()) {
        send(response, 400, { error: 'Title, category, and description are required.' });
        return;
      }
      const complaint = createComplaintRecord(issue, user);
      while (database.complaints.some((entry) => entry.id === complaint.id)) {
        complaint.id = `CE-${new Date().getFullYear()}-${Math.floor(8900 + Math.random() * 1000)}`;
      }
      database.complaints.unshift(complaint);
      await persist();
      send(response, 201, { complaint });
      return;
    }

    const statusMatch = route.match(/^\/api\/complaints\/([^/]+)\/status$/);
    if (method === 'PATCH' && statusMatch) {
      const user = requireUser(request, response);
      if (!user) return;
      const complaint = database.complaints.find((entry) => entry.id === decodeURIComponent(statusMatch[1]));
      if (!complaint) {
        send(response, 404, { error: 'Complaint not found.' });
        return;
      }
      const { status } = await readBody(request);
      if (!VALID_STATUSES.includes(status)) {
        send(response, 400, { error: 'Unknown complaint status.' });
        return;
      }
      const now = new Date();
      complaint.status = status;
      complaint.timeline.push({
        date: `${now.toLocaleDateString('en-US', { month: 'short', day: '2-digit' })}, ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
        status,
        note: `Status updated to ${status} by civic operations desk.`
      });
      await persist();
      send(response, 200, { complaint });
      return;
    }

    send(response, 404, { error: 'API route not found.' });
  } catch (error) {
    if (!response.headersSent && !response.destroyed) {
      const status = error.status || 500;
      if (status === 500) console.error('API request failed:', error);
      send(response, status, { error: status === 500 ? 'The server could not complete the request.' : error.message });
    }
  }
});

await initialize();
server.listen(PORT, '0.0.0.0', () => {
  console.log(`CivicEye API listening on http://localhost:${PORT}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
