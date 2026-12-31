import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { EnemyType } from "@bmbdm/game-core";

const CREATURE_ROOTS = ["CreatureSimple", "CreatureSlime", "CreatureBroodmass"] as const;
const REQUIRED_MATERIALS = [
  "CreatureFlesh",
  "CreatureWetMembrane",
  "CreatureDarkFlesh",
  "CreatureEyeWhite",
  "CreaturePupil",
  "CreatureBone",
  "CreatureMouth",
  "CreatureSlime",
  "CreatureSlimeDark",
  "CreatureSlimeCore",
  "CreatureEggSac",
  "CreatureEggGlow",
  "CreatureSucker",
  "CreatureVein",
] as const;

const CREATURE_SCALE: Record<EnemyType, number> = {
  shambler: 0.82,
  crawler: 0.68,
  broodmass: 1.05,
};

export interface ReactorCreatureFactory {
  createCreature(type: EnemyType): THREE.Group;
}

function requiredObject(root: THREE.Object3D, name: string): THREE.Object3D {
  const object = root.getObjectByName(name);
  if (!object) throw new Error(`reactor creature asset is missing ${name}`);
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

function instantiate(template: THREE.Object3D, scale: number): THREE.Group {
  const instance = template.clone(true);
  instance.scale.setScalar(scale);
  instance.position.set(0, 0, 0);
  instance.rotation.set(0, 0, 0);
  markSharedGeometry(instance);
  instance.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.castShadow = true;
      object.receiveShadow = false;
    }
  });
  const group = new THREE.Group();
  group.add(instance);
  return group;
}

function tuneCreatureMaterials(root: THREE.Object3D): void {
  const seen = new Set<THREE.Material>();
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      if (seen.has(material) || !(material instanceof THREE.MeshStandardMaterial)) continue;
      seen.add(material);
      if (material.name === "CreatureSlime") {
        material.emissive.setHex(0x19ff18);
        material.emissiveIntensity = 0.85;
        material.roughness = 0.12;
      } else if (material.name === "CreatureSlimeCore") {
        material.emissive.setHex(0x68ff24);
        material.emissiveIntensity = 1.8;
        material.roughness = 0.1;
      } else if (material.name === "CreatureSlimeDark") {
        material.emissive.setHex(0x0a5c10);
        material.emissiveIntensity = 0.42;
        material.roughness = 0.18;
      } else if (material.name === "CreaturePupil") {
        material.emissive.setHex(0xff1708);
        material.emissiveIntensity = 2.4;
      } else if (material.name === "CreatureEyeWhite") {
        material.emissive.setHex(0x5c4308);
        material.emissiveIntensity = 0.52;
      } else if (material.name === "CreatureEggGlow") {
        material.emissive.setHex(0x72ff16);
        material.emissiveIntensity = 1.6;
      } else if (material.name === "CreatureFlesh" || material.name === "CreatureWetMembrane" || material.name === "CreatureDarkFlesh") {
        material.emissive.setHex(0x160203);
        material.emissiveIntensity = 0.16;
        material.roughness = Math.min(material.roughness, 0.32);
      }
    }
  });
}

export async function loadReactorCreatureFactory(url = "/reactor-creatures.glb"): Promise<ReactorCreatureFactory> {
  const gltf = await new GLTFLoader().loadAsync(url);
  tuneCreatureMaterials(gltf.scene);
  const simple = requiredObject(gltf.scene, "CreatureSimple");
  const slime = requiredObject(gltf.scene, "CreatureSlime");
  const broodmass = requiredObject(gltf.scene, "CreatureBroodmass");
  for (const name of CREATURE_ROOTS) requiredObject(gltf.scene, name);
  for (const name of REQUIRED_MATERIALS) {
    if (!hasMaterial(gltf.scene, name)) throw new Error(`reactor creature asset is missing ${name} material`);
  }

  return {
    createCreature(type) {
      const template = type === "crawler" ? slime : type === "broodmass" ? broodmass : simple;
      return instantiate(template, CREATURE_SCALE[type]);
    },
  };
}
