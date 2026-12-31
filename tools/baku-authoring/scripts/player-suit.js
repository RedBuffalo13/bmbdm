function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

function loadImage(name, nonColor) {
  const image = D.images.load(`${params.textureRoot}/${name}.png`, true);
  if (nonColor) image.colorspace_settings.name = "Non-Color";
  image.pack();
  return image;
}

const images = {
  armorWhiteColor: loadImage("armor_white_color"),
  armorShadowColor: loadImage("armor_shadow_color"),
  fabricColor: loadImage("fabric_color"),
  jointColor: loadImage("joint_color"),
  rubberColor: loadImage("rubber_color"),
  steelColor: loadImage("steel_color"),
  armorNormal: loadImage("armor_normal", true),
  fabricNormal: loadImage("fabric_normal", true),
  rubberNormal: loadImage("rubber_normal", true),
  steelNormal: loadImage("steel_normal", true),
  armorOrm: loadImage("armor_orm", true),
  fabricOrm: loadImage("fabric_orm", true),
  rubberOrm: loadImage("rubber_orm", true),
  steelOrm: loadImage("steel_orm", true),
};

function imageNode(material, image) {
  const texture = material.node_tree.nodes.new("ShaderNodeTexImage");
  texture.image = image;
  return texture;
}

function makeMaterial(name, options) {
  const material = D.materials.new(name);
  material.use_nodes = true;
  material.use_backface_culling = true;
  const nodes = material.node_tree.nodes;
  const links = material.node_tree.links;
  const shader = nodes.get("Principled BSDF");
  shader.inputs.get("Base Color").default_value = [...options.color, 1];
  shader.inputs.get("Metallic").default_value = options.metallic;
  shader.inputs.get("Roughness").default_value = options.roughness;
  if (options.colorImage) links.new(imageNode(material, options.colorImage).outputs.get("Color"), shader.inputs.get("Base Color"));
  if (options.normalImage) {
    const normalMap = nodes.new("ShaderNodeNormalMap");
    links.new(imageNode(material, options.normalImage).outputs.get("Color"), normalMap.inputs.get("Color"));
    links.new(normalMap.outputs.get("Normal"), shader.inputs.get("Normal"));
  }
  if (options.ormImage) {
    const separate = nodes.new("ShaderNodeSeparateColor");
    links.new(imageNode(material, options.ormImage).outputs.get("Color"), separate.inputs.get("Color"));
    links.new(separate.outputs.get("Green"), shader.inputs.get("Roughness"));
    links.new(separate.outputs.get("Blue"), shader.inputs.get("Metallic"));
  }
  if (options.sheen > 0) {
    shader.inputs.get("Sheen Weight").default_value = options.sheen;
    shader.inputs.get("Sheen Roughness").default_value = 0.4;
    shader.inputs.get("Sheen Tint").default_value = [...options.sheenTint, 1];
  }
  if (options.coat > 0) {
    shader.inputs.get("Coat Weight").default_value = options.coat;
    shader.inputs.get("Coat Roughness").default_value = options.coatRoughness;
  }
  if (options.emissive) {
    shader.inputs.get("Emission Color").default_value = [...options.emissive, 1];
    shader.inputs.get("Emission Strength").default_value = options.emissiveStrength;
  }
  return material;
}

const armorMaps = { normalImage: images.armorNormal, ormImage: images.armorOrm, metallic: 0.2, roughness: 0.55 };
const fabricMaps = { normalImage: images.fabricNormal, ormImage: images.fabricOrm, metallic: 0.03, roughness: 0.75 };
const suitWhite = makeMaterial("SuitWhite", { ...armorMaps, color: [0.8, 0.78, 0.72], colorImage: images.armorWhiteColor });
const suitArmorShadow = makeMaterial("SuitArmorShadow", { ...armorMaps, color: [0.34, 0.35, 0.33], colorImage: images.armorShadowColor });
const suitJoint = makeMaterial("SuitJoint", { ...fabricMaps, color: [0.035, 0.045, 0.048], colorImage: images.jointColor, sheen: 0.25, sheenTint: [0.1, 0.13, 0.14] });
const suitFabric = makeMaterial("SuitFabric", { ...fabricMaps, color: [0.56, 0.55, 0.5], colorImage: images.fabricColor, sheen: 0.4, sheenTint: [0.75, 0.74, 0.7] });
const suitBoot = makeMaterial("SuitBoot", { color: [0.018, 0.025, 0.027], metallic: 0, roughness: 0.6, colorImage: images.rubberColor, normalImage: images.rubberNormal, ormImage: images.rubberOrm });
const suitMetal = makeMaterial("SuitMetal", { color: [0.11, 0.135, 0.14], metallic: 1, roughness: 0.45, colorImage: images.steelColor, normalImage: images.steelNormal, ormImage: images.steelOrm });
const suitVisor = makeMaterial("SuitVisor", { color: [0.002, 0.007, 0.011], metallic: 0.9, roughness: 0.04, emissive: [0.004, 0.035, 0.05], emissiveStrength: 0.35, coat: 1, coatRoughness: 0.03 });
const suitAccent = makeMaterial("SuitAccent", { color: [0.05, 0.75, 1.0], metallic: 0.34, roughness: 0.34, emissive: [0.05, 0.75, 1.0], emissiveStrength: 0.9 });
const suitWarning = makeMaterial("SuitWarning", { color: [0.72, 0.38, 0.035], metallic: 0.28, roughness: 0.52, emissive: [0.5, 0.12, 0.01], emissiveStrength: 0.12 });
const suitRed = makeMaterial("SuitRed", { color: [0.35, 0.012, 0.008], metallic: 0.2, roughness: 0.42, emissive: [0.8, 0.015, 0.006], emissiveStrength: 0.6 });

// One texture tile covers this many meters on the mesh, per material family.
const TILE_METERS = new Map([
  [suitWhite, 0.6],
  [suitArmorShadow, 0.6],
  [suitJoint, 0.35],
  [suitFabric, 0.35],
  [suitBoot, 0.3],
  [suitMetal, 0.25],
  [suitVisor, 0.5],
  [suitAccent, 0.5],
  [suitWarning, 0.5],
  [suitRed, 0.5],
]);

