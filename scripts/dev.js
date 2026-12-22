import { spawn } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const children = new Set();
let shuttingDown = false;
let exitCode = 0;

const stopChildren = (code) => {
  if (shuttingDown) return;
  shuttingDown = true;
  exitCode = code;
  for (const child of children) child.kill('SIGTERM');
  if (children.size === 0) process.exitCode = exitCode;
};

const startChild = (script, args = []) => {
  const child = spawn(process.execPath, [script, ...args], {
    cwd: ROOT,
    env: process.env,
    stdio: 'inherit'
  });
  children.add(child);
  child.once('error', (error) => {
    console.error(`Unable to start ${script}:`, error);
    children.delete(child);
    stopChildren(1);
  });
  child.once('exit', (code) => {
    children.delete(child);
    if (!shuttingDown) stopChildren(code ?? 1);
    else if (children.size === 0) process.exitCode = exitCode;
  });
  return child;
};

const waitForApi = async (apiProcess) => {
  const port = Number(process.env.API_PORT) || 3001;
  const deadline = Date.now() + 15000;

  while (Date.now() < deadline) {
    if (shuttingDown || apiProcess.exitCode !== null) {
      throw new Error('The API server exited before it became ready.');
    }

    let response;
    try {
      response = await fetch(`http://127.0.0.1:${port}/api/health`);
    } catch {
      await new Promise((resolveDelay) => setTimeout(resolveDelay, 250));
      continue;
    }

    if (!response.ok) {
      throw new Error(`The API health check returned HTTP ${response.status}.`);
    }
    return;
  }

  throw new Error(`The API server did not become ready on port ${port} within 15 seconds.`);
};

process.on('SIGINT', () => stopChildren(0));
process.on('SIGTERM', () => stopChildren(0));

try {
  const apiProcess = startChild('server.js');
  await waitForApi(apiProcess);
  if (!shuttingDown) startChild('node_modules/vite/bin/vite.js');
} catch (error) {
  console.error(error.message);
  stopChildren(1);
}
