'use strict';

const fs = require('fs');
const { readHookInput } = require('./hook-utils.cjs');

const input = readHookInput();
const file = input && input.tool_input && typeof input.tool_input.file_path === 'string'
  ? input.tool_input.file_path
  : '';

if (!file || !fs.existsSync(file)) process.exit(0);

const maxSize = Number.parseInt(process.env.CC_MAX_FILE_SIZE || '102400', 10);
const size = fs.statSync(file).size;

if (Number.isFinite(maxSize) && size > maxSize) {
  const message = `WARNING: Large file written: ${file} (${Math.floor(size / 1024)}KB > ${Math.floor(maxSize / 1024)}KB limit). Consider splitting it or keeping it out of the repository.`;
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PostToolUse',
      additionalContext: message,
    },
  }));
}

process.exit(0);
