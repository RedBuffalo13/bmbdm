'use strict';

const { readHookInput, getCommand, block, tokenizeShell } = require('./hook-utils.cjs');

const SAFE_DIRS = new Set([
  'node_modules',
  'dist',
  'build',
  '__pycache__',
  '.cache',
  '.pytest_cache',
  'coverage',
  '.nyc_output',
  '.next',
  '.nuxt',
  'tmp',
  'temp',
]);

function normalizeTarget(target) {
  let value = target.replace(/\\/g, '/');
  while (value.startsWith('./')) value = value.slice(2);
  if (value.length > 1) value = value.replace(/\/+$/, '');
  return value;
}

function isSafeTarget(target) {
  const normalized = normalizeTarget(target);
  if (normalized.startsWith('/tmp/')) return true;
  const first = normalized.split('/')[0];
  return SAFE_DIRS.has(first);
}

function isCriticalTarget(target) {
  const normalized = normalizeTarget(target);
  if (!normalized || normalized === '/' || /^[A-Za-z]:$/.test(normalized)) return true;
  if (normalized === '~' || normalized.startsWith('~/')) return true;
  if (normalized === '..' || normalized.split('/').includes('..')) return true;
  if (/^(?:\/home|\/etc|\/usr|\/var|\/opt|\/root)(?:\/|$)/.test(normalized)) return true;
  if (normalized === '.git' || normalized.startsWith('.git/')) return true;
  if (normalized === '.env' || normalized.startsWith('.env.')) return true;
  return false;
}

function checkRmSegment(segment) {
  const tokens = tokenizeShell(segment);
  if (!tokens.length) return;
  let index = 0;
  if (tokens[index] === 'sudo') index += 1;
  if (tokens[index] !== 'rm') return;

  const flags = [];
  const targets = [];
  let endOfOptions = false;
  for (const token of tokens.slice(index + 1)) {
    if (!endOfOptions && token === '--') {
      endOfOptions = true;
      continue;
    }
    if (!endOfOptions && token.startsWith('-')) {
      flags.push(token);
      continue;
    }
    targets.push(token);
  }

  if (!targets.length) return;
  const recursive = flags.some((flag) => /[rR]/.test(flag));

  for (const target of targets) {
    if (isCriticalTarget(target)) {
      block(`rm targeting critical path: ${target}`);
    }
    if (recursive && !isSafeTarget(target)) {
      block(`rm -rf on non-safe target: ${target}`, [
        'Use an explicit user-approved cleanup operation for non-standard targets.',
      ]);
    }
  }
}

function check(command) {
  if (!command) return;

  for (const segment of command.split(/&&|\|\||[;|\n]/)) {
    checkRmSegment(segment.trim());
  }

  const findDelete = command.match(/\bfind\s+([^\s]+)[^\n]*\s-delete\b/);
  if (findDelete) {
    const target = normalizeTarget(findDelete[1]);
    if (!isSafeTarget(target)) {
      block(`find -delete outside safe directory: ${findDelete[1]}`);
    }
  }

  if (/^\s*(?:sudo\s+)?shred\s/m.test(command)) {
    block('shred command (secure file deletion)');
  }
}

module.exports = { check };

if (require.main === module || (require.main === undefined && !process.env.BMBDM_HOOK_NESTED)) {
  const command = getCommand(readHookInput());
  if (!command) process.exit(0);
  check(command);
  process.exit(0);
}
