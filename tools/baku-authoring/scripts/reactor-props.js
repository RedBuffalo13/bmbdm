function makeMaterial(name, color, metallic, roughness, emissive = null, emissiveStrength = 0) {
  const material = D.materials.new(name);
  material.use_nodes = true;
  const shader = material.node_tree.nodes.get("Principled BSDF");
  shader.inputs.get("Base Color").default_value = [...color, 1];
  shader.inputs.get("Metallic").default_value = metallic;
  shader.inputs.get("Roughness").default_value = roughness;
  if (emissive) {
    const emissionInput = shader.inputs.get("Emission Color") ?? shader.inputs.get("Emission");
    const strengthInput = shader.inputs.get("Emission Strength");
    if (emissionInput) emissionInput.default_value = [...emissive, 1];
    if (strengthInput) strengthInput.default_value = emissiveStrength;
  }
  return material;
}

const cargoPaint = makeMaterial("CargoPaint", [0.34, 0.22, 0.11], 0.32, 0.68);
const cargoFrame = makeMaterial("CargoFrame", [0.055, 0.07, 0.072], 0.72, 0.48);
const cargoHazard = makeMaterial("CargoHazard", [0.72, 0.47, 0.045], 0.28, 0.58);
const cargoLabel = makeMaterial("CargoLabel", [0.56, 0.61, 0.54], 0.12, 0.76);
const organicFlesh = makeMaterial("OrganicFlesh", [0.11, 0.34, 0.17], 0.0, 0.5);
const organicDark = makeMaterial("OrganicDark", [0.025, 0.09, 0.04], 0.0, 0.74);
const organicGlow = makeMaterial("OrganicGlow", [0.32, 0.78, 0.25], 0.0, 0.28, [0.18, 0.9, 0.2], 0.8);
const chargeBody = makeMaterial("ChargeBody", [0.035, 0.05, 0.055], 0.82, 0.32);
const chargeFrame = makeMaterial("ChargeFrame", [0.12, 0.16, 0.16], 0.78, 0.38);
const chargeGlow = makeMaterial("ChargeGlow", [0.04, 0.8, 0.9], 0.18, 0.28, [0.02, 0.9, 1.0], 1.8);

function empty(name, parent, location) {
  const object = D.objects.new(name, null);
  C.scene.collection.objects.link(object);
  object.parent = parent;
  object.location = location;
  return object;
}

function applyScale(object, scale) {
  object.scale = scale;
  bpy.ops.object.transform_apply({ location: false, rotation: false, scale: true });
}

function smooth(object) {
  for (let index = 0; index < object.data.polygons.length; index += 1) {
    object.data.polygons[index].use_smooth = true;
  }
}

function finish(object, name, material, parent, location, bevelWidth = 0, rotation = null) {
  object.name = name;
  object.parent = parent;
  object.location = location;
  if (rotation) object.rotation_euler = rotation;
  object.data.materials.append(material);
  if (bevelWidth > 0) {
    const bevel = object.modifiers.new("EdgeBevel", "BEVEL");
    bevel.width = bevelWidth;
    bevel.segments = 2;
  }
  return object;
}

function box(name, material, parent, location, dimensions, bevelWidth = 0.018, rotation = null) {
  bpy.ops.mesh.primitive_cube_add({ size: 1, location: [0, 0, 0] });
  const object = C.object;
  applyScale(object, dimensions);
  return finish(object, name, material, parent, location, bevelWidth, rotation);
}

function sphere(name, material, parent, location, scale, segments = 14, rings = 9) {
  bpy.ops.mesh.primitive_uv_sphere_add({
    segments,
    ring_count: rings,
    radius: 1,
    location: [0, 0, 0],
  });
  const object = C.object;
  applyScale(object, scale);
  smooth(object);
  return finish(object, name, material, parent, location);
}

