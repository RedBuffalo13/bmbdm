import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const CARGO_ROOTS = ["CargoCrateA", "CargoCrateB"] as const;
const ORGANIC_ROOTS = ["OrganicBlockA", "OrganicBlockB"] as const;
const POWERUP_ROOTS = {
  "bomb-capacity": "PowerupBomb",
  "blast-range": "PowerupFlame",
  speed: "PowerupSpeed",
  "bomb-kick": "PowerupKick",
} as const;
const REQUIRED_MATERIALS = [
  "CargoPaint",
  "CargoFrame",
  "CargoHazard",
  "OrganicFlesh",
  "OrganicGlow",
  "ChargeBody",
  "ChargeGlow",
] as const;

export type PowerupPropType = keyof typeof POWERUP_ROOTS;

export interface ReactorPropBlockPart {
  geometry: THREE.BufferGeometry;
  materialName: string;
  localMatrix: THREE.Matrix4;
}

export interface ReactorPropFactory {
  createCargoBlock(variant: number): THREE.Group;
  createOrganicBlock(variant: number): THREE.Group;
  createPlasmaCharge(): THREE.Group;
  createPowerupProp(type: PowerupPropType): THREE.Group;
  createExitHatch(): THREE.Group;
  wallModuleGeometries(): THREE.BufferGeometry[];
  blockParts(kind: "cargo" | "organic", variant: number): ReactorPropBlockPart[];
}

export type ReactorPropMaterialOverrides = Record<string, THREE.Material>;

function requiredObject(root: THREE.Object3D, name: string): THREE.Object3D {
  const object = root.getObjectByName(name);
  if (!object) throw new Error(`reactor prop asset is missing ${name}`);
  return object;
}

function hasMaterial(root: THREE.Object3D, name: string): boolean {
  let found = false;
  root.traverse((object) => {
    if (found || !(object instanceof THREE.Mesh)) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    found = materials.some((material) => material.name === name);
  });
  return found;
}

function markSharedGeometry(root: THREE.Object3D): void {
  root.traverse((object) => {
    if (object instanceof THREE.Mesh) object.userData.sharedPropGeometry = true;
  });
}

function templateAt(templates: readonly THREE.Object3D[], index: number): THREE.Object3D {
  const template = templates[index];
  if (!template) throw new Error("reactor prop template index is invalid");
  return template;
}

function instantiate(template: THREE.Object3D): THREE.Group {
  const instance = template.clone(true);
  instance.position.set(0, 0, 0);
  markSharedGeometry(instance);
  const group = new THREE.Group();
  group.add(instance);
  return group;
}

export function applyReactorPropMaterials(
  root: THREE.Object3D,
  overrides: ReactorPropMaterialOverrides,
): void {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const replace = (material: THREE.Material): THREE.Material => overrides[material.name] ?? material;
    if (Array.isArray(object.material)) object.material = object.material.map(replace);
    else object.material = replace(object.material);
  });
}

function extractBakedGeometry(template: THREE.Object3D): THREE.BufferGeometry {
  const detached = template.clone(true);
  detached.position.set(0, 0, 0);
  detached.rotation.set(0, 0, 0);
  detached.scale.set(1, 1, 1);
  detached.updateMatrixWorld(true);
  const geometries: THREE.BufferGeometry[] = [];
  detached.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const geometry = object.geometry.clone().applyMatrix4(object.matrixWorld);
    geometries.push(geometry);
  });
  if (geometries.length === 0) throw new Error(`reactor prop template ${template.name} has no mesh geometry`);
  if (geometries.length === 1) return geometries[0] as THREE.BufferGeometry;
  const merged = mergeGeometries(geometries);
  for (const geometry of geometries) {
    if (geometry !== merged) geometry.dispose();
  }
  return merged;
}

// Extract per-part geometry/material/baked-transform triples from a block
// template for instanced rendering. Geometry is shared with the template —
// instanced buckets must never dispose it.
function extractBlockParts(template: THREE.Object3D): ReactorPropBlockPart[] {
  const detached = template.clone(true);
  detached.position.set(0, 0, 0);
  detached.rotation.set(0, 0, 0);
  detached.scale.set(1, 1, 1);
  detached.updateMatrixWorld(true);
  const parts: ReactorPropBlockPart[] = [];
  detached.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    parts.push({
      geometry: object.geometry as THREE.BufferGeometry,
      materialName: materials[0]?.name ?? "",
      localMatrix: object.matrixWorld.clone(),
    });
  });
  if (parts.length === 0) throw new Error(`reactor prop template ${template.name} has no mesh parts`);
  return parts;
}

export async function loadReactorPropFactory(url = "/reactor-props.glb"): Promise<ReactorPropFactory> {
  const gltf = await new GLTFLoader().loadAsync(url);
  const cargoTemplates = CARGO_ROOTS.map((name) => requiredObject(gltf.scene, name));
  const organicTemplates = ORGANIC_ROOTS.map((name) => requiredObject(gltf.scene, name));
  const plasmaCharge = requiredObject(gltf.scene, "PlasmaCharge");
  const powerupTemplates = new Map<PowerupPropType, THREE.Object3D>(
    (Object.keys(POWERUP_ROOTS) as PowerupPropType[]).map((type) => [
      type,
      requiredObject(gltf.scene, POWERUP_ROOTS[type]),
    ]),
  );
  const exitHatch = requiredObject(gltf.scene, "ExitHatch");
  const wallModuleTemplates = [
    requiredObject(gltf.scene, "WallModuleA"),
    requiredObject(gltf.scene, "WallModuleB"),
  ];
  for (const name of REQUIRED_MATERIALS) {
    if (!hasMaterial(gltf.scene, name)) throw new Error(`reactor prop asset is missing ${name} material`);
  }

  return {
    createCargoBlock(variant) {
      return instantiate(templateAt(cargoTemplates, Math.abs(variant) % cargoTemplates.length));
    },
    createOrganicBlock(variant) {
      return instantiate(templateAt(organicTemplates, Math.abs(variant) % organicTemplates.length));
    },
    createPlasmaCharge() {
      return instantiate(plasmaCharge);
    },
    createPowerupProp(type) {
      const template = powerupTemplates.get(type);
      if (!template) throw new Error(`reactor prop asset is missing powerup template for ${type}`);
      return instantiate(template);
    },
    createExitHatch() {
      return instantiate(exitHatch);
    },
    wallModuleGeometries() {
      return wallModuleTemplates.map((template) => extractBakedGeometry(template));
    },
    blockParts(kind, variant) {
      const templates = kind === "cargo" ? cargoTemplates : organicTemplates;
      const index = Math.abs(variant) % templates.length;
      return extractBlockParts(templateAt(templates, index));
    },
  };
}