const skinnedObjects = [];
const helmetObjects = [];

function selectOnly(object) {
  bpy.ops.object.select_all({ action: "DESELECT" });
  object.select_set(true);
  C.view_layer.objects.active = object;
}

function applyScale(object, scale) {
  object.scale = scale;
  selectOnly(object);
  bpy.ops.object.transform_apply({ location: false, rotation: false, scale: true });
}

function bakeTransform(object) {
  selectOnly(object);
  bpy.ops.object.transform_apply({ location: true, rotation: true, scale: true });
}

function smooth(object) {
  for (let index = 0; index < object.data.polygons.length; index += 1) {
    object.data.polygons[index].use_smooth = true;
  }
}

function empty(name, parent, location) {
  const object = D.objects.new(name, null);
  C.scene.collection.objects.link(object);
  object.parent = parent;
  object.location = location;
  return object;
}

function vertexGroup(object, name) {
  const existing = object.vertex_groups.get(name);
  if (existing) return existing;
  return object.vertex_groups.new({ name });
}

function bindRigid(object, bone) {
  const indices = [];
  for (let index = 0; index < object.data.vertices.length; index += 1) indices.push(index);
  vertexGroup(object, bone).add(indices, 1.0, "REPLACE");
}

function bindBlendZ(object, lowerBone, upperBone, lowerZ, upperZ) {
  const lowerGroup = vertexGroup(object, lowerBone);
  const upperGroup = vertexGroup(object, upperBone);
  for (let index = 0; index < object.data.vertices.length; index += 1) {
    const z = object.data.vertices[index].co.z;
    const upperWeight = clamp01((z - lowerZ) / Math.max(0.0001, upperZ - lowerZ));
    lowerGroup.add([index], 1 - upperWeight, "REPLACE");
    upperGroup.add([index], upperWeight, "REPLACE");
  }
}

function applyBinding(object, binding) {
  if (!binding) return;
  if (binding.type === "rigid") bindRigid(object, binding.bone);
  if (binding.type === "blendZ") bindBlendZ(object, binding.lowerBone, binding.upperBone, binding.lowerZ, binding.upperZ);
}

function finish(object, options) {
  object.name = options.name;
  if (options.rotation) object.rotation_euler = options.rotation;
  object.location = options.location;
  object.data.materials.append(options.material);
  if (options.bevelWidth > 0) {
    const bevel = object.modifiers.new("ArmorEdgeBevel", "BEVEL");
    bevel.width = options.bevelWidth;
    bevel.segments = options.bevelSegments ?? 3;
  }
  bakeTransform(object);
  if (options.parent) object.parent = options.parent;
  applyBinding(object, options.binding);
  if (options.binding) skinnedObjects.push(object);
  else helmetObjects.push(object);
  return object;
}

function rawSphere(location, scale, segments = 12, rings = 8) {
  bpy.ops.mesh.primitive_uv_sphere_add({ segments, ring_count: rings, radius: 1, location });
  const object = C.object;
  applyScale(object, scale);
  smooth(object);
  return object;
}

function joinRemesh(objects, name, material, binding, voxelSize) {
  bpy.ops.object.select_all({ action: "DESELECT" });
  for (const object of objects) object.select_set(true);
  C.view_layer.objects.active = objects[0];
  if (objects.length > 1) bpy.ops.object.join();
  const object = objects[0];
  object.name = name;
  const remesh = object.modifiers.new("voxelRemesh", "REMESH");
  remesh.mode = "VOXEL";
  remesh.voxel_size = voxelSize;
  const smoothing = object.modifiers.new("surfaceSmooth", "SMOOTH");
  smoothing.factor = 0.5;
  smoothing.iterations = 2;
  const decimate = object.modifiers.new("surfaceDecimate", "DECIMATE");
  decimate.ratio = 0.55;
  selectOnly(object);
  while (object.modifiers.length > 0) {
    bpy.ops.object.modifier_apply({ modifier: object.modifiers[0].name });
  }
  smooth(object);
  object.data.materials.append(material);
  applyBinding(object, binding);
  if (binding) skinnedObjects.push(object);
  return object;
}

function fingerPieces(baseX, baseY, baseZ, spread, lengths, curl, knuckleOffsets = null) {
  const pieces = [];
  for (let finger = 0; finger < lengths.length; finger += 1) {
    const y = baseY + spread[finger];
    let z = baseZ + (knuckleOffsets ? knuckleOffsets[finger] : 0);
    let x = baseX;
    const segmentCount = lengths[finger].length;
    for (let segment = 0; segment < segmentCount; segment += 1) {
      const [drop, radius] = lengths[finger][segment];
      z -= drop * 0.5;
      x += curl * (segment / Math.max(1, segmentCount - 1));
      pieces.push(rawSphere([x, y, z], [radius * 0.92, radius * 1.05, radius * 1.25]));
      z -= drop * 0.5;
    }
  }
  return pieces;
}

function rigid(bone) {
  return { type: "rigid", bone };
}

function blendZ(lowerBone, upperBone, lowerZ, upperZ) {
  return { type: "blendZ", lowerBone, upperBone, lowerZ, upperZ };
}

function box(name, material, location, dimensions, bevelWidth = 0.025, rotation = null, binding = null, parent = null) {
  bpy.ops.mesh.primitive_cube_add({ size: 1, location: [0, 0, 0] });
  const object = C.object;
  applyScale(object, dimensions);
  const safeBevel = Math.min(bevelWidth, Math.min(...dimensions) * 0.45);
  return finish(object, { name, material, location, bevelWidth: safeBevel, rotation, binding, parent });
}

