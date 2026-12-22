import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import test from 'node:test';
import {
  calculateDescriptionSimilarity,
  detectPossibleDuplicates
} from '../src/lib/duplicateDetection.js';

const baseComplaint = {
  id: 'CE-TEST-1',
  category: 'Road Damage',
  description: 'A deep pothole is damaging tires and forcing cars to swerve.',
  latitude: 10,
  longitude: 10,
  status: 'In Progress'
};

test('matches nearby open complaints with the same category and similar descriptions', () => {
  const nearby = {
    ...baseComplaint,
    id: 'CE-TEST-2',
    description: 'Deep pothole is damaging tires and making cars swerve.'
  };
  const secondNearby = {
    ...nearby,
    id: 'CE-TEST-6',
    latitude: 10.0001
  };
  const distant = { ...baseComplaint, id: 'CE-TEST-3', latitude: 10.02 };
  const wrongCategory = { ...nearby, id: 'CE-TEST-4', category: 'Garbage / Waste' };
  const resolved = { ...nearby, id: 'CE-TEST-5', status: 'Resolved' };

  const matches = detectPossibleDuplicates(baseComplaint, [
    distant,
    wrongCategory,
    resolved,
    secondNearby,
    nearby
  ]);

  assert.deepEqual(matches.map((match) => match.matchedComplaint.id), ['CE-TEST-2', 'CE-TEST-6']);
  assert.equal(matches[0].categoryMatch, true);
  assert.ok(matches[0].distanceMeters < 100);
  assert.ok(matches[0].descriptionSimilarity >= 0.3);
});

test('description similarity is case- and punctuation-insensitive', () => {
  assert.equal(
    calculateDescriptionSimilarity('Pothole on Main Street!', 'pothole on main street.'),
    1
  );
  assert.equal(calculateDescriptionSimilarity('', 'pothole in road'), 0);
});

const getAvailablePort = async () => {
  const listener = createServer();
  listener.listen(0, '127.0.0.1');
  await once(listener, 'listening');
  const { port } = listener.address();
  await new Promise((resolve, reject) =>
    listener.close((error) => error ? reject(error) : resolve())
  );
  return port;
};

const waitForApi = async (child, baseUrl, getOutput) => {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (child.exitCode !== null) {
      throw new Error(`API process exited before startup:\n${getOutput()}`);
    }
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  throw new Error(`API did not start in time:\n${getOutput()}`);
};

const requestJson = async (baseUrl, path, { method = 'GET', token, body } = {}) => {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' })
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });
  return { status: response.status, payload: await response.json() };
};

