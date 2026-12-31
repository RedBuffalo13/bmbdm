'use strict';

const { readHookInput, getCommand, block } = require('./hook-utils.cjs');

const command = getCommand(readHookInput());
if (!command) process.exit(0);

const checks = [
  {
    re: /\b(?:env|printenv|set)\b\s*\|[^\n]*\bgrep\b[^\n]*\b(?:token|secret|key|password|credential|auth|oauth|cookie|session|api[-_.]?key)\b/i,
    message: 'Credential hunting via environment variable scanning',
  },
  {
    re: /\bfind\b[^\n]*(?:-name|-iname)\s+['"]?[^\s'"]*(?:token|secret|credential|password|\.key|\.pem|\.p12|\.pfx|\.keystore|\.jks|\.env)/i,
    message: 'Credential hunting via file system search',
  },
  {
    re: /\bcat\s+(?:~|\/home\/[^\s]+|\/root)\/\.ssh\/(?:id_|authorized_keys|known_hosts|config)/i,
    message: 'Direct SSH credential access',
  },
  {
    re: /\bcat\s+\/etc\/(?:shadow|gshadow|passwd)\b/i,
    message: 'System credential file access',
  },
  {
    re: /\bcat\s+(?:~|\/home\/[^\s]+|\/root)\/\.(?:aws|gcloud|azure|kube)\/(?:credentials|config|token)\b/i,
    message: 'Cloud provider credential access',
  },
  {
    re: /\bfind\b[^\n]*\.(?:chrome|firefox|mozilla|safari)[^\n]*\b(?:login|password|cookie|token)\b/i,
    message: 'Browser credential hunting',
  },
  {
    re: /\bcurl\b[^\n]*(?:-d|--data(?:-binary|-raw)?)\s+@?[^\s]*(?:\.env|\.pem|\.key|credentials|\.ssh\/id_)/i,
    message: 'Credential file exfiltration via curl upload',
  },
  {
    re: /\bwget\b[^\n]*--post-file[= ][^\s]*(?:\.env|\.pem|\.key|credentials|\.ssh\/id_)/i,
    message: 'Credential file exfiltration via wget upload',
  },
  {
    re: /\bcat\s+[^\s|]*(?:\.env|\.pem|\.key|credentials|\.ssh\/id_)[^\s|]*\s*\|[^\n]*\b(?:curl|wget)\b/i,
    message: 'Credential file piped to HTTP client',
  },
];

for (const check of checks) {
  if (check.re.test(command)) block(check.message);
}

process.exit(0);
