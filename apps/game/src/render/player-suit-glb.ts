import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneSkinnedHierarchy } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { PlayerSuitFactory } from "./reactor-renderer.js";
import { createPlayerSuitRigNode, type PlayerSuitModel, type PlayerSuitRig } from "./player-suit-model.js";

const REQUIRED_NODES = [
  "HipsBone",
  "SpineBone",
  "ChestBone",
  "NeckBone",
  "HeadBone",
  "LeftUpperArmBone",
  "LeftForearmBone",
  "LeftHandBone",
  "RightUpperArmBone",
  "RightForearmBone",
  "RightHandBone",
  "LeftUpperLegBone",
  "LeftLowerLegBone",
  "LeftFootBone",
  "RightUpperLegBone",
  "RightLowerLegBone",
  "RightFootBone",
  "HelmetAssembly",
] as const;

function requiredObject(root: THREE.Object3D, name: string): THREE.Object3D {
  const object = root.getObjectByName(name);
  if (!object) throw new Error(`player suit asset is missing ${name}`);
  return object;
}

function cloneResources(root: THREE.Object3D): void {
  const clones = new Map<THREE.Material, THREE.Material>();
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    object.userData.sharedSuitGeometry = true;
    object.castShadow = true;
    object.receiveShadow = true;
    if (object instanceof THREE.SkinnedMesh) object.frustumCulled = false;
    const cloneMaterial = (material: THREE.Material): THREE.Material => {
      const existing = clones.get(material);
      if (existing) return existing;
      const clone = material.clone();
      clones.set(material, clone);
      return clone;
    };
    if (Array.isArray(object.material)) object.material = object.material.map(cloneMaterial);
    else object.material = cloneMaterial(object.material);
  });
}

function findMaterial(root: THREE.Object3D, name: string): THREE.MeshStandardMaterial | null {
  let found: THREE.MeshStandardMaterial | null = null;
  root.traverse((object) => {
    if (found || !(object instanceof THREE.Mesh)) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      if (material instanceof THREE.MeshStandardMaterial && material.name === name) {
        found = material;
        return;
      }
    }
  });
  return found;
}

function hasSkinnedMesh(root: THREE.Object3D): boolean {
  let found = false;
  root.traverse((object) => {
    if (object instanceof THREE.SkinnedMesh) found = true;
  });
  return found;
}

function sameSkeletonContract(candidate: THREE.Skeleton, shared: THREE.Skeleton): boolean {
  if (candidate.bones.length !== shared.bones.length || candidate.boneInverses.length !== shared.boneInverses.length) {
    return false;
  }
  for (let index = 0; index < candidate.bones.length; index += 1) {
    if (candidate.bones[index]?.name !== shared.bones[index]?.name) return false;
    const a = candidate.boneInverses[index]?.elements;
    const b = shared.boneInverses[index]?.elements;
    if (!a || !b) return false;
    for (let element = 0; element < 16; element += 1) {
      if (Math.abs((a[element] ?? 0) - (b[element] ?? 0)) > 0.00001) return false;
    }
  }
  return true;
}

function unifySkinnedSkeletons(root: THREE.Object3D): void {
  let shared: THREE.Skeleton | null = null;
  root.traverse((object) => {
    if (!(object instanceof THREE.SkinnedMesh)) return;
    if (!shared) {
      shared = object.skeleton;
      return;
    }
    if (sameSkeletonContract(object.skeleton, shared)) object.bind(shared, object.bindMatrix);
  });
}

function createRig(instance: THREE.Object3D): PlayerSuitRig {
  const node = (name: string) => createPlayerSuitRigNode(requiredObject(instance, name));
  return {
    hips: node("HipsBone"),
    spine: node("SpineBone"),
    chest: node("ChestBone"),
    neck: node("NeckBone"),
    head: node("HeadBone"),
    leftUpperArm: node("LeftUpperArmBone"),
    leftForearm: node("LeftForearmBone"),
    leftHand: node("LeftHandBone"),
    rightUpperArm: node("RightUpperArmBone"),
    rightForearm: node("RightForearmBone"),
    rightHand: node("RightHandBone"),
    leftUpperLeg: node("LeftUpperLegBone"),
    leftLowerLeg: node("LeftLowerLegBone"),
    leftFoot: node("LeftFootBone"),
    rightUpperLeg: node("RightUpperLegBone"),
    rightLowerLeg: node("RightLowerLegBone"),
    rightFoot: node("RightFootBone"),
  };
}

function instantiate(
  template: THREE.Object3D,
  accentColor: number,
  headVisible: boolean,
): PlayerSuitModel {
  const instance = cloneSkinnedHierarchy(template);
  cloneResources(instance);
  unifySkinnedSkeletons(instance);

  const helmet = requiredObject(instance, "HelmetAssembly");
  const headBone = requiredObject(instance, "HeadBone");
  instance.updateMatrixWorld(true);
  headBone.attach(helmet);
  helmet.visible = headVisible;

  const accentMaterial = findMaterial(instance, "SuitAccent");
  const visorMaterial = findMaterial(instance, "SuitVisor");
  if (!accentMaterial || !visorMaterial) {
    throw new Error("player suit asset is missing SuitAccent or SuitVisor materials");
  }
  accentMaterial.color.setHex(accentColor);
  accentMaterial.emissive.setHex(accentColor);
  accentMaterial.emissiveIntensity = 0.42;

  const group = new THREE.Group();
  group.add(instance);
  instance.updateMatrixWorld(true);
  return {
    group,
    helmet,
    rig: createRig(instance),
    accentMaterial,
    visorMaterial,
  };
}

function validateTemplate(template: THREE.Object3D): void {
  for (const name of REQUIRED_NODES) requiredObject(template, name);
  if (!hasSkinnedMesh(template)) throw new Error("player suit asset has no skinned mesh");
  if (!findMaterial(template, "SuitAccent") || !findMaterial(template, "SuitVisor")) {
    throw new Error("player suit asset material contract is incomplete");
  }
}

export async function loadPlayerSuitFactory(url = "/player-suit.glb"): Promise<PlayerSuitFactory> {
  const gltf = await new GLTFLoader().loadAsync(url);
  validateTemplate(gltf.scene);
  return (accentColor, options) => instantiate(gltf.scene, accentColor, options.headVisible);
}
