import * as THREE from "three";

export interface PlayerSuitRigNode {
  object: THREE.Object3D;
  restPosition: THREE.Vector3;
  restQuaternion: THREE.Quaternion;
}

export interface PlayerSuitRig {
  hips: PlayerSuitRigNode;
  spine: PlayerSuitRigNode;
  chest: PlayerSuitRigNode;
  neck: PlayerSuitRigNode;
  head: PlayerSuitRigNode;
  leftUpperArm: PlayerSuitRigNode;
  leftForearm: PlayerSuitRigNode;
  leftHand: PlayerSuitRigNode;
  rightUpperArm: PlayerSuitRigNode;
  rightForearm: PlayerSuitRigNode;
  rightHand: PlayerSuitRigNode;
  leftUpperLeg: PlayerSuitRigNode;
  leftLowerLeg: PlayerSuitRigNode;
  leftFoot: PlayerSuitRigNode;
  rightUpperLeg: PlayerSuitRigNode;
  rightLowerLeg: PlayerSuitRigNode;
  rightFoot: PlayerSuitRigNode;
}

export interface PlayerSuitModel {
  group: THREE.Group;
  helmet: THREE.Object3D;
  rig: PlayerSuitRig;
  accentMaterial: THREE.MeshStandardMaterial;
  visorMaterial: THREE.MeshStandardMaterial;
}

export interface PlayerSuitOptions {
  headVisible: boolean;
}

export interface PlayerSuitAnimationState {
  movementAmount: number;
  phase: number;
  forwardAmount: number;
  lateralAmount: number;
  spawnProtected: boolean;
}

export function createPlayerSuitRigNode(object: THREE.Object3D): PlayerSuitRigNode {
  return {
    object,
    restPosition: object.position.clone(),
    restQuaternion: object.quaternion.clone(),
  };
}

