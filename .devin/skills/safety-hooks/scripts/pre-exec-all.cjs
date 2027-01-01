'use strict';

// Single-process runner for all PreToolUse(exec) guards. One node spawn per
// tool call instead of one per hook — process startup dominates hook cost on
// Windows, so the merged topology is what keeps hooks inside their timeout.
// First block wins, same as sequential separate registrations.

const { readHookInput, getCommand } = require('./hook-utils.cjs');

const command = getCommand(readHookInput());
if (!command) process.exit(0);

process.env.BMBDM_HOOK_NESTED = '1';

require('./credential-leak-guard.cjs').check(command);
require('./rm-safety-net.cjs').check(command);
require('./force-push-guard.cjs').check(command);
require('./conventional-commits.cjs').check(command);

process.exit(0);
