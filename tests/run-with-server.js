#!/usr/bin/env node
/**
 * Run full test suite with server - spawns server, runs tests, exits
 */
const { spawn } = require('child_process');
const path = require('path');

const serverPath = path.join(__dirname, '..', 'server', 'server.js');
const testPath = path.join(__dirname, 'armour-test.js');

const server = spawn('node', [serverPath], {
  stdio: ['ignore', 'pipe', 'pipe'],
  cwd: path.join(__dirname, '..')
});

let serverReady = false;
server.stdout.on('data', (d) => {
  if (d.toString().includes('VoiceLock') || d.toString().includes('3000')) serverReady = true;
});
server.stderr.on('data', (d) => process.stderr.write(d));

function killServer() {
  server.kill('SIGTERM');
  setTimeout(() => server.kill('SIGKILL'), 2000);
}

setTimeout(() => {
  const test = spawn('node', [testPath], {
    stdio: 'inherit',
    cwd: path.join(__dirname, '..'),
    env: { ...process.env }
  });
  test.on('close', (code) => {
    killServer();
    process.exit(code);
  });
}, 2000);

setTimeout(() => killServer(), 30000);
