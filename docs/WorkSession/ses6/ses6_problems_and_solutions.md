# Session 6 problems and solutions

**Date:** 2026-12-22
**Scope:** public deployment-only operational and deployment-serving problems

## P-01 — intermittent SSH/network path

**Context:** the provided server is reachable through a high-latency public network path.

**Symptom:** TCP port 22 sometimes accepted slowly, Paramiko timed out or the connection reset after authentication. The final 2.7 MB SFTP upload needed nine attempts even with resumable append logic; earlier uploads also required retries.

**Cause:** the path has variable latency and severe loss. Two 20-ping samples from this workspace showed about 25% and 20% ICMP loss, including bursts of consecutive timeouts. This is network behavior, not an authentication failure. Password authentication succeeded whenever a stable connection was established.

**Solution:** use bounded commands, explicit reconnect/retry loops, resumable upload logic and post-upload SHA-256 verification. Do not print credentials or embed them in remote commands beyond the authentication client. Operational evidence must distinguish network instability from service failure.

## P-02 — successful provisioning looked failed after output encoding

**Context:** the first systemd provisioning run completed remotely and printed service status containing the systemd Unicode bullet.

**Symptom:** the local Python wrapper raised `UnicodeEncodeError` while printing the captured output. Retries then refused to continue because `/opt/bmbdm` already existed.

**Cause:** the remote command had already exited with status 0; only local console encoding failed. The retry protection correctly prevented overwriting the newly created deployment.

**Solution:** verify the real remote state read-only before changing anything. Subsequent wrappers decode output as bytes and replace non-Windows-console characters before printing. The service was confirmed active/enabled and no duplicate provisioning was performed.

## P-03 — uncompressed runtime assets made first browser entry expensive

**Context:** runtime GLBs total 4,299,284 bytes before compression. Initial public browser loading in the preview environment stalled long enough to hurt usability.

**Symptom:** uncompressed GLB fetches sometimes took tens of seconds in the browser even though single curl downloads could be fast.

**Cause:** static serving originally sent full asset bytes without HTTP compression or cache validators; the public path is variable and high-latency. GLB and JS payloads compress strongly: measured local gzip ratios were about 0.245 for `player-suit.glb`, 0.369 for `reactor-creatures.glb`, 0.235 for `reactor-props.glb` and 0.256 for the production JS bundle.

**Solution:** generate `.gz` siblings in the deployment package and serve them when the client accepts gzip; add ETag/last-modified validators and 304 handling. Implementation lives in `scripts/package-deployment.mjs:35-74` and `apps/server/src/static-files.ts:40-121`. Final packaged compressed asset bytes are **1,385,340** across six compressible public files. Exact-payload local smoke verified identity and gzip byte equality, 304 revalidation, traversal rejection and WebSocket welcome.

## P-04 — public browser preview can lose the WebSocket connection

**Context:** after public deployment, the browser preview rendered DeathMatch but repeatedly displayed `CONNECTION LOST` within seconds or tens of seconds.

**Symptom:** first-person arena and HUD rendered with ping around 203 ms, then the client connection state changed to lost. Public health remained available and systemd uptime continued increasing, so the server process did not crash.

**Cause:** the network path is demonstrably lossy at IP level, independent of the game server: repeated ICMP samples lost about 20–25% of packets in bursts. The browser client also sends continuous realtime input, so it exposes more TCP segments to that loss than a passive probe. TCP retransmission can recover after long stalls, but severe bursts can reset or effectively break the realtime session. This is not evidence of a gameplay simulation failure.

**Solution:** mitigate traffic cost where possible, but do not hide the infrastructure finding. WebSocket compression was enabled in P-05. The remaining correct fixes are operational and architectural: use a better-region/quality host, then evaluate reconnect handling and realtime traffic cadence as explicit multiplayer-hardening work. Do not interpret deaths, input feel or balance on this host as clean gameplay evidence while drops are occurring.

## P-05 — realtime WebSocket messages were not compressed

**Context:** after static gzip was fixed, inspection of a raw WebSocket upgrade response showed no `Sec-WebSocket-Extensions` header.

**Symptom:** snapshot messages were about 2.8 KB uncompressed at 10 Hz per player. On the lossy 200 ms path, extra TCP segments increase head-of-line blocking exposure.

**Cause:** `ws` disables server-side permessage-deflate by default. The initial deployment accepted that default.

**Solution:** enable `perMessageDeflate` in the WebSocket server configuration at `apps/server/src/index.ts:54-59`. Exact-payload local smoke confirmed extension negotiation, and the public probe negotiated it as well. A 22-second public probe received 217 snapshots and 10 pongs without a server-side close, although one loss burst still created a 16.4-second arrival gap followed by buffered recovery. Compression reduces bandwidth/segment exposure; it cannot remove the underlying packet loss.