function sphere(name, material, location, scale, segments = 18, rings = 12, binding = null, parent = null) {
  const effectiveSegments = binding ? Math.min(segments, 18) : segments;
  const effectiveRings = binding ? Math.min(rings, 10) : rings;
  bpy.ops.mesh.primitive_uv_sphere_add({
    segments: effectiveSegments,
    ring_count: effectiveRings,
    radius: 1,
    location: [0, 0, 0],
  });
  const object = C.object;
  applyScale(object, scale);
  smooth(object);
  return finish(object, { name, material, location, bevelWidth: 0, binding, parent });
}

function cylinder(name, material, location, radius, depth, vertices = 16, bevelWidth = 0.01, rotation = null, binding = null, parent = null, scale = null) {
  bpy.ops.mesh.primitive_cylinder_add({
    vertices,
    radius,
    depth,
    end_fill_type: "TRIFAN",
    location: [0, 0, 0],
  });
  const object = C.object;
  if (scale) applyScale(object, scale);
  const safeBevel = Math.min(bevelWidth, radius * 0.45, depth * 0.45);
  return finish(object, { name, material, location, bevelWidth: safeBevel, rotation, binding, parent });
}

function cone(name, material, location, radiusBottom, radiusTop, depth, vertices = 18, bevelWidth = 0.008, rotation = null, binding = null, parent = null, scale = null) {
  bpy.ops.mesh.primitive_cone_add({
    vertices,
    radius1: radiusBottom,
    radius2: radiusTop,
    depth,
    end_fill_type: "TRIFAN",
    location: [0, 0, 0],
  });
  const object = C.object;
  if (scale) applyScale(object, scale);
  const safeBevel = Math.min(bevelWidth, radiusBottom * 0.35, radiusTop * 0.35, depth * 0.35);
  smooth(object);
  return finish(object, { name, material, location, bevelWidth: safeBevel, rotation, binding, parent });
}

function torus(name, material, location, majorRadius, minorRadius, rotation = null, majorSegments = 20, minorSegments = 7, binding = null, parent = null, scale = null) {
  const effectiveMajorSegments = Math.min(majorSegments, majorRadius < 0.07 ? 12 : 16);
  const effectiveMinorSegments = Math.min(minorSegments, minorRadius <= 0.008 ? 4 : 5);
  bpy.ops.mesh.primitive_torus_add({
    major_radius: majorRadius,
    minor_radius: minorRadius,
    major_segments: effectiveMajorSegments,
    minor_segments: effectiveMinorSegments,
    location: [0, 0, 0],
  });
  const object = C.object;
  if (scale) applyScale(object, scale);
  smooth(object);
  return finish(object, { name, material, location, bevelWidth: 0, rotation, binding, parent });
}


function taperVerticalProfile(object, centerX, centerY, centerZ, halfHeight, profile) {
  for (const vertex of object.data.vertices) {
    const z = Math.max(-1, Math.min(1, (vertex.co.z - centerZ) / halfHeight));
    const factor = profile(z);
    vertex.co.x = centerX + (vertex.co.x - centerX) * factor;
    vertex.co.y = centerY + (vertex.co.y - centerY) * factor;
  }
}

function cylinderBetween(name, material, start, end, radius, vertices = 10, binding = null, parent = null) {
  const dx = end[0] - start[0];
  const dy = end[1] - start[1];
  const dz = end[2] - start[2];
  const length = Math.sqrt(dx * dx + dy * dy + dz * dz);
  bpy.ops.mesh.primitive_cylinder_add({
    vertices,
    radius,
    depth: length,
    end_fill_type: "TRIFAN",
    location: [0, 0, 0],
  });
  const object = C.object;
  object.rotation_mode = "QUATERNION";
  object.rotation_quaternion = Vector([dx, dy, dz]).to_track_quat("Z", "Y");
  return finish(object, {
    name,
    material,
    location: [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2, (start[2] + end[2]) / 2],
    bevelWidth: Math.min(0.004, radius * 0.25),
    binding,
    parent,
  });
}

function applyObjectModifiers(object) {
  selectOnly(object);
  while (object.modifiers.length > 0) {
    bpy.ops.object.modifier_apply({ modifier: object.modifiers[0].name });
  }
}

function consolidateByMaterial(objects, prefix) {
  const groups = new Map();
  for (const object of objects) {
    applyObjectModifiers(object);
    const material = object.data.materials[0];
    const key = material ? material.name : "NoMaterial";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(object);
  }

  const consolidated = [];
  for (const [key, members] of groups) {
    bpy.ops.object.select_all({ action: "DESELECT" });
    for (const object of members) object.select_set(true);
    const active = members[0];
    C.view_layer.objects.active = active;
    if (members.length > 1) bpy.ops.object.join();
    active.name = `${prefix}${key}`;
    consolidated.push(active);
  }
  return consolidated;
}

function createArmature(parent) {
  const armatureData = bpy.data.armatures.new("PlayerSuitArmatureData");
  const armature = D.objects.new("SuitArmature", armatureData);
  C.scene.collection.objects.link(armature);
  armature.parent = parent;
  selectOnly(armature);
  bpy.ops.object.mode_set({ mode: "EDIT" });
  const bones = new Map();
  const addBone = (name, parentName, head, tail) => {
    const bone = armature.data.edit_bones.new(name);
    bone.head = head;
    bone.tail = tail;
    if (parentName) bone.parent = bones.get(parentName);
    bones.set(name, bone);
  };

  addBone("HipsBone", null, [0, 0, 0.88], [0, 0, 1.01]);
  addBone("SpineBone", "HipsBone", [0, 0, 1.01], [0, 0, 1.17]);
  addBone("ChestBone", "SpineBone", [0, 0, 1.17], [0, 0, 1.39]);
  addBone("NeckBone", "ChestBone", [0, 0, 1.39], [0, 0, 1.5]);
  addBone("HeadBone", "NeckBone", [0, 0, 1.5], [0, 0, 1.72]);

  for (const [side, prefix] of [[-1, "Left"], [1, "Right"]]) {
    addBone(`${prefix}UpperArmBone`, "ChestBone", [side * 0.25, 0, 1.37], [side * 0.3, 0, 1.1]);
    addBone(`${prefix}ForearmBone`, `${prefix}UpperArmBone`, [side * 0.3, 0, 1.1], [side * 0.325, 0, 0.84]);
    addBone(`${prefix}HandBone`, `${prefix}ForearmBone`, [side * 0.325, 0, 0.84], [side * 0.335, 0, 0.69]);
    addBone(`${prefix}UpperLegBone`, "HipsBone", [side * 0.105, 0, 0.88], [side * 0.11, 0, 0.5]);
    addBone(`${prefix}LowerLegBone`, `${prefix}UpperLegBone`, [side * 0.11, 0, 0.5], [side * 0.115, 0, 0.15]);
    addBone(`${prefix}FootBone`, `${prefix}LowerLegBone`, [side * 0.115, 0, 0.15], [side * 0.115, 0, 0.04]);
  }

  bpy.ops.object.mode_set({ mode: "OBJECT" });
  return armature;
}