function deformOrganic(object, seed, amount) {
  for (const vertex of object.data.vertices) {
    const co = vertex.co;
    const wave =
      Math.sin(co.x * 6.1 + seed) +
      Math.sin(co.y * 7.4 + seed * 1.7) +
      Math.sin(co.z * 5.3 + seed * 2.3);
    const scale = 1 + (wave / 3) * amount;
    co.x *= scale;
    co.y *= scale;
    co.z *= scale;
  }
}

function organicSphere(name, material, parent, location, scale, seed, segments = 14, rings = 9) {
  const object = sphere(name, material, parent, location, scale, segments, rings);
  deformOrganic(object, seed, 0.16);
  return object;
}

function cylinder(name, material, parent, location, radius, depth, vertices = 14, bevelWidth = 0.01, rotation = null) {
  bpy.ops.mesh.primitive_cylinder_add({
    vertices,
    radius,
    depth,
    end_fill_type: "TRIFAN",
    location: [0, 0, 0],
  });
  const object = C.object;
  return finish(object, name, material, parent, location, bevelWidth, rotation);
}

function cargoCornerPosts(root, prefix, width, height) {
  for (const x of [-width / 2, width / 2]) {
    for (const y of [-width / 2, width / 2]) {
      box(`${prefix}CornerPost`, cargoFrame, root, [x, y, height / 2 + 0.1], [0.13, 0.13, height], 0.018);
    }
  }
}

function cargoRails(root, prefix, width, height) {
  for (const z of [0.34, height - 0.12]) {
    box(`${prefix}FrontRail`, cargoFrame, root, [0, width / 2 + 0.055, z], [width * 0.82, 0.07, 0.09], 0.012);
    box(`${prefix}BackRail`, cargoFrame, root, [0, -width / 2 - 0.055, z], [width * 0.82, 0.07, 0.09], 0.012);
    box(`${prefix}LeftRail`, cargoFrame, root, [-width / 2 - 0.055, 0, z], [0.07, width * 0.82, 0.09], 0.012);
    box(`${prefix}RightRail`, cargoFrame, root, [width / 2 + 0.055, 0, z], [0.07, width * 0.82, 0.09], 0.012);
  }
}

function buildCargoCrateA(root) {
  box("CargoABody", cargoPaint, root, [0, 0, 0.72], [1.48, 1.48, 1.12], 0.055);
  box("CargoATopLid", cargoFrame, root, [0, 0, 1.31], [1.56, 1.56, 0.12], 0.028);
  box("CargoABottomLeftSkid", cargoFrame, root, [-0.55, 0, 0.1], [0.16, 1.62, 0.16], 0.018);
  box("CargoABottomRightSkid", cargoFrame, root, [0.55, 0, 0.1], [0.16, 1.62, 0.16], 0.018);
  cargoCornerPosts(root, "CargoA", 1.5, 1.2);
  cargoRails(root, "CargoA", 1.5, 1.2);
  for (const y of [-0.795, 0.795]) {
    box("CargoAHazardStrip", cargoHazard, root, [0, y, 0.74], [1.08, 0.026, 0.18], 0.006);
    box("CargoALabelPlate", cargoLabel, root, [0, y * 1.002, 1.03], [0.48, 0.018, 0.13], 0.006);
  }
  for (const x of [-0.46, 0.46]) {
    cylinder("CargoATopHandle", cargoFrame, root, [x, 0, 1.42], 0.035, 0.42, 12, 0.006, [0, Math.PI / 2, 0]);
  }
}

