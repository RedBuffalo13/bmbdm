import * as THREE from "three";
import {
  computeBlastTiles,
  type BombKind,
  parseStaticGrid,
  tileKey,
  type EnemyType,
  type PowerUpType,
  type SoftBlockKind,
  type StaticGrid,
  type TilePos,
  type Vec2,
} from "@bmbdm/game-core";
import { logicalToWorldX, logicalToWorldZ, PLAYER_EYE_HEIGHT_METERS, TILE_SIZE_METERS } from "../world/transform.js";
import {
  createCargoTexture,
  createCeilingTexture,
  createFloorTexture,
  createHardWallTexture,
  createOrganicTexture,
  createPlasmaBlastTexture,
  createPowerupPictogramTexture,
  createReactorEnvironmentTexture,
} from "./procedural-textures.js";
import {
  animatePlayerSuit,
  createPlayerSuitModel,
  type PlayerSuitModel,
  type PlayerSuitOptions,
} from "./player-suit-model.js";
import { applyReactorPropMaterials, type ReactorPropFactory } from "./reactor-props-glb.js";
import { buildSlimeTrailGeometry } from "./slime-trail-mesh.js";
import type { ReactorCreatureFactory, ReactorCreatureInstance } from "./reactor-creatures-glb.js";

export type PlayerSuitFactory = (accentColor: number, options: PlayerSuitOptions) => PlayerSuitModel;

const REACTOR_ENVIRONMENT_INTENSITY = 0.6;
const FLASHLIGHT_SHADOW_MAP_SIZE = 1024;

export interface ReactorRendererMap {
  layout: readonly string[];
  exitTile?: TilePos;
}

export interface RendererWorldState {
  softBlocks: Record<string, SoftBlockKind>;
  bombs: readonly {
    id: number;
    tile: TilePos;
    range: number;
    kind?: BombKind;
    sliding?: { dx: number; dy: number; progress: number } | null;
  }[];
  explosions: readonly { id: number; tiles: readonly TilePos[]; remainingTicks: number; kind?: BombKind }[];
  enemies: readonly {
    id: number;
    type: EnemyType;
    position: Vec2;
    direction: Vec2;
    alive?: boolean;
    hitsTaken?: number;
    trailTiles?: readonly TilePos[];
  }[];
  powerups: readonly { id: number; type: PowerUpType; tile: TilePos; revealed?: boolean }[];
  exit?: { tile: TilePos; revealed: boolean; unlocked: boolean } | null;
}

export interface RendererPlayerSuitState {
  slot: number;
  position: Vec2;
  yaw: number;
  alive: boolean;
  spawnProtectionTicks: number;
  accentColor: number;
}

interface RenderMaterials {
  floor: THREE.MeshStandardMaterial;
  ceiling: THREE.MeshStandardMaterial;
  hard: THREE.MeshStandardMaterial;
  cargo: THREE.MeshStandardMaterial;
  cargoFrame: THREE.MeshStandardMaterial;
  cargoHazard: THREE.MeshStandardMaterial;
  organic: THREE.MeshStandardMaterial;
  organicGlow: THREE.MeshStandardMaterial;
  bomb: THREE.MeshStandardMaterial;
  bombGlow: THREE.MeshStandardMaterial;
  blastPreview: THREE.MeshBasicMaterial;
  slimeBlastPreview: THREE.MeshBasicMaterial;
  explosion: THREE.MeshBasicMaterial;
  explosionVertical: THREE.MeshBasicMaterial;
  slimeExplosion: THREE.MeshBasicMaterial;
  slimeExplosionVertical: THREE.MeshBasicMaterial;
  slimeTrailBody: THREE.MeshStandardMaterial;
  slimeTrailGlow: THREE.MeshBasicMaterial;
  slimeBomb: THREE.MeshStandardMaterial;
  slimeBombGlow: THREE.MeshStandardMaterial;
  shambler: THREE.MeshStandardMaterial;
  crawler: THREE.MeshStandardMaterial;
  exitLocked: THREE.MeshStandardMaterial;
  exitOpen: THREE.MeshStandardMaterial;
  molten: THREE.MeshBasicMaterial;
  powerupBomb: THREE.MeshStandardMaterial;
  powerupFlame: THREE.MeshStandardMaterial;
  powerupSpeed: THREE.MeshStandardMaterial;
  powerupKick: THREE.MeshStandardMaterial;
  enemyEye: THREE.MeshStandardMaterial;
}

function centerOfTile(tile: TilePos): { x: number; z: number } {
  return {
    x: logicalToWorldX(tile.x + 0.5),
    z: logicalToWorldZ(tile.y + 0.5),
  };
}

function disposeObject(object: THREE.Object3D): void {
  object.traverse((child) => {
    if (child instanceof THREE.Mesh && !child.userData.sharedPropGeometry) {
      child.geometry.dispose();
    }
  });
}

function disposePlayerSuit(object: THREE.Object3D): void {
  const materials = new Set<THREE.Material>();
  object.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    if (!child.userData.sharedSuitGeometry) child.geometry.dispose();
    if (Array.isArray(child.material)) {
      for (const material of child.material) materials.add(material);
    } else {
      materials.add(child.material);
    }
  });
  for (const material of materials) material.dispose();
}

export class ReactorRenderer {
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly map: ReactorRendererMap;
  private readonly grid: StaticGrid;
  private readonly materials: RenderMaterials;
  private exitGroup: THREE.Group | null = null;
  private readonly softMeshes = new Map<string, THREE.Object3D>();
  private readonly trackedSoftKeys = new Set<string>();
  private blockBuckets: { mesh: THREE.InstancedMesh; localMatrix: THREE.Matrix4; organic: boolean; variant: number }[] | null = null;
  private blockBucketCapacity = 0;
  private readonly bombGroups = new Map<number, THREE.Group>();
  private readonly blastGroups = new Map<number, THREE.Group>();
  private readonly blastKeys = new Map<number, string>();
  private readonly explosionGroups = new Map<number, THREE.Group>();
  private readonly enemyGroups = new Map<number, THREE.Group>();
  private readonly trailGroups = new Map<number, THREE.Group>();
  private readonly trailSignatures = new Map<number, string>();
  private readonly enemyHitMemory = new Map<number, number>();
  private readonly enemyHitFlashes = new Map<number, number>();
  private readonly powerupMeshes = new Map<number, THREE.Group>();
  private exitLamps: THREE.Mesh[] = [];
  private readonly powerupPictograms = new Map<PowerUpType, THREE.CanvasTexture>();
  private readonly playerSuits = new Map<
    number,
    {
      model: PlayerSuitModel;
      previousPosition: Vec2;
      previousTime: number;
      movementAmount: number;
      forwardAmount: number;
      lateralAmount: number;
      animationPhase: number;
    }
  >();

