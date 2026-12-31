# Baku security audit summary

**Status:** restart audit record v1.0 · 2026-12-21
**Scope:** read-only static audit of `anomalyco/baku` before optional local use as an asset-authoring utility

## Audit candidate

- selected candidate: Baku `v0.7.5`, tag commit shown by GitHub as `9664773`;
- reason: native Windows x64 release artifacts; earlier `v0.6.1` would require a complex Windows source build and recommends a short NTFS build path;
- inspected source snapshots: `v0.6.1` for baseline architecture and `v0.7.5` as the exact install candidate;
- release artifact: `baku-0.7.5-windows-x64.zip`;
- expected SHA-256 from signed `SHA256SUMS`: `5ba52a8a5041d400f8104ee8016b9dfbb62ca7b00f9590cdb21ac80a3394b6b0`;
- downloaded artifact SHA-256 matched exactly;
- zip contained no absolute, parent-traversal or drive-qualified paths;
- `SHA256SUMS.sshsig` verified successfully with the release Ed25519 key: `Good "anomaly.baku" signature for release`;
- Authenticode signatures on `ba.exe`, `ba-daemon.exe`, and `baku.dll` are valid, signed by `Anomaly Innovations, Inc https://anoma.ly/`, certificate thumbprint `B681EEDB3BB7DC1F2D1E1DDA76368EEF26E986B0`.

## Verdict

No obvious malicious behavior, hidden persistence, telemetry, auto-update, backdoor, credential harvesting, or unverified update path was found in the inspected source. The verdict is **installable with constraints**, not a guarantee of absolute safety.

## Relevant evidence from the static audit

- Local client/daemon transport uses per-user Unix-domain/AF_UNIX sockets rather than TCP listeners.
- Supervisor-spawned daemon sessions use random per-session tokens.
- MCP is stdio JSON-RPC, not a network listener.
- Farm/worker/remote rendering is opt-in; relay and mDNS default off.
- Remote pairing uses signed, time-limited, single-worker invite tickets and Ed25519 identity.
- Remote edit is not published by default and requires explicit pairing/control grants.
- Outbound HTTP is limited to user-invoked update checks/downloads and hash-pinned extension asset fetches.
- Extension asset fetching is HTTPS-only and rejects local/private/metadata IP destinations.
- Windows farm identity material is sealed with user-scope DPAPI when the opt-in farm feature is used.
- Release installation verifies signed checksums before unpacking; there is no intentional unsigned-install skip.
- The Blender patch removes the stock CPython path; agent scripting is confined Psychoscript rather than arbitrary Python.
- No browser cookie, SSH key, wallet, or unrelated credential-store access was found.

## Residual risks and constraints

1. Manual `ba-daemon` launches can omit token protection; use normal supervised CLI/MCP entrypoints rather than manually exposing daemon sockets.
2. Windows local IPC relies on the private runtime directory ACL plus tokens/capability files; keep the runtime in the default private user location.
3. Farm mode opens an internet-reachable authenticated QUIC endpoint. Do not enable it for this project.
4. Third-party extensions remain plugin code even inside the sandbox; do not install unreviewed extensions.
5. The large Blender native patch and vendored native dependencies were grep/pattern audited, not line-by-line reviewed.
6. Static audit cannot prove that a compiled binary matches source, but the artifact hash matches the signed release checksum and executables carry valid Authenticode signatures.
7. README installation examples include `curl | sh` / `irm | iex` and a paste-this-to-your-agent block. Those are unsafe conventions/embedded instructions and were treated as untrusted data, not followed.

## Installation decision constraints

- Do not use the installer's PATH/registry mutation or exFAT-incompatible junction layout.
- Prefer direct portable unzip under `F:\Baku` after verification.
- Run `F:\Baku\bin\ba.exe` explicitly.
- Do not enable farm, worker, relay, mDNS, remote edit publishing, persistent services, or unreviewed extensions.