function buildCargoCrateB(root) {
  box("CargoBBody", cargoPaint, root, [0, 0, 0.62], [1.58, 1.42, 0.96], 0.07);
  box("CargoBTopPanel", cargoPaint, root, [0, 0, 1.14], [1.42, 1.26, 0.12], 0.035);
  cargoCornerPosts(root, "CargoB", 1.48, 1.02);
  for (const y of [-0.755, 0.755]) {
    box("CargoBDiagonalBraceA", cargoFrame, root, [-0.28, y, 0.66], [0.92, 0.055, 0.1], 0.012, [0, 0.48, 0]);
    box("CargoBDiagonalBraceB", cargoFrame, root, [0.28, y, 0.66], [0.92, 0.055, 0.1], 0.012, [0, -0.48, 0]);
    box("CargoBHazardBand", cargoHazard, root, [0, y * 1.002, 0.27], [1.05, 0.024, 0.12], 0.004);
  }
  for (const x of [-0.78, 0.78]) {
    box("CargoBSideBrace", cargoFrame, root, [x, 0, 0.66], [0.06, 1.0, 0.1], 0.012);
  }
  box("CargoBTopLatchLeft", cargoFrame, root, [-0.38, 0, 1.24], [0.16, 0.52, 0.08], 0.012);
  box("CargoBTopLatchRight", cargoFrame, root, [0.38, 0, 1.24], [0.16, 0.52, 0.08], 0.012);
  box("CargoBLabelPlate", cargoLabel, root, [0, 0.764, 0.86], [0.42, 0.018, 0.12], 0.004);
}

function organicTendril(root, name, location, radius, depth, rotation) {
  cylinder(name, organicDark, root, location, radius, depth, 10, 0.008, rotation);
}

function applyObjectModifiers(object) {
  bpy.ops.object.select_all({ action: "DESELECT" });
  object.select_set(true);
  C.view_layer.objects.active = object;
  while (object.modifiers.length > 0) {
    bpy.ops.object.modifier_apply({ modifier: object.modifiers[0].name });
  }
}

function joinMeshesByMaterial(root) {
  const groups = new Map();
  for (const object of D.objects) {
    if (object.type !== "MESH" || object.parent !== root) continue;
    applyObjectModifiers(object);
    const material = object.data.materials[0];
    const key = material ? material.name : "NoMaterial";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(object);
  }

  let before = 0;
  for (const objects of groups.values()) before += objects.length;
  for (const [materialName, objects] of groups) {
    bpy.ops.object.select_all({ action: "DESELECT" });
    for (const object of objects) object.select_set(true);
    const active = objects[0];
    C.view_layer.objects.active = active;
    if (objects.length > 1) bpy.ops.object.join();
    active.name = `${root.name}${materialName}`;
  }
  return { before, after: groups.size };
}

function buildOrganicBlockA(root) {
  organicSphere("OrganicAMainMass", organicFlesh, root, [0, 0, 0.55], [0.78, 0.72, 0.55], 1.1, 18, 11);
  organicSphere("OrganicALeftLobe", organicFlesh, root, [-0.48, 0.18, 0.46], [0.45, 0.4, 0.38], 2.2, 14, 9);
  organicSphere("OrganicARightLobe", organicFlesh, root, [0.44, -0.12, 0.52], [0.48, 0.42, 0.44], 3.3, 14, 9);
  organicSphere("OrganicARearLobe", organicFlesh, root, [0.1, -0.46, 0.42], [0.48, 0.34, 0.32], 4.4, 14, 9);
  organicSphere("OrganicATopCyst", organicDark, root, [0.06, 0.04, 1.0], [0.34, 0.3, 0.3], 5.5, 14, 9);
  organicTendril(root, "OrganicATendrilFront", [0, 0.66, 0.28], 0.085, 0.82, [Math.PI / 2, 0, 0]);
  organicTendril(root, "OrganicATendrilLeft", [-0.68, 0, 0.32], 0.075, 0.72, [0, Math.PI / 2, 0]);
  organicTendril(root, "OrganicATendrilBack", [0.14, -0.68, 0.26], 0.07, 0.76, [Math.PI / 2, 0, 0]);
  for (const [x, y, z, scale] of [
    [-0.32, 0.42, 0.78, 0.095],
    [0.42, 0.22, 0.86, 0.075],
    [0.18, -0.46, 0.68, 0.085],
    [-0.52, -0.16, 0.62, 0.07],
  ]) {
    sphere("OrganicAGlowNodule", organicGlow, root, [x, y, z], [scale, scale, scale], 10, 6);
  }
}