test('submission flags only nearby matching complaints and admin review persists', { timeout: 30000 }, async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'civiceye-duplicates-'));
  const dbPath = join(directory, 'database.json');
  const port = await getAvailablePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  let output = '';
  const child = spawn(process.execPath, ['server.js'], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      API_PORT: String(port),
      CIVICEYE_ADMIN_EMAIL: 'admin@example.test',
      CIVICEYE_ADMIN_PASSWORD: 'admin-testing-password',
      CIVICEYE_DB_PATH: dbPath,
      CIVICEYE_DUPLICATE_RADIUS_METERS: '100'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  child.stdout.on('data', (chunk) => { output += chunk.toString(); });
  child.stderr.on('data', (chunk) => { output += chunk.toString(); });

  t.after(async () => {
    if (child.exitCode === null) {
      const exited = once(child, 'exit');
      child.kill();
      await exited;
    }
    await rm(directory, { recursive: true, force: true });
  });

  await waitForApi(child, baseUrl, () => output);

  const register = async (email) => {
    const result = await requestJson(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: { name: email, email, password: 'testing-password' }
    });
    assert.equal(result.status, 201);
    return result.payload;
  };
  const citizen = await register('citizen@example.test');
  const adminLogin = await requestJson(baseUrl, '/api/auth/login', {
    method: 'POST',
    body: { email: 'admin@example.test', password: 'admin-testing-password' }
  });
  assert.equal(adminLogin.status, 200);
  const admin = adminLogin.payload;
  assert.equal(admin.user.role, 'admin');

  const submit = (latitude) => requestJson(baseUrl, '/api/complaints', {
    method: 'POST',
    token: citizen.token,
    body: {
      title: 'Pothole on Test Avenue',
      category: 'Road Damage',
      description: 'A deep pothole is damaging tires and forcing cars to swerve.',
      location: 'Test Avenue',
      latitude,
      longitude: 10
    }
  });

  const first = await submit(10);
  const preflight = await requestJson(baseUrl, '/api/complaints/duplicates/check', {
    method: 'POST',
    token: citizen.token,
    body: {
      title: 'Pothole on Test Avenue',
      category: 'Road Damage',
      description: 'A deep pothole is damaging tires and forcing cars to swerve.',
      latitude: 10.0002,
      longitude: 10
    }
  });
  assert.equal(preflight.status, 200);
  assert.equal(preflight.payload.radiusMeters, 100);
  assert.equal(preflight.payload.possibleDuplicates[0].id, first.payload.complaint.id);

  const nearby = await submit(10.0002);
  const secondNearby = await submit(10.0003);
  const distant = await submit(10.02);
  assert.equal(first.status, 201);
  assert.equal(nearby.status, 201);
  assert.equal(secondNearby.status, 201);
  assert.equal(distant.status, 201);
  assert.equal(nearby.payload.complaint.possibleDuplicate, true);
  assert.equal(nearby.payload.possibleDuplicates[0].id, first.payload.complaint.id);
  assert.deepEqual(
    secondNearby.payload.possibleDuplicates.map((match) => match.id).sort(),
    [first.payload.complaint.id, nearby.payload.complaint.id].sort()
  );
  assert.equal(distant.payload.complaint.possibleDuplicate, false);

  const forbidden = await requestJson(baseUrl, '/api/admin/duplicate-flags', {
    token: citizen.token
  });
  assert.equal(forbidden.status, 403);

  const pending = await requestJson(baseUrl, '/api/admin/duplicate-flags?status=pending', {
    token: admin.token
  });
  assert.equal(pending.status, 200);
  assert.equal(pending.payload.flags.length, 3);
  const flag = pending.payload.flags.find(
    (item) => item.complaintId === nearby.payload.complaint.id
  );
  assert.ok(flag);
  assert.equal(flag.complaint.id, nearby.payload.complaint.id);
  assert.equal(flag.matchedComplaint.id, first.payload.complaint.id);
  assert.equal(flag.complaint.category, 'Road Damage');
  assert.equal(flag.complaint.location, 'Test Avenue');
  assert.equal(flag.complaint.reporter.email, undefined);

  const reviewed = await requestJson(
    baseUrl,
    `/api/admin/duplicate-flags/${encodeURIComponent(flag.id)}`,
    {
      method: 'PATCH',
      token: admin.token,
      body: { decision: 'confirmed', note: 'Same damaged road section.' }
    }
  );
  assert.equal(reviewed.status, 200);
  assert.equal(reviewed.payload.flag.status, 'confirmed');
  assert.equal(reviewed.payload.flag.reviewHistory[0].reviewedBy.email, 'admin@example.test');

  const otherFlag = pending.payload.flags.find((item) => item.id !== flag.id);
  const rejected = await requestJson(
    baseUrl,
    `/api/admin/duplicate-flags/${encodeURIComponent(otherFlag.id)}`,
    {
      method: 'PATCH',
      token: admin.token,
      body: { decision: 'rejected', note: 'Separate damage location.' }
    }
  );
  assert.equal(rejected.status, 200);
  assert.equal(rejected.payload.flag.status, 'rejected');

  const savedDatabase = JSON.parse(await readFile(dbPath, 'utf8'));
  assert.ok(savedDatabase.duplicateFlags.some((item) => item.status === 'confirmed'));
  assert.ok(savedDatabase.duplicateFlags.some((item) => item.status === 'rejected'));
  assert.equal(
    savedDatabase.duplicateFlags.find((item) => item.id === flag.id).reviewHistory.length,
    1
  );
});