const root = empty("PlayerSuitRoot", null, [0, 0, 0]);
const armature = createArmature(root);
const helmetAssembly = empty("HelmetAssembly", root, [0, 0, 0]);

const pelvisPieces = [
  rawSphere([0, -0.005, 0.86], [0.19, 0.135, 0.15], 20, 12),
  rawSphere([-0.078, -0.098, 0.815], [0.092, 0.068, 0.098], 16, 10),
  rawSphere([0.078, -0.098, 0.815], [0.092, 0.068, 0.098], 16, 10),
];
joinRemesh(pelvisPieces, "PelvisPressureMass", suitFabric, rigid("HipsBone"), 0.008);
cone("LowerTorsoPressureSuit", suitFabric, [0, -0.005, 1.02], 0.175, 0.212, 0.34, 22, 0.008, null, blendZ("HipsBone", "SpineBone", 0.86, 1.17), null, [1.05, 0.74, 1]);
cone("UpperTorsoPressureSuit", suitFabric, [0, -0.01, 1.27], 0.2, 0.245, 0.32, 22, 0.008, null, blendZ("SpineBone", "ChestBone", 1.12, 1.4), null, [1.08, 0.72, 1]);
for (const [z, radius] of [[0.9, 0.185], [0.965, 0.192], [1.03, 0.2], [1.095, 0.207]]) {
  torus("TorsoFlexRib", suitJoint, [0, -0.002, z], radius, 0.007, null, 24, 7, blendZ("HipsBone", "SpineBone", 0.86, 1.17), null, [1.08, 0.74, 1]);
}

box("PelvisArmorBelt", suitWhite, [0, 0.015, 0.86], [0.35, 0.25, 0.12], 0.04, null, rigid("HipsBone"));
box("WaistBeltFront", suitBoot, [0, 0.145, 0.86], [0.39, 0.045, 0.07], 0.012, null, rigid("HipsBone"));
box("WaistBeltBack", suitBoot, [0, -0.145, 0.86], [0.39, 0.045, 0.07], 0.012, null, rigid("HipsBone"));
box("WaistBuckle", suitMetal, [0, 0.176, 0.865], [0.085, 0.024, 0.052], 0.007, null, rigid("HipsBone"));
box("WaistWarningTag", suitWarning, [0.105, 0.176, 0.852], [0.045, 0.012, 0.034], 0.004, null, rigid("HipsBone"));
for (const side of [-1, 1]) {
  box("HipArmorPlate", suitWhite, [side * 0.205, 0.025, 0.83], [0.115, 0.17, 0.14], 0.025, [0.03, side * 0.08, side * 0.04], rigid("HipsBone"));
  box("HipPouch", suitArmorShadow, [side * 0.245, 0.08, 0.81], [0.08, 0.075, 0.105], 0.014, null, rigid("HipsBone"));
  cylinder("HipPouchCap", suitMetal, [side * 0.245, 0.123, 0.84], 0.026, 0.018, 12, 0.003, [Math.PI / 2, 0, 0], rigid("HipsBone"));
}

box("AbdomenLowerPlate", suitWhite, [0, 0.112, 0.97], [0.262, 0.055, 0.105], 0.022, [-0.05, 0, 0], rigid("SpineBone"));
box("AbdomenMiddlePlate", suitWhite, [0, 0.124, 1.06], [0.29, 0.058, 0.105], 0.022, [-0.025, 0, 0], rigid("SpineBone"));
box("AbdomenUpperPlate", suitWhite, [0, 0.138, 1.15], [0.325, 0.06, 0.11], 0.022, [0.01, 0, 0], rigid("ChestBone"));
const chestCuirass = sphere("ChestCuirass", suitWhite, [0, 0.035, 1.27], [0.245, 0.15, 0.19], 24, 14, rigid("ChestBone"));
taperVerticalProfile(chestCuirass, 0, 0.035, 1.27, 0.19, (z) => 0.88 + z * 0.17);
for (const side of [-1, 1]) {
  box("ChestSideArmor", suitArmorShadow, [side * 0.205, 0.08, 1.22], [0.075, 0.13, 0.22], 0.02, [0.02, side * 0.1, side * 0.03], rigid("ChestBone"));
  sphere("ClaviclePlate", suitWhite, [side * 0.135, 0.143, 1.405], [0.096, 0.025, 0.026], 16, 8, rigid("ChestBone"));
  cylinder("ShoulderHarnessBuckle", suitMetal, [side * 0.165, 0.166, 1.36], 0.024, 0.02, 12, 0.003, [Math.PI / 2, 0, 0], rigid("ChestBone"));
  box("TorsoHarnessStrap", suitBoot, [side * 0.125, 0.171, 1.2], [0.042, 0.018, 0.32], 0.005, [0.02, side * 0.05, side * 0.02], rigid("ChestBone"));
}