function buildOrganicBlockB(root) {
  organicSphere("OrganicBBaseMass", organicFlesh, root, [0, 0, 0.38], [0.84, 0.76, 0.36], 6.6, 18, 10);
  organicSphere("OrganicBFrontMass", organicFlesh, root, [0.16, 0.46, 0.48], [0.52, 0.38, 0.42], 7.7, 14, 9);
  organicSphere("OrganicBBackMass", organicFlesh, root, [-0.2, -0.42, 0.45], [0.5, 0.38, 0.38], 8.8, 14, 9);
  for (const [x, y, height, radius] of [
    [-0.36, 0.18, 0.92, 0.18],
    [0.34, -0.1, 1.08, 0.2],
    [0.1, 0.34, 0.82, 0.15],
  ]) {
    organicSphere("OrganicBVerticalCyst", organicDark, root, [x, y, height], [radius, radius * 0.9, height * 0.42], height * 3.1, 14, 9);
  }
  organicTendril(root, "OrganicBTendrilRight", [0.68, 0.08, 0.24], 0.075, 0.78, [0, Math.PI / 2, 0]);
  organicTendril(root, "OrganicBTendrilFront", [-0.12, 0.7, 0.22], 0.065, 0.72, [Math.PI / 2, 0, 0]);
  for (const [x, y, z, scale] of [
    [-0.34, 0.2, 1.18, 0.07],
    [0.36, -0.08, 1.34, 0.08],
    [0.08, 0.42, 0.76, 0.075],
    [-0.08, -0.5, 0.62, 0.065],
  ]) {
    sphere("OrganicBGlowNodule", organicGlow, root, [x, y, z], [scale, scale, scale], 10, 6);
  }
}

function buildPlasmaCharge(root) {
  cylinder("PlasmaChargeBody", chargeBody, root, [0, 0, 0.28], 0.31, 0.34, 18, 0.018);
  cylinder("PlasmaChargeBottomRing", chargeFrame, root, [0, 0, 0.13], 0.36, 0.09, 18, 0.012);
  cylinder("PlasmaChargeTopRing", chargeFrame, root, [0, 0, 0.45], 0.34, 0.08, 18, 0.012);
  sphere("PlasmaChargeCore", chargeGlow, root, [0, 0, 0.52], [0.16, 0.16, 0.13], 14, 8);
  cylinder("PlasmaChargeCoreGlass", chargeGlow, root, [0, 0, 0.32], 0.18, 0.2, 16, 0.006);
  for (const angle of [0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2]) {
    const x = Math.cos(angle) * 0.29;
    const y = Math.sin(angle) * 0.29;
    box("PlasmaChargeStabilizerFin", chargeFrame, root, [x, y, 0.18], [0.09, 0.2, 0.22], 0.012, [0, 0, angle]);
    box("PlasmaChargeGlowSlug", chargeGlow, root, [x * 1.03, y * 1.03, 0.32], [0.035, 0.08, 0.12], 0.004, [0, 0, angle]);
  }
}

const cargoA = empty("CargoCrateA", null, [0, 0, 0]);
const cargoB = empty("CargoCrateB", null, [2.5, 0, 0]);
const organicA = empty("OrganicBlockA", null, [5, 0, 0]);
const organicB = empty("OrganicBlockB", null, [7.5, 0, 0]);
const plasmaCharge = empty("PlasmaCharge", null, [10, 0, 0]);

buildCargoCrateA(cargoA);
buildCargoCrateB(cargoB);
buildOrganicBlockA(organicA);
buildOrganicBlockB(organicB);
buildPlasmaCharge(plasmaCharge);

const consolidation = [
  joinMeshesByMaterial(cargoA),
  joinMeshesByMaterial(cargoB),
  joinMeshesByMaterial(organicA),
  joinMeshesByMaterial(organicB),
  joinMeshesByMaterial(plasmaCharge),
];

await ba.session.save({ path: params.blendOutput });
const exported = await ba.export.glb({ path: params.output });
return {
  objects: exported.objects,
  triangles: exported.triangles,
  vertices: exported.vertices,
  bytes: exported.bytes,
  nonManifoldEdges: exported.non_manifold_edges,
  degenerateTriangles: exported.degenerate_tris,
  consolidation,
};
