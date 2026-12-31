# Session 4 asset contracts and budgets

## Player suit

Runtime contract preserved:

- pivot nodes: `HeadAssembly`, `LeftArmPivot`, `RightArmPivot`, `LeftLegPivot`, `RightLegPivot`;
- materials: `SuitAccent`, `SuitVisor`;
- per-instance geometry/material cloning remains safe for color overrides and disposal;
- classic rounded Bomberman silhouette remains readable over the denser hard-surface detail.

Budget:

- target: at most 30,000 triangles and 3 MiB as runtime GLB;
- current generation: 22,132 triangles and 1,717,924 bytes (about 1.64 MiB);
- mesh islands are consolidated by pivot parent and material to reduce draw-call count.

Visual direction:

- off-white armored pressure suit with classic rounded helmet/backpack proportions;
- dark flexible joint seals, metal fittings, boots, hoses, control lights and respirator detail;
- subtle procedural grime/scratch albedo variation authored into packed GLB textures;
- accent strips remain the player-color identity channel.

## Creature pack

Runtime contract:

- root nodes: `CreatureSimple`, `CreatureSlime`, `CreatureBroodmass`;
- `CreatureSimple` is the visual replacement for the existing `shambler` gameplay type;
- `CreatureSlime` is the visual replacement for the existing `crawler` gameplay type;
- `CreatureBroodmass` is generated and validated as an asset-only hard-type contract but is not live-spawned in this session;
- required material families cover flesh, wet membrane, eyes, slime, egg sacs, suckers and veins;
- instances share template geometry and are skipped by runtime disposal through the established shared-geometry flag.

Budget:

- target: at most 35,000 triangles and 3 MiB as runtime GLB;
- current generation: 28,048 triangles and 1,334,884 bytes (about 1.27 MiB);
- mesh islands are consolidated per creature and material.

Visual direction:

- simple: asymmetrical red-brown organic mass, many uneven eyes, mouth, irregular teeth, bone growths, curved tentacles with suckers;
- slime: low flowing neon-green mass with embedded eyes, internal glow, bubbles, drips, pseudopods and trailing ground strands;
- broodmass: oversized dark brood organism with birth slit, egg sacs, eyes, veins, bone spikes and heavy tentacles.

Gameplay boundary:

- collision radius, movement speed, contact death, blast death, respawn timing and bomb rules are unchanged;
- slime-trail damage and egg-bomb drops are visual design hooks only until a separate gameplay decision;
- creature motion in the renderer is limited to subtle visual pulsing/wobble and does not alter simulation state.