box("ChestAccentStripe", suitAccent, [0, 0.19, 1.19], [0.026, 0.014, 0.36], 0.004, null, rigid("ChestBone"));
box("ChestAccentBar", suitAccent, [0, 0.188, 1.395], [0.17, 0.014, 0.024], 0.004, null, rigid("ChestBone"));
box("ChestControlPanel", suitMetal, [-0.126, 0.191, 1.25], [0.098, 0.019, 0.083], 0.007, null, rigid("ChestBone"));
box("ChestControlScreen", suitVisor, [-0.143, 0.203, 1.262], [0.044, 0.007, 0.031], 0.003, null, rigid("ChestBone"));
box("ChestControlLightA", suitAccent, [-0.102, 0.204, 1.27], [0.014, 0.006, 0.014], 0.002, null, rigid("ChestBone"));
box("ChestControlLightB", suitWarning, [-0.102, 0.204, 1.244], [0.012, 0.006, 0.012], 0.002, null, rigid("ChestBone"));
box("ChestControlLightC", suitRed, [-0.145, 0.204, 1.235], [0.01, 0.006, 0.01], 0.002, null, rigid("ChestBone"));
for (const x of [-0.062, 0.062]) {
  cylinder("ChestHoseSocket", suitMetal, [x, 0.17, 1.38], 0.023, 0.032, 12, 0.004, [Math.PI / 2, 0, 0], rigid("ChestBone"));
}
cylinderBetween("ChestHoseLeft", suitJoint, [-0.062, 0.165, 1.37], [-0.17, -0.12, 1.3], 0.015, 10, rigid("ChestBone"));
cylinderBetween("ChestHoseRight", suitJoint, [0.062, 0.165, 1.37], [0.17, -0.12, 1.3], 0.015, 10, rigid("ChestBone"));
for (const side of [-1, 1]) {
  const hoseBinding = blendZ("ChestBone", "HeadBone", 1.36, 1.57);
  const hosePoints = [
    [side * 0.055, 0.17, 1.565],
    [side * 0.07, 0.13, 1.5],
    [side * 0.07, 0.135, 1.43],
    [side * 0.05, 0.17, 1.365],
  ];
  for (let index = 0; index < hosePoints.length - 1; index += 1) {
    cylinderBetween("HelmetRespiratorHose", suitJoint, hosePoints[index], hosePoints[index + 1], 0.0075, 10, hoseBinding);
  }
  sphere("HelmetHoseCoupling", suitMetal, hosePoints[0], [0.022, 0.022, 0.022], 12, 8, rigid("HeadBone"));
  sphere("ChestHoseCoupling", suitMetal, hosePoints[3], [0.02, 0.02, 0.02], 12, 8, rigid("ChestBone"));
}

box("BackpackMainShell", suitArmorShadow, [0, -0.19, 1.2], [0.32, 0.16, 0.43], 0.055, [0.015, 0, 0], rigid("ChestBone"));
box("BackpackCenterSpine", suitMetal, [0, -0.287, 1.2], [0.055, 0.03, 0.36], 0.009, null, rigid("ChestBone"));
box("BackpackTopCap", suitMetal, [0, -0.195, 1.43], [0.26, 0.13, 0.052], 0.015, null, rigid("ChestBone"));
box("BackpackBottomCap", suitBoot, [0, -0.19, 0.975], [0.28, 0.13, 0.05], 0.014, null, rigid("SpineBone"));
for (const x of [-0.095, 0.095]) {
  cylinder("BackpackCanister", suitWhite, [x, -0.302, 1.2], 0.047, 0.32, 16, 0.006, null, rigid("ChestBone"));
  torus("BackpackCanisterBandUpper", suitMetal, [x, -0.302, 1.315], 0.048, 0.007, null, 18, 6, rigid("ChestBone"));
  torus("BackpackCanisterBandLower", suitMetal, [x, -0.302, 1.085], 0.048, 0.007, null, 18, 6, rigid("ChestBone"));
  cylinder("BackpackValve", suitMetal, [x, -0.302, 1.38], 0.022, 0.036, 12, 0.003, null, rigid("ChestBone"));
  box("BackpackLamp", suitAccent, [x, -0.327, 1.36], [0.034, 0.012, 0.034], 0.004, null, rigid("ChestBone"));
}
box("BackpackWarningStripe", suitWarning, [0, -0.333, 1.02], [0.16, 0.01, 0.028], 0.003, null, rigid("SpineBone"));

cylinder("NeckPressureSeal", suitJoint, [0, 0, 1.47], 0.105, 0.14, 20, 0.008, null, blendZ("ChestBone", "HeadBone", 1.4, 1.54));
torus("NeckPressureRing", suitMetal, [0, 0, 1.505], 0.104, 0.014, null, 22, 7, rigid("NeckBone"));

