'use strict';

const { readHookInput, getCommand, block } = require('./hook-utils.cjs');

const command = getCommand(readHookInput());
if (!command) process.exit(0);

if (/\bnpm\s+(?:install|i)\b[^\n]*--force\b/.test(command)) {
  block('npm install --force bypasses peer dependency checks.', [
    'Fix the dependency conflict instead of forcing.',
  ]);
}

if (/\bgit\s+push\b[^\n]*--force(?:\s|$)/.test(command) && !/--force-with-lease\b/.test(command)) {
  block('git push --force can destroy remote history.', [
    'Use --force-with-lease for a safer force-push, and only when the user explicitly asked.',
  ]);
}

if (/\bdocker\s+(?:system\s+)?prune\b[^\n]*(?:-f|--force)\b/.test(command)) {
  block('docker prune --force removes unused data without confirmation.');
}

process.exit(0);
