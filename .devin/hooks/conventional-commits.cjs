'use strict';

const { readHookInput, getCommand, block, tokenizeShell } = require('./hook-utils.cjs');

if (/^(?:1|true|yes)$/i.test(process.env.CC_SKIP || '')) process.exit(0);

const command = getCommand(readHookInput());
if (!command || !/\bgit\b[^\n]*\bcommit\b/.test(command)) process.exit(0);

const tokens = tokenizeShell(command);
let commitIndex = -1;
let seenGit = false;
for (let i = 0; i < tokens.length; i += 1) {
  if (tokens[i] === 'git') seenGit = true;
  if (tokens[i] === 'commit' && seenGit) {
    commitIndex = i;
    break;
  }
}
if (commitIndex < 0) process.exit(0);

let message = '';
for (let i = commitIndex + 1; i < tokens.length; i += 1) {
  const token = tokens[i];
  if (token === '-F' || token === '--file' || token.startsWith('--file=')) process.exit(0);
  if (token === '-m' || token === '--message') {
    message = tokens[i + 1] || '';
    break;
  }
  if (token.startsWith('--message=')) {
    message = token.slice('--message='.length);
    break;
  }
  if (token.startsWith('-m') && token.length > 2) {
    message = token.slice(2);
    break;
  }
}
if (!message) process.exit(0);

if (message.includes('<<') && message.includes('\n')) {
  const lines = message.split(/\r?\n/).map((line) => line.trimEnd());
  const firstContent = lines.slice(1).find((line) => line.trim() && line.trim() !== 'EOF');
  if (firstContent) message = firstContent;
}

const subject = message.split(/\r?\n/, 1)[0].trim();
if (/^(Merge|Revert|fixup!|squash!|amend!)\b/.test(subject)) process.exit(0);

const rawTypes = (process.env.CC_TYPES || 'feat,fix,docs,style,refactor,perf,test,build,ci,chore,revert')
  .split(',')
  .map((type) => type.trim())
  .filter(Boolean);
const typePattern = rawTypes.map((type) => type.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
const conventional = new RegExp(`^(?:${typePattern})(?:\\([^\\)]+\\))?!?:\\s+\\S`);

if (conventional.test(subject)) process.exit(0);

block('Commit message does not follow Conventional Commits.', [
  `  Got:      '${subject}'`,
  '  Expected: <type>[optional scope][!]: <description>',
  '  Example:  feat(parser): add ability to parse arrays',
  `  Allowed types: ${rawTypes.join(', ')}`,
  'Rewrite the commit message to match, then retry. (Set CC_SKIP=1 to disable this check.)',
]);