for (const [side, prefix] of [[-1, "Left"], [1, "Right"]]) {
  const upper = `${prefix}UpperArmBone`;
  const fore = `${prefix}ForearmBone`;
  const hand = `${prefix}HandBone`;
  sphere(`${prefix}ShoulderBell`, suitWhite, [side * 0.26, 0.002, 1.362], [0.112, 0.101, 0.064], 20, 12, rigid(upper));
  sphere(`${prefix}ShoulderOuterShell`, suitArmorShadow, [side * 0.291, 0.0, 1.352], [0.083, 0.097, 0.045], 18, 10, rigid(upper));
  box(`${prefix}ShoulderAccent`, suitAccent, [side * 0.282, 0.088, 1.355], [0.032, 0.014, 0.066], 0.004, null, rigid(upper));

  const upperArmPieces = [
    rawSphere([side * 0.262, 0, 1.33], [0.088, 0.078, 0.082]),
    rawSphere([side * 0.288, 0.008, 1.22], [0.076, 0.068, 0.1]),
    rawSphere([side * 0.298, 0, 1.13], [0.063, 0.058, 0.07]),
  ];
  joinRemesh(upperArmPieces, `${prefix}UpperArmArmor`, suitWhite, rigid(upper), 0.01);
  const upperArmOuterPlate = box(`${prefix}UpperArmOuterPlate`, suitArmorShadow, [side * 0.355, 0.006, 1.22], [0.04, 0.095, 0.18], 0.009, [0, 0, side * 0.03], rigid(upper));
  taperVerticalProfile(upperArmOuterPlate, side * 0.355, 0.006, 1.22, 0.09, (z) => 0.9 + z * 0.12);
  torus(`${prefix}UpperArmRingTop`, suitMetal, [side * 0.275, 0, 1.325], 0.095, 0.008, null, 18, 6, rigid(upper), null, [1, 0.86, 1]);

  sphere(`${prefix}ElbowBellows`, suitJoint, [side * 0.3, 0, 1.095], [0.069, 0.064, 0.071], 16, 10, blendZ(fore, upper, 1.055, 1.135));
  for (const z of [1.065, 1.095, 1.125]) {
    torus(`${prefix}ElbowFlexRib`, suitBoot, [side * 0.3, 0, z], 0.066, 0.006, null, 16, 6, blendZ(fore, upper, 1.055, 1.135), null, [1, 0.9, 1]);
  }

  const forearmPieces = [
    rawSphere([side * 0.303, 0, 1.06], [0.068, 0.062, 0.07]),
    rawSphere([side * 0.312, 0.005, 0.98], [0.066, 0.058, 0.085]),
    rawSphere([side * 0.321, 0, 0.88], [0.052, 0.046, 0.06]),
  ];
  joinRemesh(forearmPieces, `${prefix}ForearmBracer`, suitWhite, rigid(fore), 0.01);
  const forearmOuterPlate = box(`${prefix}ForearmOuterPlate`, suitArmorShadow, [side * 0.374, 0.003, 0.97], [0.034, 0.088, 0.17], 0.008, null, rigid(fore));
  taperVerticalProfile(forearmOuterPlate, side * 0.374, 0.003, 0.97, 0.085, (z) => 0.82 + z * 0.13);
  box(`${prefix}ForearmAccentStrip`, suitAccent, [side * 0.315, 0.066, 0.97], [0.022, 0.01, 0.145], 0.003, null, rigid(fore));
  torus(`${prefix}WristPressureRing`, suitMetal, [side * 0.324, 0, 0.85], 0.058, 0.007, null, 18, 6, blendZ(fore, hand, 0.82, 0.88), null, [1, 0.86, 1]);
  box(`${prefix}WristAccent`, suitAccent, [side * 0.324, 0.052, 0.85], [0.025, 0.009, 0.025], 0.003, null, rigid(hand));

  const glovePieces = [
    rawSphere([side * 0.323, 0.001, 0.862], [0.058, 0.052, 0.048]),
    rawSphere([side * 0.327, 0.002, 0.828], [0.054, 0.048, 0.046]),
    rawSphere([side * 0.33, 0.008, 0.778], [0.04, 0.056, 0.062]),
    rawSphere([side * 0.33, 0.012, 0.742], [0.042, 0.058, 0.036]),
    rawSphere([side * 0.33, -0.01, 0.778], [0.036, 0.048, 0.055]),
    ...fingerPieces(
      side * 0.333,
      0.012,
      0.728,
      [0.034, 0.012, -0.011, -0.033],
      [
        [[0.028, 0.015], [0.023, 0.0135], [0.018, 0.0115]],
        [[0.031, 0.0155], [0.026, 0.014], [0.02, 0.012]],
        [[0.028, 0.015], [0.023, 0.0135], [0.018, 0.0115]],
        [[0.021, 0.013], [0.017, 0.0115], [0.013, 0.01]],
      ],
      -side * 0.017,
      [0, 0.008, 0.002, -0.012],
    ),
    rawSphere([side * 0.336, 0.045, 0.772], [0.017, 0.02, 0.028]),
    rawSphere([side * 0.34, 0.06, 0.745], [0.015, 0.018, 0.024]),
    rawSphere([side * 0.344, 0.07, 0.72], [0.013, 0.015, 0.019]),
  ];
  joinRemesh(glovePieces, `${prefix}GloveBody`, suitJoint, rigid(hand), 0.004);
  box(`${prefix}GloveBackPlate`, suitBoot, [side * 0.372, 0.008, 0.78], [0.025, 0.09, 0.075], 0.012, null, rigid(hand));
}

