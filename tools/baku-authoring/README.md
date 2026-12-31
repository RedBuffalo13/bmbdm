# Baku authoring workspace

Baku/Psychoscript source files for reactor asset authoring live here. Baku is an offline authoring tool, not a game runtime dependency. Use the portable installation at `F:/Baku/bin/ba.exe` with farm, worker, relay, mDNS and unreviewed extensions disabled.

Regenerate the current runtime assets with:

```sh
pnpm run assets:player-suit
pnpm run assets:reactor-props
pnpm run assets:reactor-creatures
```

Each command exports its GLB into `tmp/baku-authoring/` first, checks geometry QA, then copies the validated artifact into `assets/generated/runtime/`. Owned final outputs are:

- `assets/source/player-suit.blend`, `assets/generated/runtime/player-suit.glb`, `assets/previews/player-suit.png`;
- `assets/source/reactor-props.blend`, `assets/generated/runtime/reactor-props.glb`, `assets/previews/reactor-props.png`;
- `assets/source/reactor-creatures.blend`, `assets/generated/runtime/reactor-creatures.glb`, `assets/previews/reactor-creatures.png`.