  constructor(
    container: HTMLElement,
    map: ReactorRendererMap,
    private readonly createSuit: PlayerSuitFactory = createPlayerSuitModel,
    private readonly propFactory?: ReactorPropFactory,
    private readonly creatureFactory?: ReactorCreatureFactory,
  ) {
    this.map = map;
    this.grid = parseStaticGrid(map.layout);
    this.camera = new THREE.PerspectiveCamera(72, 1, 0.05, 120);
    this.createCameraFlashlight();
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.22;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene.environment = this.createEnvironmentMap();
    this.scene.environmentIntensity = REACTOR_ENVIRONMENT_INTENSITY;
    this.materials = this.createMaterials();
    container.append(this.renderer.domElement);
    window.addEventListener("resize", () => this.resize());
    this.resize();
  }

  get canvas(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  renderStats(): { drawCalls: number; triangles: number } {
    return {
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
    };
  }

  build(state: RendererWorldState, cameraPosition: Vec2): void {
    for (const entry of this.playerSuits.values()) {
      this.scene.remove(entry.model.group);
      disposePlayerSuit(entry.model.group);
    }
    this.playerSuits.clear();
    disposeObject(this.scene);
    this.scene.clear();
    this.softMeshes.clear();
    this.trackedSoftKeys.clear();
    if (this.blockBuckets) {
      for (const bucket of this.blockBuckets) bucket.mesh.dispose();
      this.blockBuckets = null;
      this.blockBucketCapacity = 0;
    }
    this.bombGroups.clear();
    this.blastGroups.clear();
    this.blastKeys.clear();
    this.explosionGroups.clear();
    this.enemyGroups.clear();
    this.trailGroups.clear();
    this.trailSignatures.clear();
    this.enemyHitMemory.clear();
    this.enemyHitFlashes.clear();
    this.powerupMeshes.clear();
    this.exitGroup = null;
    this.scene.background = new THREE.Color(0x030507);
    this.scene.fog = new THREE.FogExp2(0x050607, 0.028);
    this.createLighting();
    this.createFloor();
    this.createCeiling();
    this.createStaticBlocks();
    this.createReactorDressing();
    this.createExit();
    this.sync(state, cameraPosition, -Math.PI / 2, 0);
  }

  sync(state: RendererWorldState, cameraPosition: Vec2, yaw: number, pitch: number): void {
    this.syncSoftBlocks(state);
    this.syncBombs(state);
    this.syncExplosions(state);
    this.syncEnemies(state);
    this.syncPowerups(state);
    this.syncExit(state);
    this.camera.position.set(
      logicalToWorldX(cameraPosition.x),
      PLAYER_EYE_HEIGHT_METERS,
      logicalToWorldZ(cameraPosition.y),
    );
    this.camera.rotation.order = "YXZ";
    this.camera.rotation.y = yaw;
    this.camera.rotation.x = pitch;
    this.renderer.render(this.scene, this.camera);
  }

  syncPlayerSuits(
    players: readonly RendererPlayerSuitState[],
    localSlot: number | null,
    timeSeconds: number,
  ): void {
    const active = new Set(players.map((player) => player.slot));
    for (const [slot, entry] of this.playerSuits) {
      if (active.has(slot)) continue;
      this.scene.remove(entry.model.group);
      disposePlayerSuit(entry.model.group);
      this.playerSuits.delete(slot);
    }

    for (const player of players) {
      let entry = this.playerSuits.get(player.slot);
      if (!entry) {
        const model = this.createSuit(player.accentColor, {
          headVisible: player.slot !== localSlot,
        });
        entry = {
          model,
          previousPosition: { ...player.position },
          previousTime: timeSeconds,
          movementAmount: 0,
          forwardAmount: 0,
          lateralAmount: 0,
          animationPhase: player.slot * 0.73,
        };
        this.playerSuits.set(player.slot, entry);
        this.scene.add(model.group);
      }

      const dt = Math.max(0.001, timeSeconds - entry.previousTime);
      const deltaX = player.position.x - entry.previousPosition.x;
      const deltaY = player.position.y - entry.previousPosition.y;
      const worldSpeed = Math.hypot(deltaX, deltaY) * TILE_SIZE_METERS / dt;
      const forwardX = -Math.sin(player.yaw);
      const forwardY = -Math.cos(player.yaw);
      const rightX = Math.cos(player.yaw);
      const rightY = -Math.sin(player.yaw);
      const forwardSpeed = (deltaX * forwardX + deltaY * forwardY) * TILE_SIZE_METERS / dt;
      const lateralSpeed = (deltaX * rightX + deltaY * rightY) * TILE_SIZE_METERS / dt;
      const blend = Math.min(1, dt * 10);
      const targetMovement = Math.max(0, Math.min(1, worldSpeed / 5.2));
      const targetForward = Math.max(-1, Math.min(1, forwardSpeed / 5.2));
      const targetLateral = Math.max(-1, Math.min(1, lateralSpeed / 5.2));
      entry.movementAmount += (targetMovement - entry.movementAmount) * blend;
      entry.forwardAmount += (targetForward - entry.forwardAmount) * blend;
      entry.lateralAmount += (targetLateral - entry.lateralAmount) * blend;
      const reverseDominant =
        entry.forwardAmount < -0.12 && Math.abs(entry.forwardAmount) > Math.abs(entry.lateralAmount);
      const strideRate = 5.4 + 2.8 * entry.movementAmount;
      entry.animationPhase += dt * strideRate * entry.movementAmount * (reverseDominant ? -1 : 1);
      entry.previousPosition = { ...player.position };
      entry.previousTime = timeSeconds;

      const firstPersonBackOffset = player.slot === localSlot ? 0.18 : 0;
      entry.model.group.visible = player.alive;
      entry.model.group.position.set(
        logicalToWorldX(player.position.x) + Math.sin(player.yaw) * firstPersonBackOffset,
        0,
        logicalToWorldZ(player.position.y) + Math.cos(player.yaw) * firstPersonBackOffset,
      );
      entry.model.group.rotation.y = player.yaw;
      animatePlayerSuit(entry.model, timeSeconds, {
        movementAmount: entry.movementAmount,
        phase: entry.animationPhase,
        forwardAmount: entry.forwardAmount,
        lateralAmount: entry.lateralAmount,
        spawnProtected: player.spawnProtectionTicks > 0,
      });
    }
  }

  private resize(): void {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private createMaterials(): RenderMaterials {
    const floorTexture = createFloorTexture();
    floorTexture.repeat.set((this.map.layout[0]?.length ?? 1) / 2, this.map.layout.length / 2);
    const ceilingTexture = createCeilingTexture();
    ceilingTexture.repeat.set(this.map.layout[0]?.length ?? 1, this.map.layout.length);
    const hardTexture = createHardWallTexture();
    const cargoTexture = createCargoTexture();
    const organicTexture = createOrganicTexture();
    const plasmaTexture = createPlasmaBlastTexture();
    return {
      floor: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: floorTexture,
        bumpMap: floorTexture,
        bumpScale: 0.038,
        roughness: 0.72,
        metalness: 0.4,
        side: THREE.DoubleSide,
      }),
      ceiling: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: ceilingTexture,
        bumpMap: ceilingTexture,
        bumpScale: 0.032,
        roughness: 0.8,
        metalness: 0.45,
        side: THREE.DoubleSide,
      }),
      hard: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: hardTexture,
        bumpMap: hardTexture,
        bumpScale: 0.045,
        roughness: 0.68,
        metalness: 0.58,
      }),
      cargo: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: cargoTexture,
        bumpMap: cargoTexture,
        bumpScale: 0.038,
        roughness: 0.7,
        metalness: 0.28,
      }),
      cargoFrame: new THREE.MeshStandardMaterial({
        color: 0x171d1f,
        roughness: 0.48,
        metalness: 0.78,
      }),
      cargoHazard: new THREE.MeshStandardMaterial({
        color: 0xd69a22,
        emissive: 0x2a1602,
        emissiveIntensity: 0.18,
        roughness: 0.58,
        metalness: 0.32,
      }),
      organic: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: organicTexture,
        bumpMap: organicTexture,
        bumpScale: 0.075,
        roughness: 0.58,
        metalness: 0.02,
        emissive: 0x020c04,
        emissiveIntensity: 0.08,
      }),
      organicGlow: new THREE.MeshStandardMaterial({
        color: 0x67c85a,
        emissive: 0x2aff48,
        emissiveIntensity: 0.8,
        roughness: 0.3,
        metalness: 0,
      }),
      bomb: new THREE.MeshStandardMaterial({ color: 0x11161a, roughness: 0.35, metalness: 0.85 }),
      bombGlow: new THREE.MeshStandardMaterial({
        color: 0x38fff2,
        emissive: 0x20fff0,
        emissiveIntensity: 1.8,
      }),
      blastPreview: new THREE.MeshBasicMaterial({
        color: 0x18e9d8,
        map: plasmaTexture,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
      slimeBlastPreview: new THREE.MeshBasicMaterial({
        color: 0x46ff18,
        map: plasmaTexture,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      }),
      explosion: new THREE.MeshBasicMaterial({
        color: 0x45fff0,
        map: plasmaTexture,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
      explosionVertical: new THREE.MeshBasicMaterial({
        color: 0x2dfce9,
        map: plasmaTexture,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
      slimeExplosion: new THREE.MeshBasicMaterial({
        color: 0x5cff1e,
        map: plasmaTexture,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
      slimeExplosionVertical: new THREE.MeshBasicMaterial({
        color: 0x3aff14,
        map: plasmaTexture,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
      slimeTrailBody: new THREE.MeshStandardMaterial({
        color: 0x2a6b12,
        roughness: 0.14,
        metalness: 0.02,
        emissive: 0x1e5207,
        emissiveIntensity: 0.6,
        transparent: true,
        opacity: 0.94,
        depthWrite: false,
        vertexColors: true,
        side: THREE.DoubleSide,
      }),
      slimeTrailGlow: new THREE.MeshBasicMaterial({
        color: 0x49ff1e,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexColors: true,
        side: THREE.DoubleSide,
      }),
      slimeBomb: new THREE.MeshStandardMaterial({
        color: 0x2f520f,
        roughness: 0.18,
        metalness: 0.05,
        emissive: 0x2a6607,
        emissiveIntensity: 1.1,
      }),
      slimeBombGlow: new THREE.MeshStandardMaterial({
        color: 0x67ff2a,
        emissive: 0x4dff10,
        emissiveIntensity: 2.2,
      }),
      shambler: new THREE.MeshStandardMaterial({ color: 0x6d2d24, roughness: 0.88 }),
      crawler: new THREE.MeshStandardMaterial({ color: 0x7d9b72, roughness: 0.82 }),
      exitLocked: new THREE.MeshStandardMaterial({
        color: 0x521d19,
        emissive: 0x4d0b04,
        emissiveIntensity: 0.9,
        metalness: 0.6,
      }),
      exitOpen: new THREE.MeshStandardMaterial({
        color: 0x1f6c42,
        emissive: 0x19ff76,
        emissiveIntensity: 1.2,
        metalness: 0.45,
      }),
      molten: new THREE.MeshBasicMaterial({ color: 0xff5a18 }),
      powerupBomb: new THREE.MeshStandardMaterial({ color: 0x39c8ff, emissive: 0x39c8ff, emissiveIntensity: 0.7 }),
      powerupFlame: new THREE.MeshStandardMaterial({ color: 0xffd23a, emissive: 0xffd23a, emissiveIntensity: 0.7 }),
      powerupSpeed: new THREE.MeshStandardMaterial({ color: 0x7cff5a, emissive: 0x7cff5a, emissiveIntensity: 0.7 }),
      powerupKick: new THREE.MeshStandardMaterial({ color: 0xc46eff, emissive: 0xc46eff, emissiveIntensity: 0.7 }),
      enemyEye: new THREE.MeshStandardMaterial({ color: 0xff2a1a, emissive: 0xff1808, emissiveIntensity: 1.8 }),
    };
  }

  private propMaterialOverrides(): Record<string, THREE.Material> {
    return {
      CargoPaint: this.materials.cargo,
      CargoFrame: this.materials.cargoFrame,
      CargoHazard: this.materials.cargoHazard,
      OrganicFlesh: this.materials.organic,
      OrganicDark: this.materials.organic,
      OrganicGlow: this.materials.organicGlow,
      ChargeBody: this.materials.bomb,
      ChargeFrame: this.materials.cargoFrame,
      ChargeGlow: this.materials.bombGlow,
      PowerupCasing: this.materials.cargoFrame,
      PowerupTrim: this.materials.cargoHazard,
      PowerupCoreBomb: this.materials.powerupBomb,
      PowerupCoreFlame: this.materials.powerupFlame,
      PowerupCoreSpeed: this.materials.powerupSpeed,
      PowerupCoreKick: this.materials.powerupKick,
      ExitFrame: this.materials.cargoFrame,
      ExitLid: this.materials.cargo,
      ExitHazard: this.materials.cargoHazard,
    };
  }

  private prepareGeneratedProp(group: THREE.Group): THREE.Group {
    applyReactorPropMaterials(group, this.propMaterialOverrides());
    group.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.castShadow = true;
      object.receiveShadow = true;
    });
    return group;
  }

  private createEnvironmentMap(): THREE.Texture {
    const generator = new THREE.PMREMGenerator(this.renderer);
    const source = createReactorEnvironmentTexture();
    const environment = generator.fromEquirectangular(source).texture;
    source.dispose();
    generator.dispose();
    return environment;
  }

  private createCameraFlashlight(): void {
    const flashlight = new THREE.SpotLight(0xd8fff4, 23, 20, Math.PI / 5.7, 0.62, 1.2);
    flashlight.position.set(0.14, -0.12, 0.04);
    flashlight.castShadow = true;
    flashlight.shadow.mapSize.set(FLASHLIGHT_SHADOW_MAP_SIZE, FLASHLIGHT_SHADOW_MAP_SIZE);
    flashlight.shadow.camera.near = 0.1;
    flashlight.shadow.camera.far = 18;
    const flashlightTarget = new THREE.Object3D();
    flashlightTarget.position.set(0, -0.65, -6);
    this.camera.add(flashlight, flashlightTarget);
    flashlight.target = flashlightTarget;
  }

  private createLighting(): void {
    const width = this.map.layout[0]?.length ?? 1;
    const height = this.map.layout.length;
    this.scene.add(new THREE.HemisphereLight(0x6f7f88, 0x170906, 0.52));
    this.scene.add(new THREE.AmbientLight(0x2d343b, 0.31));
    this.scene.add(this.camera);
    const reactorLight = new THREE.PointLight(0xff5a18, 48, Math.max(28, width * 1.3), 1.8);
    reactorLight.position.set(logicalToWorldX(width / 2), 1.2, logicalToWorldZ(height / 2));
    this.scene.add(reactorLight);
    const entryLight = new THREE.PointLight(0x7fb8ff, 10, 12, 2);
    entryLight.position.set(logicalToWorldX(1.5), 2.4, logicalToWorldZ(1.5));
    this.scene.add(entryLight);
    if (this.map.exitTile) {
      const exitLight = new THREE.PointLight(0x2aff7c, 6, 9, 2);
      exitLight.position.set(
        logicalToWorldX(this.map.exitTile.x + 0.5),
        1.7,
        logicalToWorldZ(this.map.exitTile.y + 0.5),
      );
      this.scene.add(exitLight);
    }
  }

  private createFloor(): void {
    const width = this.map.layout[0]?.length ?? 0;
    const height = this.map.layout.length;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(width * TILE_SIZE_METERS, height * TILE_SIZE_METERS),
      this.materials.floor,
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(
      logicalToWorldX(width / 2),
      -0.02,
      logicalToWorldZ(height / 2),
    );
    floor.receiveShadow = true;
    this.scene.add(floor);

    const grid = new THREE.GridHelper(
      Math.max(width, height) * TILE_SIZE_METERS,
      Math.max(width, height),
      0x39454b,
      0x20282c,
    );
    grid.position.copy(floor.position);
    grid.position.y = 0.012;
    const gridMaterial = Array.isArray(grid.material) ? grid.material[0] : grid.material;
    gridMaterial.transparent = true;
    gridMaterial.opacity = 0.12;
    this.scene.add(grid);
  }

  private createCeiling(): void {
    const width = this.map.layout[0]?.length ?? 0;
    const height = this.map.layout.length;
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(width * TILE_SIZE_METERS, height * TILE_SIZE_METERS),
      this.materials.ceiling,
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(
      logicalToWorldX(width / 2),
      3.02,
      logicalToWorldZ(height / 2),
    );
    this.scene.add(ceiling);
  }

  private createStaticBlocks(): void {
    const hardCenters: { x: number; z: number; tileX: number; tileY: number }[] = [];

    this.map.layout.forEach((row, y) => {
      [...row].forEach((char, x) => {
        if (char === "#") hardCenters.push({ ...centerOfTile({ x, y }), tileX: x, tileY: y });
      });
    });

    if (hardCenters.length === 0) return;

    if (this.propFactory) {
      const variants = this.propFactory.wallModuleGeometries();
      const buckets: { x: number; z: number }[][] = variants.map(() => []);
      for (const center of hardCenters) {
        const variant = (center.tileX * 5 + center.tileY * 9) % variants.length;
        buckets[variant]?.push(center);
      }
      variants.forEach((geometry, variantIndex) => {
        const centers = buckets[variantIndex] ?? [];
        if (centers.length === 0) {
          geometry.dispose();
          return;
        }
        const blocks = new THREE.InstancedMesh(geometry, this.materials.hard, centers.length);
        const transform = new THREE.Matrix4();
        centers.forEach((center, index) => {
          transform.makeTranslation(center.x, 0, center.z);
          blocks.setMatrixAt(index, transform);
        });
        blocks.instanceMatrix.needsUpdate = true;
        blocks.computeBoundingSphere();
        blocks.castShadow = true;
        blocks.receiveShadow = true;
        this.scene.add(blocks);
      });
      return;
    }

    const hardGeometry = new THREE.BoxGeometry(TILE_SIZE_METERS, 3, TILE_SIZE_METERS);
    const blocks = new THREE.InstancedMesh(hardGeometry, this.materials.hard, hardCenters.length);
    const transform = new THREE.Matrix4();
    hardCenters.forEach((center, index) => {
      transform.makeTranslation(center.x, 1.5, center.z);
      blocks.setMatrixAt(index, transform);
    });
    blocks.instanceMatrix.needsUpdate = true;
    blocks.computeBoundingSphere();
    blocks.castShadow = true;
    blocks.receiveShadow = true;
    this.scene.add(blocks);
  }

  private createReactorDressing(): void {
    const width = this.map.layout[0]?.length ?? 1;
    const height = this.map.layout.length;
    const centerX = width / 2;
    const centerY = height / 2;
    const stripGeometry = new THREE.BoxGeometry(TILE_SIZE_METERS * 0.28, 0.035, TILE_SIZE_METERS * 2.6);
    for (const x of [centerX - 1, centerX, centerX + 1]) {
      const strip = new THREE.Mesh(stripGeometry, this.materials.molten);
      strip.position.set(logicalToWorldX(x), 0.025, logicalToWorldZ(centerY));
      this.scene.add(strip);
    }

    const sparkGeometry = new THREE.BoxGeometry(0.04, 0.04, 0.04);
    for (let index = 0; index < 18; index += 1) {
      const spark = new THREE.Mesh(sparkGeometry, this.materials.molten);
      spark.position.set(
        logicalToWorldX(centerX - 0.7 + (index % 5) * 0.32),
        0.35 + (index % 4) * 0.22,
        logicalToWorldZ(centerY - 0.7 + Math.floor(index / 5) * 0.45),
      );
      this.scene.add(spark);
    }
  }

  private createExit(): void {
    if (!this.map.exitTile) return;
    const center = centerOfTile(this.map.exitTile);
    const group = new THREE.Group();
    if (this.propFactory) {
      const hatchProp = this.prepareGeneratedProp(this.propFactory.createExitHatch());
      hatchProp.position.set(0, 0, 0);
      const lamps: THREE.Mesh[] = [];
      hatchProp.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        if (materials.some((material) => material.name === "ExitLamp")) lamps.push(object);
      });
      for (const lamp of lamps) lamp.material = this.materials.exitLocked;
      this.exitLamps = lamps;
      group.add(hatchProp);
    } else {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.72, 0.09, 10, 28),
        this.materials.exitLocked,
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.1;
      const hatch = new THREE.Mesh(
        new THREE.CylinderGeometry(0.58, 0.58, 0.08, 24),
        this.materials.exitLocked,
      );
      hatch.position.y = 0.06;
      group.add(ring, hatch);
    }
    group.position.set(center.x, 0, center.z);
    group.visible = false;
    this.exitGroup = group;
    this.scene.add(group);
  }

  private syncSoftBlocks(state: RendererWorldState): void {
    if (this.propFactory) {
      this.syncSoftBlocksInstanced(state);
      return;
    }
    for (const [key, mesh] of this.softMeshes) {
      if (state.softBlocks[key]) continue;
      this.scene.remove(mesh);
      disposeObject(mesh);
      this.softMeshes.delete(key);
    }
    for (const [key, kind] of Object.entries(state.softBlocks)) {
      if (this.softMeshes.has(key)) continue;
      const [x, y] = key.split(",").map(Number);
      const block = this.createSoftBlockMesh(kind === "organic", x as number, y as number);
      this.softMeshes.set(key, block);
      this.scene.add(block);
    }
  }

  // Soft blocks never move — only appear at round reset and vanish when
  // destroyed — so the GLB path renders them as per-part InstancedMesh
  // buckets rebuilt on set changes instead of per-block object sync.
  private syncSoftBlocksInstanced(state: RendererWorldState): void {
    let dirty = false;
    for (const key of this.trackedSoftKeys) {
      if (state.softBlocks[key]) continue;
      this.trackedSoftKeys.delete(key);
      dirty = true;
    }
    for (const key of Object.keys(state.softBlocks)) {
      if (this.trackedSoftKeys.has(key)) continue;
      this.trackedSoftKeys.add(key);
      dirty = true;
    }
    if (!dirty && this.blockBuckets) return;
    this.ensureBlockBuckets(Math.max(256, this.trackedSoftKeys.size * 2));
    const buckets = this.blockBuckets;
    if (!buckets) return;
    const counts = new Array<number>(buckets.length).fill(0);
    const base = new THREE.Matrix4();
    const instance = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const unit = new THREE.Vector3(1, 1, 1);
    for (const [key, kind] of Object.entries(state.softBlocks)) {
      const [x, y] = key.split(",").map(Number);
      const center = centerOfTile({ x: x as number, y: y as number });
      const organic = kind === "organic";
      const variant = (x as number) * 7 + (y as number) * 11;
      position.set(center.x, 0, center.z);
      quaternion.setFromAxisAngle(up, (((x as number) * 13 + (y as number) * 17) % 4) * (Math.PI / 2));
      base.compose(position, quaternion, unit);
      for (let i = 0; i < buckets.length; i += 1) {
        const bucket = buckets[i]!;
        if (bucket.organic !== organic) continue;
        if (Math.abs(variant) % 2 !== bucket.variant) continue;
        instance.multiplyMatrices(base, bucket.localMatrix);
        bucket.mesh.setMatrixAt(counts[i] as number, instance);
        counts[i] = (counts[i] as number) + 1;
      }
    }
    for (let i = 0; i < buckets.length; i += 1) {
      const bucket = buckets[i]!;
      bucket.mesh.count = counts[i] as number;
      bucket.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  private ensureBlockBuckets(capacity: number): void {
    if (!this.propFactory) return;
    if (this.blockBuckets && this.blockBucketCapacity >= capacity) return;
    if (this.blockBuckets) {
      for (const bucket of this.blockBuckets) {
        this.scene.remove(bucket.mesh);
        bucket.mesh.dispose();
      }
    }
    const overrides = this.propMaterialOverrides();
    const buckets: NonNullable<ReactorRenderer["blockBuckets"]> = [];
    for (const organic of [false, true]) {
      for (const variant of [0, 1]) {
        for (const part of this.propFactory.blockParts(organic ? "organic" : "cargo", variant)) {
          const material = overrides[part.materialName];
          if (!material) continue;
          const mesh = new THREE.InstancedMesh(part.geometry, material, capacity);
          mesh.userData.sharedPropGeometry = true;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          mesh.frustumCulled = false;
          mesh.count = 0;
          this.scene.add(mesh);
          buckets.push({ mesh, localMatrix: part.localMatrix, organic, variant });
        }
      }
    }
    this.blockBuckets = buckets;
    this.blockBucketCapacity = capacity;
  }

  private createSoftBlockMesh(organic: boolean, x: number, y: number): THREE.Object3D {
    const center = centerOfTile({ x, y });
    const mesh = new THREE.Mesh(
      organic
        ? new THREE.IcosahedronGeometry(TILE_SIZE_METERS * 0.52, 1)
        : new THREE.BoxGeometry(TILE_SIZE_METERS * 0.92, 1.55, TILE_SIZE_METERS * 0.92),
      organic ? this.materials.organic : this.materials.cargo,
    );
    mesh.position.set(center.x, organic ? 0.82 : 0.78, center.z);
    mesh.scale.y = organic ? 1.25 : 1;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  private syncBombs(state: RendererWorldState): void {
    const active = new Set(state.bombs.map((bomb) => bomb.id));
    for (const [id, group] of this.bombGroups) {
      if (active.has(id)) continue;
      this.scene.remove(group);
      disposeObject(group);
      this.bombGroups.delete(id);
    }
    for (const [id, group] of this.blastGroups) {
      if (active.has(id)) continue;
      this.scene.remove(group);
      disposeObject(group);
      this.blastGroups.delete(id);
      this.blastKeys.delete(id);
    }

    for (const bomb of state.bombs) {
      let group = this.bombGroups.get(bomb.id);
      if (!group) {
        group = this.createBombGroup(bomb.kind ?? "plasma");
        this.bombGroups.set(bomb.id, group);
        this.scene.add(group);
      }
      const center = centerOfTile(bomb.tile);
      const slide = bomb.sliding ?? null;
      group.position.set(
        center.x + (slide ? slide.dx * slide.progress * TILE_SIZE_METERS : 0),
        0,
        center.z + (slide ? slide.dy * slide.progress * TILE_SIZE_METERS : 0),
      );
      const pulse = 1 + 0.08 * Math.sin(performance.now() * 0.018);
      group.scale.setScalar(pulse);
      this.syncBlastPreview(state, bomb.id, bomb.tile, bomb.range, bomb.kind ?? "plasma");
    }
  }

  private createBombGroup(kind: BombKind = "plasma"): THREE.Group {
    if (kind === "slime") return this.createSlimeBombGroup();
    if (this.propFactory) return this.prepareGeneratedProp(this.propFactory.createPlasmaCharge());
    const group = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.32, 18), this.materials.bomb);
    body.position.y = 0.18;
    body.castShadow = true;
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 8), this.materials.bombGlow);
    core.position.y = 0.42;
    group.add(body, core);
    return group;
  }

  private createSlimeBombGroup(): THREE.Group {
    const group = new THREE.Group();
    const blob = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 10), this.materials.slimeBomb);
    blob.position.y = 0.26;
    blob.scale.y = 0.78;
    blob.castShadow = true;
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), this.materials.slimeBombGlow);
    core.position.y = 0.36;
    const drip = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), this.materials.slimeBombGlow);
    drip.position.set(0.2, 0.12, 0.12);
    const drip2 = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), this.materials.slimeBombGlow);
    drip2.position.set(-0.18, 0.1, -0.14);
    group.add(blob, core, drip, drip2);
    return group;
  }

  private syncBlastPreview(
    state: RendererWorldState,
    bombId: number,
    origin: TilePos,
    range: number,
    bombKind: BombKind = "plasma",
  ): void {
    const tiles = computeBlastTiles(this.grid, state.softBlocks, origin, range);
    const key = tiles.map((tile) => tileKey(tile)).join("|");
    if (this.blastKeys.get(bombId) !== key) {
      const old = this.blastGroups.get(bombId);
      if (old) {
        this.scene.remove(old);
        disposeObject(old);
      }
      const group = new THREE.Group();
      const material = bombKind === "slime" ? this.materials.slimeBlastPreview : this.materials.blastPreview;
      for (const tile of tiles) this.addBlastTile(group, tile, material, 0.018);
      this.blastGroups.set(bombId, group);
      this.blastKeys.set(bombId, key);
      this.scene.add(group);
    }
  }

  private addBlastTile(
    group: THREE.Group,
    tile: TilePos,
    material: THREE.Material,
    y: number,
  ): void {
    const center = centerOfTile(tile);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(TILE_SIZE_METERS * 0.86, TILE_SIZE_METERS * 0.86),
      material,
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(center.x, y, center.z);
    group.add(mesh);
  }

  private addExplosionTile(group: THREE.Group, tile: TilePos, kind: BombKind = "plasma"): void {
    const floorMaterial = kind === "slime" ? this.materials.slimeExplosion : this.materials.explosion;
    const curtainMaterial = kind === "slime" ? this.materials.slimeExplosionVertical : this.materials.explosionVertical;
    this.addBlastTile(group, tile, floorMaterial, 0.04);
    const center = centerOfTile(tile);
    const width = TILE_SIZE_METERS * 0.78;
    const height = 0.95;
    for (const rotationY of [0, Math.PI / 2]) {
      const curtain = new THREE.Mesh(
        new THREE.PlaneGeometry(width, height),
        curtainMaterial,
      );
      curtain.position.set(center.x, height / 2 + 0.03, center.z);
      curtain.rotation.y = rotationY;
      group.add(curtain);
    }
  }

  private syncExplosions(state: RendererWorldState): void {
    const active = new Set(state.explosions.map((explosion) => explosion.id));
    for (const [id, group] of this.explosionGroups) {
      if (active.has(id)) continue;
      this.scene.remove(group);
      disposeObject(group);
      this.explosionGroups.delete(id);
    }

    for (const explosion of state.explosions) {
      let group = this.explosionGroups.get(explosion.id);
      if (!group) {
        group = new THREE.Group();
        const explosionKind = explosion.kind ?? "plasma";
        for (const tile of explosion.tiles) this.addExplosionTile(group, tile, explosionKind);
        this.explosionGroups.set(explosion.id, group);
        this.scene.add(group);
      }
      const intensity = Math.max(0.62, explosion.remainingTicks / 12);
      group.scale.y = intensity;
      group.visible = true;
    }
  }

  private static readonly CORPSE_LINGER_MS = 1800;
  private enemyDeathTimestamps = new Map<number, number>();
  private enemyMotionMemory = new Map<number, { moving: boolean }>();
  private lastEnemySyncMs: number | null = null;

  private syncEnemies(state: RendererWorldState): void {
    const nowMs = performance.now();
    const dtSeconds = this.lastEnemySyncMs === null ? 0.016 : Math.min(0.25, Math.max(0.001, (nowMs - this.lastEnemySyncMs) / 1000));
    this.lastEnemySyncMs = nowMs;
    const slimePulse = nowMs * 0.0026;
    this.materials.slimeTrailGlow.opacity = 0.44 + Math.sin(slimePulse) * 0.1 + Math.sin(slimePulse * 2.71) * 0.05;
    this.materials.slimeTrailBody.emissiveIntensity = 0.52 + Math.sin(slimePulse * 1.37) * 0.14;

    // freshly dead enemies keep rendering until their death clip plus a short
    // corpse linger elapses; state.enemies never drops entries, so the alive
    // transition is the death signal.
    const corpseExpiry = new Map<number, number>();
    for (const enemy of state.enemies) {
      if (enemy.alive !== false) continue;
      if (!this.enemyGroups.has(enemy.id)) continue;
      if (!this.enemyDeathTimestamps.has(enemy.id)) this.enemyDeathTimestamps.set(enemy.id, nowMs);
    }
    const active = new Set<number>();
    for (const enemy of state.enemies) {
      if (enemy.alive !== false) {
        active.add(enemy.id);
        continue;
      }
      const group = this.enemyGroups.get(enemy.id);
      if (!group) continue;
      const instance = group.userData.creatureInstance as ReactorCreatureInstance | undefined;
      const deathStart = this.enemyDeathTimestamps.get(enemy.id) ?? nowMs;
      const clipMs = (instance?.deathClipSeconds ?? 0) * 1000;
      const expiry = deathStart + clipMs + ReactorRenderer.CORPSE_LINGER_MS;
      if (nowMs < expiry) {
        active.add(enemy.id);
        corpseExpiry.set(enemy.id, expiry);
      }
    }
    for (const [id, group] of this.enemyGroups) {
      if (active.has(id)) continue;
      this.scene.remove(group);
      disposeObject(group);
      this.enemyGroups.delete(id);
      this.enemyDeathTimestamps.delete(id);
      this.enemyMotionMemory.delete(id);
    }

    for (const enemy of state.enemies) {
      const isAlive = enemy.alive !== false;
      if (!isAlive && corpseExpiry.get(enemy.id) === undefined) continue;
      let group = this.enemyGroups.get(enemy.id);
      if (!group) {
        group = this.createEnemyGroup(enemy.type);
        this.enemyGroups.set(enemy.id, group);
        this.scene.add(group);
        this.enemyMotionMemory.set(enemy.id, { moving: false });
      }
      group.position.set(
        logicalToWorldX(enemy.position.x),
        0,
        logicalToWorldZ(enemy.position.y),
      );
      group.rotation.y = Math.atan2(-enemy.direction.x, -enemy.direction.y);

      const instance = group.userData.creatureInstance as ReactorCreatureInstance | undefined;
      if (instance?.mixer) {
        if (!isAlive) {
          instance.setAnimState("death");
        } else {
          const memory = this.enemyMotionMemory.get(enemy.id);
          if (memory) {
            const moving = enemy.direction.x !== 0 || enemy.direction.y !== 0;
            if (moving !== memory.moving) {
              instance.setAnimState(moving ? "move" : "idle");
              if (moving) {
                const typeSpeed = enemy.type === "crawler" ? 1.55 : enemy.type === "broodmass" ? 0.85 : 1.15;
                instance.setMoveRate(typeSpeed / 1.15);
              }
              memory.moving = moving;
            }
          }
        }
        instance.mixer.update(dtSeconds);
      }
      const baseScale = enemy.type === "broodmass" && group.userData.glbCreature !== true ? 1.45 : 1;
      let hitPulse = 1;
      const previousHits = this.enemyHitMemory.get(enemy.id) ?? enemy.hitsTaken ?? 0;
      const currentHits = enemy.hitsTaken ?? 0;
      if (currentHits > previousHits) this.enemyHitFlashes.set(enemy.id, performance.now());
      this.enemyHitMemory.set(enemy.id, currentHits);
      const flashStart = this.enemyHitFlashes.get(enemy.id);
      if (flashStart !== undefined) {
        const elapsed = performance.now() - flashStart;
        if (elapsed < 220) hitPulse = 1 + 0.22 * (1 - elapsed / 220);
        else this.enemyHitFlashes.delete(enemy.id);
      }
      if (group.userData.glbCreature === true) {
        if (instance?.mixer) {
          // skeletal clips carry idle breathing/movement; the group keeps only the hit flash
          group.scale.setScalar(hitPulse);
          group.rotation.z = 0;
        } else {
          const phase = performance.now() * 0.003 + enemy.id * 1.73;
          const amplitude = enemy.type === "crawler" ? 0.028 : 0.018;
          group.scale.set(
            (1 + Math.sin(phase) * amplitude) * hitPulse,
            (1 + Math.cos(phase * 1.31) * amplitude * 0.8) * hitPulse,
            (1 + Math.sin(phase * 0.83) * amplitude) * hitPulse,
          );
          group.rotation.z = Math.sin(phase * 0.7) * 0.018;
        }
      } else if (hitPulse !== 1 || baseScale !== 1) {
        group.scale.setScalar(baseScale * hitPulse);
      }
      this.syncEnemyTrail(enemy);
    }

    for (const [id, group] of this.trailGroups) {
      if (active.has(id)) continue;
      this.scene.remove(group);
      disposeObject(group);
      this.trailGroups.delete(id);
      this.trailSignatures.delete(id);
      this.enemyHitMemory.delete(id);
      this.enemyHitFlashes.delete(id);
      this.enemyDeathTimestamps.delete(id);
      this.enemyMotionMemory.delete(id);
    }
  }

  private syncEnemyTrail(enemy: {
    id: number;
    trailTiles?: readonly TilePos[];
  }): void {
    const tiles = enemy.trailTiles ?? [];
    const signature = tiles.map((tile) => tileKey(tile)).join("|");
    if (this.trailSignatures.get(enemy.id) === signature) return;

    const old = this.trailGroups.get(enemy.id);
    if (old) {
      this.scene.remove(old);
      disposeObject(old);
      this.trailGroups.delete(enemy.id);
    }
    this.trailSignatures.set(enemy.id, signature);
    if (tiles.length === 0) return;

    const geometry = buildSlimeTrailGeometry(tiles);
    if (!geometry) return;
    const group = new THREE.Group();
    const body = new THREE.Mesh(geometry, this.materials.slimeTrailBody);
    const glow = new THREE.Mesh(geometry, this.materials.slimeTrailGlow);
    glow.userData.sharedPropGeometry = true;
    glow.position.y = 0.006;
    group.add(body);
    group.add(glow);
    this.trailGroups.set(enemy.id, group);
    this.scene.add(group);
  }

  private createEnemyGroup(type: EnemyType): THREE.Group {
    const instance = this.creatureFactory?.createCreature(type);
    if (instance) {
      instance.group.userData.glbCreature = true;
      instance.group.userData.creatureInstance = instance;
      return instance.group;
    }

    const group = new THREE.Group();
    const material = type === "crawler" ? this.materials.crawler : this.materials.shambler;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.9, 12), material);
    body.position.y = 0.52;
    body.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), material);
    head.position.y = 1.12;
    head.scale.z = type === "crawler" ? 1.45 : 1;
    head.castShadow = true;
    const eyeMaterial = this.materials.enemyEye;
    const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), eyeMaterial);
    const rightEye = leftEye.clone();
    leftEye.position.set(-0.09, 1.16, -0.23);
    rightEye.position.set(0.09, 1.16, -0.23);
    group.add(body, head, leftEye, rightEye);
    if (type === "crawler") group.scale.y = 0.72;
    if (type === "broodmass") {
      group.scale.set(1.5, 1.35, 1.5);
      body.material = this.materials.crawler;
      head.material = this.materials.crawler;
    }
    return group;
  }

  private syncPowerups(state: RendererWorldState): void {
    const active = new Set(
      state.powerups.filter((powerup) => powerup.revealed !== false).map((powerup) => powerup.id),
    );
    for (const [id, mesh] of this.powerupMeshes) {
      if (active.has(id)) continue;
      this.scene.remove(mesh);
      disposeObject(mesh);
      this.powerupMeshes.delete(id);
    }

    const powerupMaterials = {
      "bomb-capacity": this.materials.powerupBomb,
      "blast-range": this.materials.powerupFlame,
      speed: this.materials.powerupSpeed,
      "bomb-kick": this.materials.powerupKick,
    };
    for (const powerup of state.powerups) {
      if (powerup.revealed === false) continue;
      let group = this.powerupMeshes.get(powerup.id);
      if (!group) {
        let crystal: THREE.Object3D;
        if (this.propFactory) {
          crystal = this.prepareGeneratedProp(this.propFactory.createPowerupProp(powerup.type));
          crystal.position.set(0, -0.3, 0);
        } else {
          crystal = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.28, 0),
            powerupMaterials[powerup.type],
          );
        }
        crystal.name = "crystal";
        let pictogram = this.powerupPictograms.get(powerup.type);
        if (!pictogram) {
          pictogram = createPowerupPictogramTexture(powerup.type);
          this.powerupPictograms.set(powerup.type, pictogram);
        }
        const sprite = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: pictogram, transparent: true, depthWrite: false }),
        );
        sprite.scale.setScalar(0.3);
        sprite.position.y = 0.36;
        group = new THREE.Group();
        group.add(crystal, sprite);
        this.powerupMeshes.set(powerup.id, group);
        this.scene.add(group);
      }
      const center = centerOfTile(powerup.tile);
      group.position.set(center.x, 0.42 + 0.06 * Math.sin(performance.now() * 0.004), center.z);
      const crystal = group.getObjectByName("crystal");
      if (crystal) crystal.rotation.y += 0.025;
    }
  }

  private syncExit(state: RendererWorldState): void {
    if (!this.exitGroup) return;
    const exit = state.exit ?? null;
    if (exit) {
      const center = centerOfTile(exit.tile);
      this.exitGroup.position.set(center.x, 0, center.z);
    }
    this.exitGroup.visible = exit?.revealed === true;
    const material = exit?.unlocked === true ? this.materials.exitOpen : this.materials.exitLocked;
    if (this.exitLamps.length > 0) {
      for (const lamp of this.exitLamps) lamp.material = material;
    } else {
      for (const child of this.exitGroup.children) {
        if (child instanceof THREE.Mesh) child.material = material;
      }
    }
  }
}
