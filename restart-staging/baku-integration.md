# Baku integration constraints

**Status:** draft v0.1 · 2026-12-21
**Scope:** safe use of `anomalyco/baku` as an offline asset-authoring utility for the restarted project

## Role boundary

Baku is an agent-controllable headless Blender daemon/CLI/MCP system. It is useful for procedural asset authoring, scene manipulation, preview rendering and export automation. It is **not** a text-to-3D model generator and does not replace art direction, mesh design, materials or gameplay readability work.

Baku must remain an offline authoring tool. The game must not depend on Baku, Blender, a daemon, MCP or a local service at runtime.

## Installation constraints in this workspace

- The working drive `F:` is exFAT. The Baku Windows installer uses junctions for its `current` version switch; junctions are NTFS reparse points and are not suitable for an exFAT install root.
- The safest installation shape is therefore a **portable release zip unpacked directly under `F:\Baku`**, running `bin\ba.exe` explicitly, without the installer writing a junction or changing the user PATH/registry.
- Baku runtime/session state should stay in the default private `%USERPROFILE%\.baku` location on the NTFS system drive unless a measured problem requires otherwise.
- Do not use `curl | sh` or `irm | iex` install execution. Download release artifacts as files, verify the signed `SHA256SUMS`, verify the artifact hash, inspect, then unpack.
- The exact audited install candidate is `v0.7.5` because it provides native Windows x64 release artifacts. Earlier `v0.6.1` requires a complex source build for Windows and its build docs recommend a short NTFS path.

## Security posture

The read-only source audit found no obvious malicious behavior, telemetry, auto-update, backdoor or credential harvesting. This is not a guarantee of absolute safety; it is a scoped static audit verdict for the inspected source snapshot.

Important residual constraints:

1. Do not enable farm/worker/remote pairing features. They are opt-in and unnecessary for local asset authoring.
2. Do not run `ba worker join`, `ba worker host`, or install any persistent farm service.
3. Do not enable relay or mDNS in `farm-policy.json`.
4. Prefer CLI or local stdio MCP. Do not expose Baku remote edit/session RPC to other machines.
5. Treat third-party Baku extensions as untrusted code. Start with defaults disabled unless a specific bundled extension is needed.
6. Do not let Baku scripts write outside the project asset-authoring tree.
7. Never put private keys, wallet material, API tokens or unrelated secrets inside Baku scene/script/asset directories.
8. Audit the exact release artifact hash before unpacking; do not rely on the repository README alone.

## Authoring workflow

1. Author Baku/Psychoscript inputs under `tools/baku-authoring/`.
2. Save source `.blend` scenes or export intermediate source assets under `assets/source/` when useful.
3. Export GLB/textures into `assets/generated/` only through repeatable scripts.
4. Validate generated assets through `tools/asset-pipeline` before the game consumes them.
5. Never hand-edit generated runtime outputs.

## First asset set for the molten reactor map

Prioritize modular, reusable pieces:

- floor plates and damaged floor variants;
- armored hull wall and structural rib modules;
- fixed pillar/reactor machinery blockers;
- destructible cargo container variants;
- organic blockage variants;
- plasma charge prop;
- maintenance exit hatch/airlock;
- reactor channel/molten strip modules;
- simple enemy proxy meshes only after gameplay readability is proven.

## Quality rule

Baku output is raw material, not final game art. Every generated asset still needs readability, budget validation, material consistency and in-game verification.
