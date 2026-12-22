import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import test from 'node:test';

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

const tinyPngDataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/rWQAAAAASUVORK5CYII=';

test('admin repair photo persistence and resolution approval require verification', { timeout: 30000 }, async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'civiceye-repair-'));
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
      GEMINI_API_KEY: ''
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

  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (child.exitCode !== null) throw new Error(`API process exited before startup:\n${output}`);
    try {
      if ((await fetch(`${baseUrl}/api/health`)).ok) break;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    if (attempt === 59) throw new Error(`API did not start in time:\n${output}`);
  }

  const citizen = await requestJson(baseUrl, '/api/auth/register', {
    method: 'POST',
    body: { name: 'Repair Test Citizen', email: 'repair-citizen@example.test', password: 'testing-password' }
  });
  assert.equal(citizen.status, 201);

  const adminLogin = await requestJson(baseUrl, '/api/auth/login', {
    method: 'POST',
    body: { email: 'admin@example.test', password: 'admin-testing-password' }
  });
  assert.equal(adminLogin.status, 200);

  const report = await requestJson(baseUrl, '/api/complaints', {
    method: 'POST',
    token: citizen.payload.token,
    body: {
      title: 'Test avenue pothole',
      category: 'Road Damage',
      description: 'A deep pothole is creating a hazard on Test Avenue.',
      location: 'Test Avenue',
      latitude: 10,
      longitude: 10,
      imageUrl: tinyPngDataUrl
    }
  });
  assert.equal(report.status, 201);
  const complaintId = report.payload.complaint.id;
  const complaintPath = `/api/admin/complaints/${encodeURIComponent(complaintId)}`;

  const citizenDenied = await requestJson(baseUrl, complaintPath, {
    method: 'PATCH',
    token: citizen.payload.token,
    body: { afterRepairImageUrl: tinyPngDataUrl }
  });
  assert.equal(citizenDenied.status, 403);

  const resolveWithoutProof = await requestJson(baseUrl, complaintPath, {
    method: 'PATCH',
    token: adminLogin.payload.token,
    body: { status: 'Resolved', resolutionApproved: true }
  });
  assert.equal(resolveWithoutProof.status, 400);

  const updateStatus = await requestJson(baseUrl, complaintPath, {
    method: 'PATCH',
    token: adminLogin.payload.token,
    body: { status: 'In Progress' }
  });
  assert.equal(updateStatus.status, 200);
  assert.equal(updateStatus.payload.complaint.status, 'In Progress');

  const verifyWithoutRepairPhoto = await requestJson(
    baseUrl,
    `${complaintPath}/verify-repair`,
    { method: 'POST', token: adminLogin.payload.token }
  );
  assert.equal(verifyWithoutRepairPhoto.status, 400);

  const repairPhoto = tinyPngDataUrl;
  const upload = await requestJson(baseUrl, complaintPath, {
    method: 'PATCH',
    token: adminLogin.payload.token,
    body: { afterRepairImageUrl: repairPhoto }
  });
  assert.equal(upload.status, 200);
  assert.equal(upload.payload.complaint.afterRepairImageUrl, repairPhoto);

  const unsupportedOriginalReport = await requestJson(baseUrl, '/api/complaints', {
    method: 'POST',
    token: citizen.payload.token,
    body: {
      title: 'Test blocked drain',
      category: 'Drainage',
      description: 'Water is pooling around a blocked drain on Test Street.',
      location: 'Test Street',
      latitude: 20,
      longitude: 20,
      imageUrl: 'https://unapproved-image-host.example/original.jpg'
    }
  });
  assert.equal(unsupportedOriginalReport.status, 201);
  const unsupportedId = unsupportedOriginalReport.payload.complaint.id;
  const unsupportedPath = `/api/admin/complaints/${encodeURIComponent(unsupportedId)}`;
  const unsupportedRepairUpload = await requestJson(baseUrl, unsupportedPath, {
    method: 'PATCH',
    token: adminLogin.payload.token,
    body: { afterRepairImageUrl: repairPhoto }
  });
  assert.equal(unsupportedRepairUpload.status, 200);
  const imageDiagnostics = await requestJson(
    baseUrl,
    `${unsupportedPath}/verify-repair`,
    { method: 'POST', token: adminLogin.payload.token }
  );
  assert.equal(imageDiagnostics.status, 400);
  assert.match(imageDiagnostics.payload.error, /Original complaint image: available=false/);
  assert.match(imageDiagnostics.payload.error, /Repair image: available=true; actual MIME type=image\/png/);
  assert.equal(imageDiagnostics.payload.imageDiagnostics.originalComplaintImage.valid, false);
  assert.equal(imageDiagnostics.payload.imageDiagnostics.repairImage.actualMimeType, 'image/png');
  assert.equal(
    imageDiagnostics.payload.imageDiagnostics.repairImage.actualSizeBytes,
    Buffer.from(repairPhoto.split(',')[1], 'base64').length
  );

  const verificationWithoutKey = await requestJson(
    baseUrl,
    `${complaintPath}/verify-repair`,
    { method: 'POST', token: adminLogin.payload.token }
  );
  assert.equal(verificationWithoutKey.status, 503);
  assert.match(verificationWithoutKey.payload.error, /GEMINI_API_KEY/);

  const approveWithoutGeminiResult = await requestJson(baseUrl, complaintPath, {
    method: 'PATCH',
    token: adminLogin.payload.token,
    body: { status: 'Resolved', resolutionApproved: true }
  });
  assert.equal(approveWithoutGeminiResult.status, 400);

  const legacyResolveWithoutProof = await requestJson(
    baseUrl,
    `/api/complaints/${encodeURIComponent(complaintId)}/status`,
    {
      method: 'PATCH',
      token: adminLogin.payload.token,
      body: { status: 'Resolved', resolutionApproved: true }
    }
  );
  assert.equal(legacyResolveWithoutProof.status, 400);

  const savedDatabase = JSON.parse(await readFile(dbPath, 'utf8'));
  const savedComplaint = savedDatabase.complaints.find((entry) => entry.id === complaintId);
  assert.ok(savedComplaint);
  assert.equal(savedComplaint.afterRepairImageUrl, repairPhoto);
  assert.equal(savedComplaint.aiVerification, null);
});
