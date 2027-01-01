'use strict';

const fs = require('fs');

function readHookInput() {
  try {
    const raw = fs.readFileSync(0, 'utf8');
    return raw.trim() ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function getCommand(input) {
  return input && input.tool_input && typeof input.tool_input.command === 'string'
    ? input.tool_input.command
    : '';
}

function block(title, details = []) {
  console.error(`BLOCKED: ${title}`);
  for (const line of details) console.error(line);
  process.exit(2);
}

function tokenizeShell(input) {
  const tokens = [];
  let current = '';
  let quote = null;
  let escaped = false;
  let started = false;

  for (const ch of input) {
    if (escaped) {
      current += ch;
      escaped = false;
      started = true;
      continue;
    }
    if (ch === '\\' && quote !== "'") {
      escaped = true;
      started = true;
      continue;
    }
    if (quote) {
      if (ch === quote) quote = null;
      else current += ch;
      started = true;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      started = true;
      continue;
    }
    if (/\s/.test(ch)) {
      if (started) {
        tokens.push(current);
        current = '';
        started = false;
      }
      continue;
    }
    current += ch;
    started = true;
  }

  if (escaped) current += '\\';
  if (started) tokens.push(current);
  return tokens;
}

module.exports = {
  readHookInput,
  getCommand,
  block,
  tokenizeShell,
};