function addMesh(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  position: readonly [number, number, number],
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(position[0], position[1], position[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function joint(parent: THREE.Object3D, position: readonly [number, number, number]): THREE.Group {
  const group = new THREE.Group();
  group.position.set(position[0], position[1], position[2]);
  parent.add(group);
  return group;
}

function makeRig(parts: Record<keyof PlayerSuitRig, THREE.Object3D>): PlayerSuitRig {
  return {
    hips: createPlayerSuitRigNode(parts.hips),
    spine: createPlayerSuitRigNode(parts.spine),
    chest: createPlayerSuitRigNode(parts.chest),
    neck: createPlayerSuitRigNode(parts.neck),
    head: createPlayerSuitRigNode(parts.head),
    leftUpperArm: createPlayerSuitRigNode(parts.leftUpperArm),
    leftForearm: createPlayerSuitRigNode(parts.leftForearm),
    leftHand: createPlayerSuitRigNode(parts.leftHand),
    rightUpperArm: createPlayerSuitRigNode(parts.rightUpperArm),
    rightForearm: createPlayerSuitRigNode(parts.rightForearm),
    rightHand: createPlayerSuitRigNode(parts.rightHand),
    leftUpperLeg: createPlayerSuitRigNode(parts.leftUpperLeg),
    leftLowerLeg: createPlayerSuitRigNode(parts.leftLowerLeg),
    leftFoot: createPlayerSuitRigNode(parts.leftFoot),
    rightUpperLeg: createPlayerSuitRigNode(parts.rightUpperLeg),
    rightLowerLeg: createPlayerSuitRigNode(parts.rightLowerLeg),
    rightFoot: createPlayerSuitRigNode(parts.rightFoot),
  };
}

export function createPlayerSuitModel(
  accentColor: number,
  options: PlayerSuitOptions,
): PlayerSuitModel {
  const suitMaterial = new THREE.MeshStandardMaterial({
    color: 0xe4e0d4,
    roughness: 0.52,
    metalness: 0.28,
  });
  const jointMaterial = new THREE.MeshStandardMaterial({
    color: 0x242b2c,
    roughness: 0.82,
    metalness: 0.18,
  });
  const armorShadowMaterial = new THREE.MeshStandardMaterial({
    color: 0x565d5b,
    roughness: 0.6,
    metalness: 0.42,
  });
  const accentMaterial = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.42,
    roughness: 0.38,
    metalness: 0.35,
  });
  const visorMaterial = new THREE.MeshStandardMaterial({
    color: 0x03070c,
    emissive: 0x061821,
    emissiveIntensity: 0.18,
    roughness: 0.08,
    metalness: 0.92,
  });
  const bootMaterial = new THREE.MeshStandardMaterial({
    color: 0x171d1f,
    roughness: 0.72,
    metalness: 0.52,
  });

  const group = new THREE.Group();
  const hipsObject = joint(group, [0, 0.88, 0]);
  const spineObject = joint(hipsObject, [0, 0.13, 0]);
  const chestObject = joint(spineObject, [0, 0.16, 0]);
  const neckObject = joint(chestObject, [0, 0.22, 0]);
  const headObject = joint(neckObject, [0, 0.11, 0]);

  const pelvis = addMesh(hipsObject, new THREE.SphereGeometry(0.2, 16, 10), jointMaterial, [0, -0.02, 0]);
  pelvis.scale.set(1.05, 0.72, 0.78);
  addMesh(hipsObject, new THREE.BoxGeometry(0.38, 0.1, 0.22), suitMaterial, [0, -0.01, -0.005]);
  addMesh(spineObject, new THREE.CapsuleGeometry(0.2, 0.2, 5, 14), jointMaterial, [0, 0.02, 0]);
  const torso = addMesh(chestObject, new THREE.CapsuleGeometry(0.235, 0.26, 6, 16), suitMaterial, [0, 0.03, 0]);
  torso.scale.set(1.02, 1, 0.72);
  const chestPlate = addMesh(chestObject, new THREE.BoxGeometry(0.4, 0.25, 0.07), suitMaterial, [0, 0.06, -0.15]);
  chestPlate.rotation.x = -0.05;
  addMesh(chestObject, new THREE.BoxGeometry(0.04, 0.33, 0.022), accentMaterial, [0, 0.02, -0.19]);
  addMesh(chestObject, new THREE.BoxGeometry(0.17, 0.028, 0.024), accentMaterial, [0, 0.2, -0.185]);
  const backpack = addMesh(chestObject, new THREE.BoxGeometry(0.31, 0.42, 0.15), armorShadowMaterial, [0, 0.02, 0.19]);
  backpack.rotation.x = 0.04;
  addMesh(chestObject, new THREE.BoxGeometry(0.045, 0.045, 0.022), accentMaterial, [-0.08, 0.14, 0.275]);
  addMesh(chestObject, new THREE.BoxGeometry(0.045, 0.045, 0.022), accentMaterial, [0.08, 0.14, 0.275]);
  addMesh(neckObject, new THREE.CylinderGeometry(0.078, 0.09, 0.12, 14), jointMaterial, [0, 0.02, 0]);

  const helmet = new THREE.Group();
  helmet.position.set(0, 0.15, 0);
  const shell = addMesh(helmet, new THREE.SphereGeometry(0.22, 20, 14), suitMaterial, [0, 0, 0]);
  shell.scale.set(1, 1.04, 0.92);
  const visor = addMesh(helmet, new THREE.SphereGeometry(0.15, 20, 12), visorMaterial, [0, 0.005, -0.17]);
  visor.scale.set(1.05, 0.62, 0.32);
  const helmetStripe = addMesh(helmet, new THREE.BoxGeometry(0.055, 0.028, 0.29), accentMaterial, [0, 0.19, 0.005]);
  helmetStripe.rotation.x = 0.08;
  addMesh(helmet, new THREE.SphereGeometry(0.032, 10, 7), accentMaterial, [-0.17, 0.01, -0.02]);
  addMesh(helmet, new THREE.SphereGeometry(0.032, 10, 7), accentMaterial, [0.17, 0.01, -0.02]);
  helmet.visible = options.headVisible;
  headObject.add(helmet);

  const leftArm = createFallbackArm(chestObject, -1, suitMaterial, jointMaterial, armorShadowMaterial, accentMaterial);
  const rightArm = createFallbackArm(chestObject, 1, suitMaterial, jointMaterial, armorShadowMaterial, accentMaterial);
  const leftLeg = createFallbackLeg(hipsObject, -1, suitMaterial, jointMaterial, armorShadowMaterial, accentMaterial, bootMaterial);
  const rightLeg = createFallbackLeg(hipsObject, 1, suitMaterial, jointMaterial, armorShadowMaterial, accentMaterial, bootMaterial);

  return {
    group,
    helmet,
    rig: makeRig({
      hips: hipsObject,
      spine: spineObject,
      chest: chestObject,
      neck: neckObject,
      head: headObject,
      leftUpperArm: leftArm.upper,
      leftForearm: leftArm.forearm,
      leftHand: leftArm.hand,
      rightUpperArm: rightArm.upper,
      rightForearm: rightArm.forearm,
      rightHand: rightArm.hand,
      leftUpperLeg: leftLeg.upper,
      leftLowerLeg: leftLeg.lower,
      leftFoot: leftLeg.foot,
      rightUpperLeg: rightLeg.upper,
      rightLowerLeg: rightLeg.lower,
      rightFoot: rightLeg.foot,
    }),
    accentMaterial,
    visorMaterial,
  };
}

function createFallbackArm(
  chest: THREE.Object3D,
  side: -1 | 1,
  suitMaterial: THREE.Material,
  jointMaterial: THREE.Material,
  armorShadowMaterial: THREE.Material,
  accentMaterial: THREE.Material,
): { upper: THREE.Group; forearm: THREE.Group; hand: THREE.Group } {
  const upper = joint(chest, [side * 0.25, 0.2, 0]);
  const shoulder = addMesh(upper, new THREE.SphereGeometry(0.105, 14, 9), suitMaterial, [side * 0.015, 0, 0]);
  shoulder.scale.set(1.05, 0.82, 0.9);
  addMesh(upper, new THREE.CapsuleGeometry(0.064, 0.18, 5, 12), suitMaterial, [side * 0.03, -0.14, 0]);
  addMesh(upper, new THREE.BoxGeometry(0.028, 0.15, 0.085), armorShadowMaterial, [side * 0.085, -0.14, 0]);
  addMesh(upper, new THREE.BoxGeometry(0.026, 0.06, 0.016), accentMaterial, [side * 0.02, -0.005, -0.085]);

  const forearm = joint(upper, [side * 0.05, -0.27, 0]);
  addMesh(forearm, new THREE.SphereGeometry(0.065, 12, 8), jointMaterial, [0, 0.01, 0]);
  addMesh(forearm, new THREE.CapsuleGeometry(0.057, 0.16, 5, 12), suitMaterial, [side * 0.012, -0.11, 0]);
  addMesh(forearm, new THREE.BoxGeometry(0.023, 0.13, 0.016), accentMaterial, [side * 0.012, -0.1, -0.057]);

  const hand = joint(forearm, [side * 0.025, -0.25, 0]);
  addMesh(hand, new THREE.SphereGeometry(0.065, 12, 8), jointMaterial, [0, -0.025, 0]);
  addMesh(hand, new THREE.BoxGeometry(0.08, 0.065, 0.055), armorShadowMaterial, [0, -0.04, -0.02]);
  return { upper, forearm, hand };
}

function createFallbackLeg(
  hips: THREE.Object3D,
  side: -1 | 1,
  suitMaterial: THREE.Material,
  jointMaterial: THREE.Material,
  armorShadowMaterial: THREE.Material,
  accentMaterial: THREE.Material,
  bootMaterial: THREE.Material,
): { upper: THREE.Group; lower: THREE.Group; foot: THREE.Group } {
  const upper = joint(hips, [side * 0.105, 0, 0]);
  addMesh(upper, new THREE.CapsuleGeometry(0.086, 0.23, 5, 12), suitMaterial, [0, -0.17, 0]);
  addMesh(upper, new THREE.BoxGeometry(0.09, 0.18, 0.028), armorShadowMaterial, [0, -0.17, -0.075]);
  addMesh(upper, new THREE.BoxGeometry(0.025, 0.15, 0.012), accentMaterial, [0, -0.17, -0.092]);

  const lower = joint(upper, [side * 0.005, -0.38, 0]);
  addMesh(lower, new THREE.SphereGeometry(0.073, 12, 8), jointMaterial, [0, 0, 0]);
  addMesh(lower, new THREE.BoxGeometry(0.095, 0.075, 0.04), suitMaterial, [0, -0.005, -0.06]);
  addMesh(lower, new THREE.CapsuleGeometry(0.067, 0.2, 5, 12), suitMaterial, [0, -0.17, 0]);
  addMesh(lower, new THREE.BoxGeometry(0.025, 0.15, 0.012), accentMaterial, [0, -0.17, -0.068]);

  const foot = joint(lower, [side * 0.005, -0.34, 0]);
  addMesh(foot, new THREE.BoxGeometry(0.135, 0.085, 0.22), bootMaterial, [0, -0.055, -0.035]);
  addMesh(foot, new THREE.BoxGeometry(0.12, 0.055, 0.075), armorShadowMaterial, [0, -0.045, -0.13]);
  return { upper, lower, foot };
}

const rotationEuler = new THREE.Euler();
const rotationQuaternion = new THREE.Quaternion();

function resetNode(node: PlayerSuitRigNode): void {
  node.object.position.copy(node.restPosition);
  node.object.quaternion.copy(node.restQuaternion);
}

function rotateNode(node: PlayerSuitRigNode, x: number, y: number, z: number): void {
  rotationEuler.set(x, y, z, "XYZ");
  rotationQuaternion.setFromEuler(rotationEuler);
  node.object.quaternion.copy(node.restQuaternion).multiply(rotationQuaternion);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function animatePlayerSuit(
  model: PlayerSuitModel,
  timeSeconds: number,
  state: PlayerSuitAnimationState,
): void {
  const rig = model.rig;
  resetNode(rig.hips);
  resetNode(rig.spine);
  resetNode(rig.chest);
  resetNode(rig.neck);
  resetNode(rig.head);
  resetNode(rig.leftUpperArm);
  resetNode(rig.leftForearm);
  resetNode(rig.leftHand);
  resetNode(rig.rightUpperArm);
  resetNode(rig.rightForearm);
  resetNode(rig.rightHand);
  resetNode(rig.leftUpperLeg);
  resetNode(rig.leftLowerLeg);
  resetNode(rig.leftFoot);
  resetNode(rig.rightUpperLeg);
  resetNode(rig.rightLowerLeg);
  resetNode(rig.rightFoot);

  const move = clamp(state.movementAmount, 0, 1);
  const idle = 1 - move;
  const phase = state.phase;
  const stride = Math.sin(phase);
  const strideLag = Math.sin(phase - 0.55);
  const leftLift = Math.pow(Math.max(0, Math.cos(phase)), 0.78);
  const rightLift = Math.pow(Math.max(0, -Math.cos(phase)), 0.78);
  const leftHandLag = Math.sin(phase - 0.85);
  const rightHandLag = Math.sin(phase + Math.PI - 0.85);
  const forward = clamp(state.forwardAmount, -1, 1);
  const lateral = clamp(state.lateralAmount, -1, 1);
  const breath = Math.sin(timeSeconds * 1.55);
  const weightShift = Math.sin(timeSeconds * 0.43) * idle;
  const stepBob = 0.014 - Math.abs(stride) * 0.052;

  rig.hips.object.position.x = rig.hips.restPosition.x + Math.cos(phase) * 0.012 * move;
  rig.hips.object.position.y = rig.hips.restPosition.y + stepBob * move + breath * 0.0045 * idle;
  rotateNode(
    rig.hips,
    -0.012 * forward * move,
    -stride * 0.04 * move,
    weightShift * 0.018 - lateral * 0.018 * move,
  );
  rotateNode(
    rig.spine,
    -0.007 * idle - 0.034 * forward * move + breath * 0.006 * idle,
    stride * 0.028 * move,
    weightShift * 0.01 - lateral * 0.018 * move,
  );
  rotateNode(
    rig.chest,
    -0.014 * idle - 0.074 * forward * move + breath * 0.013 * idle,
    stride * 0.068 * move,
    weightShift * 0.012 - lateral * 0.028 * move,
  );
  rotateNode(
    rig.neck,
    0.018 * forward * move - breath * 0.005 * idle,
    -stride * 0.025 * move,
    lateral * 0.012 * move,
  );
  rotateNode(
    rig.head,
    0.022 * forward * move - breath * 0.006 * idle + Math.sin(timeSeconds * 0.71) * 0.006 * idle,
    -stride * 0.032 * move,
    lateral * 0.012 * move - weightShift * 0.008,
  );

  const hipAmplitude = 0.5 * move;
  const leftHipX = stride * hipAmplitude;
  const rightHipX = -stride * hipAmplitude;
  const leftKneeX = -0.035 * idle - (0.08 + 0.58 * leftLift) * move;
  const rightKneeX = -0.035 * idle - (0.08 + 0.58 * rightLift) * move;
  rotateNode(rig.leftUpperLeg, leftHipX, 0, -0.012 * move);
  rotateNode(rig.rightUpperLeg, rightHipX, 0, 0.012 * move);
  rotateNode(rig.leftLowerLeg, leftKneeX, 0, 0);
  rotateNode(rig.rightLowerLeg, rightKneeX, 0, 0);
  rotateNode(rig.leftFoot, -(leftHipX + leftKneeX) * 0.55 + strideLag * 0.035 * move, 0, 0);
  rotateNode(rig.rightFoot, -(rightHipX + rightKneeX) * 0.55 - strideLag * 0.035 * move, 0, 0);

  const armAmplitude = 0.34 * move;
  const leftShoulderX = -stride * armAmplitude;
  const rightShoulderX = stride * armAmplitude;
  const leftElbowX = 0.2 + (0.045 + Math.max(0, -stride) * 0.16) * move;
  const rightElbowX = 0.2 + (0.045 + Math.max(0, stride) * 0.16) * move;
  rotateNode(rig.leftUpperArm, leftShoulderX, 0, -0.112 - weightShift * 0.012 - move * 0.012 + stride * 0.014 * move);
  rotateNode(rig.rightUpperArm, rightShoulderX, 0, 0.112 - weightShift * 0.012 + move * 0.012 + stride * 0.014 * move);
  rotateNode(rig.leftForearm, leftElbowX, 0, -0.014 * idle);
  rotateNode(rig.rightForearm, rightElbowX, 0, 0.014 * idle);
  rotateNode(rig.leftHand, -leftShoulderX * 0.16 - leftElbowX * 0.24 + leftHandLag * 0.045 * move, 0, -0.025);
  rotateNode(rig.rightHand, -rightShoulderX * 0.16 - rightElbowX * 0.24 + rightHandLag * 0.045 * move, 0, 0.025);

  const protectionPulse = state.spawnProtected ? 0.55 + 0.45 * Math.sin(timeSeconds * 18) : 0;
  model.accentMaterial.emissiveIntensity = 0.42 + protectionPulse * 1.4;
  model.visorMaterial.emissiveIntensity = 0.18 + protectionPulse * 0.35;
}
