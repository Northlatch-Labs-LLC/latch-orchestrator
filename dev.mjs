#!/usr/bin/env node
// Dev runner — orchestrator control plane + PWA side by side, one terminal.
//   node dev.mjs        (or: npm run dev)
// Plain ESM: no TypeScript syntax in .mjs (Node's parser rejects inline
// `type` imports here — Bun tolerates them, which is how it slipped in).
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));

const specs = [
  ['orchestrator', 'npx', ['tsx', 'watch', 'server/index.ts']],
  ['web', 'npx', ['vite', '--port=3000', '--host=0.0.0.0']],
];

const children = [];
let shuttingDown = false;

for (const [name, cmd, args] of specs) {
  const child = spawn(cmd, args, { cwd: root, stdio: 'inherit', env: process.env });
  children.push(child);
  child.on('exit', code => {
    console.log(`[${name}] exited (${code})`);
    if (!shuttingDown) {
      shuttingDown = true;
      for (const other of children) if (other !== child && other.exitCode === null) other.kill('SIGTERM');
      process.exit(code ?? 0);
    }
  });
}

process.on('SIGINT', () => {
  shuttingDown = true;
  for (const child of children) if (child.exitCode === null) child.kill('SIGTERM');
  process.exit(0);
});
