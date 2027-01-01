'use strict';

const { readHookInput, getCommand, block, tokenizeShell } = require('./hook-utils.cjs');

function check(command) {
  if (/^(?:1|true|yes)$/i.test(process.env.CC_SKIP || '')) return;
  if (!command || !/\bgit\b[^\n]*\bcommit\b/.test(command)) return;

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
  if (commitIndex < 0) return;

  let message = '';
  for (let i = commitIndex + 1; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (token === '-F' || token === '--file' || token.startsWith('--file=')) return;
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
  if (!message) return;

  if (message.includes('<<') && message.includes('\n')) {
    const lines = message.split(/\r?\n/).map((line) => line.trimEnd());
    const firstContent = lines.slice(1).find((line) => line.trim() && line.trim() !== 'EOF');
    if (firstContent) message = firstContent;
  }

  const subject = message.split(/\r?\n/, 1)[0].trim();
  if (/^(Merge|Revert|fixup!|squash!|amend!)\b/.test(subject)) return;

  const rawTypes = (process.env.CC_TYPES || 'feat,fix,docs,style,refactor,perf,test,build,ci,chore,revert')
    .split(',')
    .map((type) => type.trim())
    .filter(Boolean);
  const typePattern = rawTypes.map((type) => type.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const conventional = new RegExp(`^(?:${typePattern})(?:\\([^\\)]+\\))?!?:\\s+\\S`);

  if (conventional.test(subject)) return;

  block('Commit message does not follow Conventional Commits.', [
    `  Got:      '${subject}'`,
    '  Expected: <type>[optional scope][!]: <description>',
    '  Example:  feat(parser): add ability to parse arrays',
    `  Allowed types: ${rawTypes.join(', ')}`,
    'Rewrite the commit message to match, then retry. (Set CC_SKIP=1 to disable this check.)',
  ]);
}

module.exports = { check };

if (require.main === module || (require.main === undefined && !process.env.BMBDM_HOOK_NESTED)) {
  const command = getCommand(readHookInput());
  if (!command) process.exit(0);
  check(command);
  process.exit(0);
}