for (const [side, prefix] of [[-1, "Left"], [1, "Right"]]) {
  const upper = `${prefix}UpperLegBone`;
  const lower = `${prefix}LowerLegBone`;
  const foot = `${prefix}FootBone`;
  const thighPieces = [
    rawSphere([side * 0.108, 0, 0.82], [0.105, 0.09, 0.11]),
    rawSphere([side * 0.108, 0.02, 0.7], [0.095, 0.085, 0.13]),
    rawSphere([side * 0.11, 0, 0.56], [0.078, 0.07, 0.09]),
  ];
  joinRemesh(thighPieces, `${prefix}ThighArmor`, suitWhite, rigid(upper), 0.01);
  const thighFrontPlate = box(`${prefix}ThighFrontPlate`, suitArmorShadow, [side * 0.108, 0.1, 0.7], [0.112, 0.028, 0.218], 0.011, [0.02, 0, 0], rigid(upper));
  taperVerticalProfile(thighFrontPlate, side * 0.108, 0.083, 0.7, 0.109, (z) => 0.86 + z * 0.16);
  box(`${prefix}ThighAccentStrip`, suitAccent, [side * 0.108, 0.117, 0.7], [0.026, 0.009, 0.17], 0.003, null, rigid(upper));
  torus(`${prefix}ThighRingUpper`, suitMetal, [side * 0.107, 0, 0.84], 0.115, 0.008, null, 18, 6, rigid(upper), null, [1, 0.86, 1]);

  sphere(`${prefix}KneeBellows`, suitJoint, [side * 0.11, 0, 0.5], [0.077, 0.071, 0.078], 17, 10, blendZ(lower, upper, 0.455, 0.545));
  for (const z of [0.468, 0.5, 0.532]) {
    torus(`${prefix}KneeFlexRib`, suitBoot, [side * 0.11, 0, z], 0.073, 0.006, null, 17, 6, blendZ(lower, upper, 0.455, 0.545), null, [1, 0.9, 1]);
  }
  box(`${prefix}KneePad`, suitArmorShadow, [side * 0.11, 0.066, 0.505], [0.098, 0.034, 0.074], 0.017, [0.08, 0, 0], rigid(lower));
  box(`${prefix}KneePadAccent`, suitAccent, [side * 0.11, 0.092, 0.515], [0.028, 0.009, 0.052], 0.003, null, rigid(lower));

  const shinPieces = [
    rawSphere([side * 0.113, -0.015, 0.42], [0.078, 0.075, 0.1]),
    rawSphere([side * 0.113, 0.005, 0.3], [0.062, 0.058, 0.09]),
    rawSphere([side * 0.115, 0, 0.19], [0.052, 0.05, 0.06]),
  ];
  joinRemesh(shinPieces, `${prefix}ShinArmor`, suitWhite, rigid(lower), 0.01);
  const shinFrontPlate = box(`${prefix}ShinFrontPlate`, suitArmorShadow, [side * 0.113, 0.073, 0.33], [0.096, 0.028, 0.214], 0.011, [0.025, 0, 0], rigid(lower));
  taperVerticalProfile(shinFrontPlate, side * 0.113, 0.073, 0.33, 0.107, (z) => {
    const t = (z + 1) * 0.5;
    return 0.66 + t * 1.08 - t * t * 0.82;
  });
  box(`${prefix}ShinAccent`, suitAccent, [side * 0.113, 0.09, 0.33], [0.026, 0.009, 0.17], 0.003, null, rigid(lower));
  torus(`${prefix}AnklePressureRing`, suitMetal, [side * 0.115, 0, 0.16], 0.065, 0.007, null, 18, 6, blendZ(lower, foot, 0.13, 0.19), null, [1, 0.86, 1]);

  const bootPieces = [
    rawSphere([side * 0.115, -0.052, 0.082], [0.064, 0.072, 0.072]),
    rawSphere([side * 0.115, -0.025, 0.122], [0.056, 0.062, 0.072]),
    rawSphere([side * 0.115, 0.025, 0.075], [0.066, 0.08, 0.058]),
    rawSphere([side * 0.115, 0.1, 0.068], [0.07, 0.07, 0.052]),
    rawSphere([side * 0.115, 0.152, 0.062], [0.06, 0.045, 0.046]),
  ];
  joinRemesh(bootPieces, `${prefix}BootBody`, suitBoot, rigid(foot), 0.009);
  sphere(`${prefix}BootToeCap`, suitMetal, [side * 0.115, 0.142, 0.086], [0.064, 0.055, 0.026], 16, 8, rigid(foot));
  box(`${prefix}BootSole`, suitJoint, [side * 0.115, 0.04, 0.027], [0.142, 0.235, 0.032], 0.009, null, rigid(foot));
  for (const y of [-0.05, 0.045, 0.14]) {
    box(`${prefix}BootTread`, suitMetal, [side * 0.115, y, 0.006], [0.14, 0.036, 0.014], 0.003, null, rigid(foot));
  }
}

for (const [side, prefix] of [[-1, "Left"], [1, "Right"]]) {
  const foot = `${prefix}FootBone`;
  box(`${prefix}BootRetentionStrap`, suitMetal, [side * 0.115, 0.055, 0.125], [0.145, 0.028, 0.018], 0.004, null, rigid(foot));
}
box("RightThighUtilityPouch", suitArmorShadow, [0.185, 0.035, 0.69], [0.055, 0.075, 0.13], 0.012, [0.02, -0.06, -0.03], rigid("RightUpperLegBone"));
box("RightThighPouchFlap", suitBoot, [0.19, 0.078, 0.725], [0.06, 0.018, 0.055], 0.006, null, rigid("RightUpperLegBone"));
cylinder("RightThighPouchSnap", suitMetal, [0.19, 0.09, 0.725], 0.012, 0.009, 10, 0.002, [Math.PI / 2, 0, 0], rigid("RightUpperLegBone"));
box("LeftShinToolSheath", suitBoot, [-0.17, 0.018, 0.32], [0.034, 0.052, 0.17], 0.007, [0.02, 0, 0.03], rigid("LeftLowerLegBone"));
box("LeftShinToolHandle", suitWarning, [-0.172, 0.04, 0.415], [0.026, 0.025, 0.045], 0.005, null, rigid("LeftLowerLegBone"));
cylinderBetween("BackpackServiceCable", suitJoint, [-0.13, -0.27, 1.36], [-0.27, -0.02, 1.33], 0.009, 8, rigid("ChestBone"));
cylinderBetween("BackpackWaistCable", suitJoint, [0.12, -0.27, 1.03], [0.22, -0.03, 0.91], 0.008, 8, rigid("SpineBone"));

sphere("HelmetShell", suitWhite, [0, 0.005, 1.65], [0.207, 0.196, 0.219], 30, 18, null, helmetAssembly);
torus("HelmetLowerRim", suitMetal, [0, 0.002, 1.535], 0.177, 0.018, null, 26, 8, null, helmetAssembly);
sphere("VisorFrameBulge", suitJoint, [0, 0.16, 1.66], [0.165, 0.055, 0.105], 24, 14, null, helmetAssembly);
sphere("Visor", suitVisor, [0, 0.192, 1.662], [0.139, 0.031, 0.078], 24, 14, null, helmetAssembly);
box("VisorAccentSlit", suitAccent, [0, 0.218, 1.69], [0.16, 0.006, 0.011], 0.002, null, null, helmetAssembly);
box("HelmetBrowPlate", suitWhite, [0, 0.164, 1.755], [0.21, 0.04, 0.045], 0.013, [0.08, 0, 0], null, helmetAssembly);
for (const side of [-1, 1]) {
  box("HelmetCheekPlate", suitWhite, [side * 0.105, 0.15, 1.59], [0.078, 0.043, 0.082], 0.014, [side * 0.04, side * 0.12, 0], null, helmetAssembly);
  cylinder("HelmetEarPod", suitArmorShadow, [side * 0.196, 0.0, 1.65], 0.047, 0.032, 18, 0.005, [0, Math.PI / 2, 0], null, helmetAssembly);
  cylinder("HelmetEarPodCap", suitMetal, [side * 0.215, 0.0, 1.65], 0.03, 0.012, 16, 0.003, [0, Math.PI / 2, 0], null, helmetAssembly);
  sphere("HelmetLamp", suitAccent, [side * 0.177, 0.035, 1.695], [0.023, 0.023, 0.023], 12, 7, null, helmetAssembly);
}
box("RespiratorHousing", suitJoint, [0, 0.16, 1.565], [0.135, 0.052, 0.061], 0.015, null, null, helmetAssembly);
box("RespiratorGrille", suitBoot, [0, 0.19, 1.565], [0.09, 0.012, 0.027], 0.004, null, null, helmetAssembly);
for (const x of [-0.03, 0, 0.03]) {
  box("RespiratorGrilleSlat", suitMetal, [x, 0.198, 1.565], [0.008, 0.005, 0.03], 0.001, null, null, helmetAssembly);
}
box("HelmetAccentStripeCenter", suitAccent, [0, 0.005, 1.865], [0.043, 0.23, 0.02], 0.005, [0.03, 0, 0], null, helmetAssembly);
for (const y of [-0.072, 0.015, 0.1]) {
  box("HelmetCrownPlate", suitArmorShadow, [0, y, 1.835 - Math.abs(y) * 0.12], [0.13, 0.058, 0.026], 0.007, [0.08, 0, 0], null, helmetAssembly);
}
box("HelmetCommsModule", suitMetal, [-0.145, -0.155, 1.74], [0.052, 0.034, 0.075], 0.009, [0.1, 0, 0.08], null, helmetAssembly);
box("HelmetCommsLamp", suitAccent, [-0.145, -0.176, 1.755], [0.018, 0.008, 0.018], 0.003, null, null, helmetAssembly);

function scaleVerticesAround(objects, center, scale) {
  for (const object of objects) {
    for (const vertex of object.data.vertices) {
      vertex.co.x = center[0] + (vertex.co.x - center[0]) * scale[0];
      vertex.co.y = center[1] + (vertex.co.y - center[1]) * scale[1];
      vertex.co.z = center[2] + (vertex.co.z - center[2]) * scale[2];
    }
  }
}

function loopUvArea(mesh, polygon) {
  const uv = mesh.uv_layers.active.data;
  const loops = polygon.loop_indices;
  const origin = uv[loops[0]].uv;
  let area = 0;
  for (let index = 1; index < loops.length - 1; index += 1) {
    const a = uv[loops[index]].uv;
    const b = uv[loops[index + 1]].uv;
    area += Math.abs((a[0] - origin[0]) * (b[1] - origin[1]) - (a[1] - origin[1]) * (b[0] - origin[0])) / 2;
  }
  return area;
}

function unwrapToDensity(object, metersPerTile) {
  const mesh = object.data;
  if (!mesh.uv_layers.active) mesh.uv_layers.new({ name: "UVMap" });
  selectOnly(object);
  bpy.ops.object.mode_set({ mode: "EDIT" });
  bpy.ops.mesh.select_all({ action: "SELECT" });
  bpy.ops.uv.smart_project({ angle_limit: 1.1519, island_margin: 0.002, scale_to_bounds: false });
  bpy.ops.object.mode_set({ mode: "OBJECT" });
  const uv = mesh.uv_layers.active.data;
  let meshArea = 0;
  let uvArea = 0;
  for (const polygon of mesh.polygons) {
    meshArea += polygon.area;
    uvArea += loopUvArea(mesh, polygon);
  }
  const scale = Math.sqrt(meshArea / Math.max(uvArea, 1e-12)) / metersPerTile;
  for (const loop of uv) {
    loop.uv[0] *= scale;
    loop.uv[1] *= scale;
  }
  return scale;
}

function smoothWithSharpEdges(object, angleLimit) {
  const mesh = object.data;
  const edgeKey = (a, b) => (a < b ? `${a}:${b}` : `${b}:${a}`);
  const normalsByEdge = new Map();
  for (const polygon of mesh.polygons) {
    polygon.use_smooth = true;
    for (const [a, b] of polygon.edge_keys) {
      const key = edgeKey(a, b);
      const normals = normalsByEdge.get(key) ?? [];
      normals.push(polygon.normal);
      normalsByEdge.set(key, normals);
    }
  }
  for (const edge of mesh.edges) {
    const [a, b] = edge.vertices;
    const normals = normalsByEdge.get(edgeKey(a, b));
    if (normals?.length === 2 && Math.acos(Math.min(1, normals[0].dot(normals[1]))) > angleLimit) edge.use_edge_sharp = true;
  }
}

const bodyMeshes = consolidateByMaterial(skinnedObjects, "SuitBody");
for (const mesh of bodyMeshes) {
  mesh.parent = armature;
  const deform = mesh.modifiers.new("SuitArmatureDeform", "ARMATURE");
  deform.object = armature;
  deform.use_vertex_groups = true;
}
scaleVerticesAround(helmetObjects, [0, 0, 1.65], [0.88, 0.88, 0.9]);
const helmetMeshes = consolidateByMaterial(helmetObjects, "Helmet");
for (const mesh of helmetMeshes) mesh.parent = helmetAssembly;

const uvScales = [];
for (const mesh of [...bodyMeshes, ...helmetMeshes]) {
  uvScales.push(unwrapToDensity(mesh, TILE_METERS.get(mesh.data.materials[0]) ?? 0.5));
  smoothWithSharpEdges(mesh, (30 * Math.PI) / 180);
}

await ba.session.save({ path: params.blendOutput });
const exported = await ba.export.glb({ path: params.output });
return {
  objects: exported.objects,
  triangles: exported.triangles,
  vertices: exported.vertices,
  bytes: exported.bytes,
  nonManifoldEdges: exported.non_manifold_edges,
  degenerateTriangles: exported.degenerate_tris,
  bodyMeshes: bodyMeshes.length,
  helmetMeshes: helmetMeshes.length,
  textures: Object.keys(images).length,
  uvScaleMin: Math.min(...uvScales),
  uvScaleMax: Math.max(...uvScales),
};
