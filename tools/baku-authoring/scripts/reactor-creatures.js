function loadImage(name, nonColor) {
  const image = D.images.load(`${params.textureRoot}/${name}.png`, true);
  if (nonColor) image.colorspace_settings.name = "Non-Color";
  image.pack();
  return image;
}

const images = {
  fleshColor: loadImage("flesh_color"),
  fleshDarkColor: loadImage("flesh_dark_color"),
  membraneColor: loadImage("membrane_color"),
  boneColor: loadImage("bone_color"),
  slimeColor: loadImage("slime_color"),
  slimeDarkColor: loadImage("slime_dark_color"),
  eggColor: loadImage("egg_color"),
  fleshNormal: loadImage("flesh_normal", true),
  boneNormal: loadImage("bone_normal", true),
  slimeNormal: loadImage("slime_normal", true),
  eggNormal: loadImage("egg_normal", true),
  fleshOrm: loadImage("flesh_orm", true),
  membraneOrm: loadImage("membrane_orm", true),
  boneOrm: loadImage("bone_orm", true),
  slimeOrm: loadImage("slime_orm", true),
  eggOrm: loadImage("egg_orm", true),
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
  shader.inputs.get("Metallic").default_value = options.metallic ?? 0;
  shader.inputs.get("Roughness").default_value = options.roughness ?? 0.5;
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
  if (options.emissive) {
    const emissionInput = shader.inputs.get("Emission Color") ?? shader.inputs.get("Emission");
    const strengthInput = shader.inputs.get("Emission Strength");
    if (emissionInput) emissionInput.default_value = [...options.emissive, 1];
    if (strengthInput) strengthInput.default_value = options.emissiveStrength ?? 1;
  }
  return material;
}

const fleshMaps = { normalImage: images.fleshNormal, ormImage: images.fleshOrm };
const flesh = makeMaterial("CreatureFlesh", { ...fleshMaps, color: [0.24, 0.055, 0.065], colorImage: images.fleshColor });
const fleshWet = makeMaterial("CreatureWetMembrane", { color: [0.075, 0.018, 0.028], colorImage: images.membraneColor, normalImage: images.fleshNormal, ormImage: images.membraneOrm });
const fleshDark = makeMaterial("CreatureDarkFlesh", { ...fleshMaps, color: [0.055, 0.012, 0.018], colorImage: images.fleshDarkColor });
const eyeWhite = makeMaterial("CreatureEyeWhite", { color: [0.58, 0.52, 0.28], roughness: 0.2, emissive: [0.32, 0.22, 0.035], emissiveStrength: 0.35 });
const pupil = makeMaterial("CreaturePupil", { color: [0.015, 0.002, 0.002], roughness: 0.08, emissive: [0.7, 0.015, 0.004], emissiveStrength: 1.2 });
const bone = makeMaterial("CreatureBone", { color: [0.48, 0.43, 0.31], colorImage: images.boneColor, normalImage: images.boneNormal, ormImage: images.boneOrm });
const mouth = makeMaterial("CreatureMouth", { color: [0.012, 0.001, 0.002], roughness: 0.1 });
const slime = makeMaterial("CreatureSlime", { color: [0.055, 0.43, 0.025], colorImage: images.slimeColor, normalImage: images.slimeNormal, ormImage: images.slimeOrm, emissive: [0.025, 0.62, 0.008], emissiveStrength: 0.34 });
const slimeDark = makeMaterial("CreatureSlimeDark", { color: [0.025, 0.19, 0.028], colorImage: images.slimeDarkColor, normalImage: images.slimeNormal, ormImage: images.slimeOrm, emissive: [0.015, 0.24, 0.01], emissiveStrength: 0.18 });
const slimeCore = makeMaterial("CreatureSlimeCore", { color: [0.2, 0.82, 0.025], roughness: 0.12, emissive: [0.12, 1.0, 0.01], emissiveStrength: 1.45 });
const egg = makeMaterial("CreatureEggSac", { color: [0.34, 0.52, 0.18], colorImage: images.eggColor, normalImage: images.eggNormal, ormImage: images.eggOrm, emissive: [0.12, 0.5, 0.04], emissiveStrength: 0.3 });
const eggGlow = makeMaterial("CreatureEggGlow", { color: [0.55, 0.95, 0.09], colorImage: images.eggColor, normalImage: images.eggNormal, ormImage: images.eggOrm, emissive: [0.35, 1.0, 0.02], emissiveStrength: 0.8 });
const sucker = makeMaterial("CreatureSucker", { color: [0.55, 0.31, 0.25], roughness: 0.32 });
const vein = makeMaterial("CreatureVein", { color: [0.09, 0.006, 0.018], roughness: 0.24 });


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

function finish(object, name, material, parent, location, rotation = null) {
  object.name = name;
  object.parent = parent;
  object.location = location;
  if (rotation) object.rotation_euler = rotation;
  object.data.materials.append(material);
  return object;
}

function sphere(name, material, parent, location, scale, segments = 16, rings = 10) {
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

function ico(name, material, parent, location, scale, subdivisions = 2) {
  bpy.ops.mesh.primitive_ico_sphere_add({
    subdivisions,
    radius: 1,
    location: [0, 0, 0],
  });
  const object = C.object;
  applyScale(object, scale);
  smooth(object);
  return finish(object, name, material, parent, location);
}

function cone(name, material, parent, location, radius1, radius2, depth, vertices = 12, rotation = null) {
  bpy.ops.mesh.primitive_cone_add({
    vertices,
    radius1: Math.max(radius1, 0.006),
    radius2: Math.max(radius2, 0.006),
    depth,
    end_fill_type: "TRIFAN",
    location: [0, 0, 0],
  });
  const object = C.object;
  smooth(object);
  return finish(object, name, material, parent, location, rotation);
}

function torus(name, material, parent, location, majorRadius, minorRadius, rotation = null, majorSegments = 14, minorSegments = 5) {
  bpy.ops.mesh.primitive_torus_add({
    major_radius: majorRadius,
    minor_radius: minorRadius,
    major_segments: majorSegments,
    minor_segments: minorSegments,
    location: [0, 0, 0],
  });
  const object = C.object;
  smooth(object);
  return finish(object, name, material, parent, location, rotation);
}

function orientAlong(object, start, end) {
  const dx = end[0] - start[0];
  const dy = end[1] - start[1];
  const dz = end[2] - start[2];
  object.rotation_mode = "QUATERNION";
  object.rotation_quaternion = Vector([dx, dy, dz]).to_track_quat("Z", "Y");
}

function coneBetween(name, material, parent, start, end, radiusStart, radiusEnd, vertices = 10) {
  const dx = end[0] - start[0];
  const dy = end[1] - start[1];
  const dz = end[2] - start[2];
  const length = Math.sqrt(dx * dx + dy * dy + dz * dz);
  bpy.ops.mesh.primitive_cone_add({
    vertices,
    radius1: Math.max(radiusStart, 0.006),
    radius2: Math.max(radiusEnd, 0.006),
    depth: length,
    end_fill_type: "TRIFAN",
    location: [0, 0, 0],
  });
  const object = C.object;
  smooth(object);
  orientAlong(object, start, end);
  return finish(object, name, material, parent, [
    (start[0] + end[0]) / 2,
    (start[1] + end[1]) / 2,
    (start[2] + end[2]) / 2,
  ]);
}


function normalize3(v) {
  const len = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1e-9;
  return [v[0] / len, v[1] / len, v[2] / len];
}

function cross3(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function dot3(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function selectOnly(object) {
  bpy.ops.object.select_all({ action: "DESELECT" });
  object.select_set(true);
  C.view_layer.objects.active = object;
}

function tubeMesh(name, material, parent, points, radiusStart, radiusEnd, radialSegments = 10) {
  const count = points.length;
  const tangents = [];
  for (let i = 0; i < count; i += 1) {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(count - 1, i + 1)];
    tangents.push(normalize3([b[0] - a[0], b[1] - a[1], b[2] - a[2]]));
  }
  const lengths = [0];
  for (let i = 1; i < count; i += 1) {
    const d = [points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1], points[i][2] - points[i - 1][2]];
    lengths.push(lengths[i - 1] + Math.sqrt(dot3(d, d)));
  }
  const total = lengths[count - 1] || 1e-9;
  const t0 = tangents[0];
  const ref = Math.abs(t0[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  let normal = normalize3(cross3(t0, ref));
  const verts = [];
  const ringStart = [];
  for (let i = 0; i < count; i += 1) {
    if (i > 0) {
      const axis = cross3(tangents[i - 1], tangents[i]);
      const sin = Math.sqrt(dot3(axis, axis));
      const cos = dot3(tangents[i - 1], tangents[i]);
      if (sin > 1e-9) {
        const k = normalize3(axis);
        const angle = Math.atan2(sin, cos);
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        const kn = cross3(k, normal);
        const d = dot3(k, normal) * (1 - c);
        normal = normalize3([
          normal[0] * c + kn[0] * s + k[0] * d,
          normal[1] * c + kn[1] * s + k[1] * d,
          normal[2] * c + kn[2] * s + k[2] * d,
        ]);
      }
    }
    const binormal = normalize3(cross3(tangents[i], normal));
    const radius = radiusStart + (radiusEnd - radiusStart) * (lengths[i] / total);
    ringStart.push(verts.length);
    for (let j = 0; j < radialSegments; j += 1) {
      const angle = (j / radialSegments) * Math.PI * 2;
      const ca = Math.cos(angle) * radius;
      const sa = Math.sin(angle) * radius;
      verts.push([
        points[i][0] + normal[0] * ca + binormal[0] * sa,
        points[i][1] + normal[1] * ca + binormal[1] * sa,
        points[i][2] + normal[2] * ca + binormal[2] * sa,
      ]);
    }
  }
  const faces = [];
  for (let i = 0; i < count - 1; i += 1) {
    for (let j = 0; j < radialSegments; j += 1) {
      const next = (j + 1) % radialSegments;
      faces.push([ringStart[i] + j, ringStart[i] + next, ringStart[i + 1] + next, ringStart[i + 1] + j]);
    }
  }
  const startCenter = verts.length;
  verts.push([points[0][0], points[0][1], points[0][2]]);
  for (let j = 0; j < radialSegments; j += 1) {
    faces.push([startCenter, ringStart[0] + (j + 1) % radialSegments, ringStart[0] + j]);
  }
  const endCenter = verts.length;
  verts.push([points[count - 1][0], points[count - 1][1], points[count - 1][2]]);
  const lastRing = ringStart[count - 1];
  for (let j = 0; j < radialSegments; j += 1) {
    faces.push([endCenter, lastRing + j, lastRing + (j + 1) % radialSegments]);
  }
  const mesh = D.meshes.new(name);
  mesh.from_pydata(verts, [], faces);
  mesh.update();
  const object = D.objects.new(name, mesh);
  C.scene.collection.objects.link(object);
  finish(object, name, material, parent, [0, 0, 0]);
  for (let index = 0; index < mesh.polygons.length; index += 1) mesh.polygons[index].use_smooth = true;
  return object;
}

function remeshJoined(objects, voxelSize) {
  selectOnly(objects[0]);
  for (let index = 1; index < objects.length; index += 1) objects[index].select_set(true);
  if (objects.length > 1) bpy.ops.object.join();
  const modifier = objects[0].modifiers.new("voxelRemesh", "REMESH");
  modifier.mode = "VOXEL";
  modifier.voxel_size = voxelSize;
  const smoothing = objects[0].modifiers.new("surfaceSmooth", "SMOOTH");
  smoothing.factor = 0.5;
  smoothing.iterations = 3;
  return objects[0];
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


function deformOrganic(object, seed, amount, frequency = 5.0) {
  for (const vertex of object.data.vertices) {
    const co = vertex.co;
    const wave =
      Math.sin(co.x * frequency + seed * 1.13) +
      Math.sin(co.y * (frequency * 1.31) + seed * 1.71) +
      Math.sin(co.z * (frequency * 0.87) + seed * 2.29) +
      0.45 * Math.sin((co.x + co.y - co.z) * (frequency * 1.9) + seed * 0.67);
    const scale = 1 + (wave / 3.45) * amount;
    co.x *= scale * (1 + Math.sin(seed + co.z * 3.0) * amount * 0.08);
    co.y *= scale;
    co.z *= scale * (1 + Math.cos(seed * 0.7 + co.x * 4.0) * amount * 0.05);
  }
}

function organicIco(name, material, parent, location, scale, seed, subdivisions = 2, amount = 0.18) {
  const object = ico(name, material, parent, location, scale, subdivisions);
  deformOrganic(object, seed, amount);
  return object;
}

function eye(parent, prefix, x, y, z, size, lidMaterial = fleshWet) {
  torus(`${prefix}Eyelid`, lidMaterial, parent, [x, y + size * 0.04, z], size * 1.04, size * 0.2, [Math.PI / 2, 0, 0], 14, 5);
  sphere(`${prefix}Eyeball`, eyeWhite, parent, [x, y, z], [size, size * 0.48, size], 12, 7);
  sphere(`${prefix}Pupil`, pupil, parent, [x, y + size * 0.42, z], [size * 0.38, size * 0.2, size * 0.38], 10, 6);
}

function catmullAxis(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (
    2 * p1 +
    (-p0 + p2) * t +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
    (-p0 + 3 * p1 - 3 * p2 + p3) * t3
  );
}

function smoothTentaclePath(points, subdivisions = 2) {
  const output = [];
  for (let index = 0; index < points.length - 1; index += 1) {
    const p0 = points[Math.max(0, index - 1)];
    const p1 = points[index];
    const p2 = points[index + 1];
    const p3 = points[Math.min(points.length - 1, index + 2)];
    for (let step = 0; step < subdivisions; step += 1) {
      const t = step / subdivisions;
      output.push([
        catmullAxis(p0[0], p1[0], p2[0], p3[0], t),
        catmullAxis(p0[1], p1[1], p2[1], p3[1], t),
        catmullAxis(p0[2], p1[2], p2[2], p3[2], t),
      ]);
    }
  }
  output.push(points[points.length - 1]);
  return output;
}

function tentacle(parent, prefix, points, radiusStart, radiusEnd, material, vertices = 10) {
  const smoothed = smoothTentaclePath(points, 4);
  tubeMesh(`${prefix}Tube`, material, parent, smoothed, radiusStart, radiusEnd, vertices);
}

function samplePath(points, t) {
  const scaled = Math.min(0.9999, Math.max(0, t)) * (points.length - 1);
  const index = Math.floor(scaled);
  const local = scaled - index;
  const a = points[index];
  const b = points[Math.min(points.length - 1, index + 1)];
  return [
    a[0] + (b[0] - a[0]) * local,
    a[1] + (b[1] - a[1]) * local,
    a[2] + (b[2] - a[2]) * local,
  ];
}

function suckers(parent, prefix, points, count, size) {
  for (let index = 1; index <= count; index += 1) {
    const point = samplePath(points, index / (count + 1));
    sphere(`${prefix}Sucker`, sucker, parent, [point[0], point[1] + size * 0.22, point[2] - size * 0.28], [size, size * 0.38, size * 0.72], 8, 5);
  }
}

function veins(parent, prefix, paths, radius = 0.012) {
  for (const points of paths) {
    const smoothed = smoothTentaclePath(points, 3);
    tubeMesh(`${prefix}VeinTube`, vein, parent, smoothed, radius, radius * 0.5, 7);
  }
}

function pustules(parent, prefix, specs) {
  for (const [x, y, z, size, material] of specs) {
    sphere(`${prefix}Pustule`, material, parent, [x, y, z], [size, size * 0.72, size], 10, 6);
  }
}

function spike(parent, prefix, base, tip, radius) {
  coneBetween(`${prefix}BoneSpike`, bone, parent, base, tip, radius, 0.007, 10);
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

function buildSimpleCreature(root) {
  const masses = [
    organicIco("SimpleMainMass", flesh, root, [0, 0.02, 0.58], [0.42, 0.45, 0.5], 1.7, 3, 0.2),
    organicIco("SimpleLeftLobe", flesh, root, [-0.28, -0.03, 0.5], [0.28, 0.31, 0.34], 2.9, 3, 0.22),
    organicIco("SimpleRightLobe", flesh, root, [0.29, 0.03, 0.55], [0.27, 0.3, 0.36], 4.1, 3, 0.2),
    organicIco("SimpleCrownLobe", flesh, root, [0.04, -0.05, 0.96], [0.28, 0.27, 0.28], 5.3, 3, 0.24),
    organicIco("SimpleRearLobe", flesh, root, [0.02, -0.3, 0.47], [0.31, 0.25, 0.31], 6.4, 3, 0.22),
  ];
  remeshJoined(masses, 0.022);

  sphere("SimpleMouthCavity", mouth, root, [0.025, 0.43, 0.57], [0.22, 0.042, 0.105], 16, 8);
  sphere("SimpleUpperLip", fleshWet, root, [0.015, 0.412, 0.66], [0.23, 0.036, 0.045], 14, 7);
  sphere("SimpleLowerLip", fleshWet, root, [0.035, 0.412, 0.48], [0.205, 0.034, 0.04], 14, 7);
  for (const [x, depth, radius] of [
    [-0.14, 0.105, 0.024],
    [-0.07, 0.075, 0.02],
    [0.0, 0.095, 0.023],
    [0.075, 0.065, 0.018],
    [0.14, 0.085, 0.021],
  ]) {
    cone("SimpleLowerTooth", bone, root, [x, 0.462, 0.51], radius, 0.006, depth, 8, [0, x * 0.7, 0]);
  }
  for (const [x, depth, radius] of [
    [-0.12, 0.075, 0.02],
    [-0.045, 0.095, 0.023],
    [0.025, 0.065, 0.018],
    [0.105, 0.085, 0.021],
  ]) {
    cone("SimpleUpperTooth", bone, root, [x, 0.462, 0.64], radius, 0.006, depth, 8, [Math.PI, x * 0.55, 0]);
  }

  for (const spec of [
    [-0.16, 0.39, 0.82, 0.055],
    [0.02, 0.43, 0.86, 0.065],
    [0.17, 0.36, 0.78, 0.048],
    [-0.28, 0.25, 0.68, 0.043],
    [0.28, 0.22, 0.66, 0.038],
    [-0.06, 0.37, 1.02, 0.045],
    [0.12, 0.28, 1.05, 0.035],
    [-0.23, 0.11, 0.94, 0.034],
  ]) {
    eye(root, "Simple", spec[0], spec[1], spec[2], spec[3] * 1.38);
  }

  const tentacles = [
    [[-0.24, 0.24, 0.46], [-0.5, 0.43, 0.28], [-0.65, 0.66, 0.13], [-0.58, 0.89, 0.055]],
    [[0.24, 0.24, 0.46], [0.43, 0.43, 0.34], [0.55, 0.57, 0.2], [0.5, 0.72, 0.09]],
    [[-0.34, -0.02, 0.42], [-0.66, -0.03, 0.25], [-0.88, -0.16, 0.11], [-0.82, -0.44, 0.045]],
    [[0.34, -0.03, 0.42], [0.61, -0.08, 0.31], [0.72, -0.26, 0.17], [0.61, -0.42, 0.07]],
    [[-0.08, -0.33, 0.42], [-0.16, -0.61, 0.24], [-0.07, -0.82, 0.08], [0.12, -0.94, 0.04]],
    [[0.14, -0.32, 0.5], [0.28, -0.58, 0.33], [0.48, -0.72, 0.15], [0.45, -0.92, 0.055]],
    [[-0.19, 0.06, 0.88], [-0.41, 0.16, 1.02], [-0.53, 0.1, 1.17], [-0.48, -0.02, 1.25]],
  ];
  tentacles.forEach((points, index) => {
    tentacle(root, `SimpleTentacle${index}`, points, index === 6 ? 0.075 : 0.105, 0.018, index % 2 ? fleshWet : flesh, 11);
    if (index < 6) suckers(root, `SimpleTentacle${index}`, points, 5, 0.026);
  });

  for (const [base, tip, radius] of [
    [[-0.12, -0.18, 1.02], [-0.23, -0.28, 1.24], 0.045],
    [[0.13, -0.17, 1.0], [0.24, -0.28, 1.2], 0.04],
    [[0.0, -0.32, 0.8], [0.02, -0.48, 0.99], 0.038],
  ]) {
    spike(root, "Simple", base, tip, radius);
  }

  veins(root, "Simple", [
    [[-0.23, 0.34, 0.7], [-0.12, 0.43, 0.78], [0.03, 0.45, 0.76], [0.16, 0.38, 0.86]],
    [[0.22, 0.27, 0.57], [0.12, 0.39, 0.65], [-0.02, 0.44, 0.62]],
    [[-0.08, 0.28, 1.02], [0.02, 0.34, 0.95], [0.13, 0.28, 1.02]],
  ], 0.011);
  pustules(root, "Simple", [
    [-0.31, 0.16, 0.78, 0.045, fleshWet],
    [0.3, 0.12, 0.83, 0.035, fleshWet],
    [-0.12, 0.39, 0.92, 0.028, egg],
    [0.22, 0.3, 0.52, 0.032, fleshDark],
    [-0.36, -0.05, 0.55, 0.03, egg],
    [0.05, 0.2, 1.12, 0.027, fleshWet],
  ]);
}

function buildSlimeCreature(root) {
  const masses = [
    organicIco("SlimeMainBody", slime, root, [0, 0.08, 0.28], [0.46, 0.55, 0.25], 8.1, 3, 0.24),
    organicIco("SlimeFrontWave", slime, root, [0.05, 0.42, 0.25], [0.34, 0.28, 0.18], 9.2, 3, 0.25),
    organicIco("SlimeLeftWave", slime, root, [-0.35, 0.08, 0.22], [0.24, 0.34, 0.17], 10.3, 3, 0.27),
    organicIco("SlimeRightWave", slime, root, [0.34, -0.02, 0.2], [0.24, 0.32, 0.16], 11.4, 3, 0.26),
    organicIco("SlimeRearTrailA", slime, root, [-0.08, -0.52, 0.15], [0.34, 0.34, 0.13], 12.5, 3, 0.28),
    organicIco("SlimeRearTrailB", slime, root, [0.12, -0.85, 0.1], [0.24, 0.3, 0.09], 13.6, 3, 0.3),
    organicIco("SlimeRearTrailC", slime, root, [-0.03, -1.12, 0.07], [0.16, 0.23, 0.06], 14.7, 3, 0.32),
    organicIco("SlimeRaisedBlister", slime, root, [-0.17, 0.04, 0.43], [0.18, 0.22, 0.15], 15.8, 3, 0.3),
    organicIco("SlimeDarkBlister", slime, root, [0.22, -0.18, 0.36], [0.15, 0.18, 0.12], 16.9, 3, 0.32),
  ];
  remeshJoined(masses, 0.02);

  for (const spec of [
    [-0.15, 0.47, 0.35, 0.052],
    [0.07, 0.52, 0.32, 0.046],
    [0.23, 0.35, 0.29, 0.035],
    [-0.28, 0.22, 0.31, 0.032],
    [0.0, 0.18, 0.48, 0.04],
    [-0.09, -0.18, 0.38, 0.03],
  ]) {
    eye(root, "Slime", spec[0], spec[1], spec[2], spec[3] * 1.28, slimeDark);
  }

  const pseudopods = [
    [[-0.27, 0.32, 0.18], [-0.45, 0.44, 0.09], [-0.62, 0.57, 0.04], [-0.72, 0.76, 0.018]],
    [[0.28, 0.3, 0.17], [0.44, 0.38, 0.09], [0.55, 0.52, 0.035], [0.5, 0.68, 0.016]],
    [[-0.33, -0.22, 0.13], [-0.52, -0.34, 0.065], [-0.72, -0.5, 0.025], [-0.86, -0.68, 0.012]],
    [[0.28, -0.26, 0.12], [0.47, -0.42, 0.06], [0.66, -0.62, 0.022], [0.77, -0.82, 0.012]],
    [[0.02, 0.42, 0.3], [0.14, 0.52, 0.35], [0.22, 0.64, 0.25], [0.15, 0.78, 0.13]],
  ];
  pseudopods.forEach((points, index) => {
    tentacle(root, `SlimePseudopod${index}`, points, index === 4 ? 0.075 : 0.095, 0.012, index % 2 ? slimeDark : slime, 10);
  });

  for (const [x, y, z, depth] of [
    [-0.38, -0.1, 0.07, 0.16],
    [0.39, -0.2, 0.06, 0.14],
    [-0.18, -0.72, 0.045, 0.11],
    [0.16, -0.96, 0.035, 0.09],
    [0.34, 0.25, 0.055, 0.12],
    [-0.3, 0.34, 0.06, 0.13],
  ]) {
    cone("SlimeDrip", slimeDark, root, [x, y, z], 0.04, 0.008, depth, 10, [Math.PI, 0, 0]);
  }

  for (const [x, y, z, scale, material] of [
    [-0.22, 0.32, 0.43, 0.055, slimeCore],
    [0.16, 0.22, 0.46, 0.045, slimeCore],
    [0.3, 0.02, 0.31, 0.04, slimeDark],
    [-0.34, -0.08, 0.28, 0.047, slimeDark],
    [0.02, -0.34, 0.31, 0.052, slimeCore],
    [-0.12, -0.62, 0.18, 0.04, slimeDark],
    [0.24, -0.52, 0.16, 0.034, slimeCore],
  ]) {
    sphere("SlimeSurfaceBubble", material, root, [x, y, z], [scale, scale * 0.82, scale], 10, 6);
  }

  const strandMaterials = [slimeDark, slime, slimeDark];
  [
    [[-0.12, -0.5, 0.11], [-0.28, -0.73, 0.065], [-0.43, -0.94, 0.028]],
    [[0.1, -0.58, 0.1], [0.27, -0.82, 0.055], [0.42, -1.02, 0.024]],
    [[-0.02, 0.5, 0.17], [-0.16, 0.72, 0.09], [-0.27, 0.9, 0.035]],
  ].forEach((points, index) => {
    tubeMesh("SlimeGroundStrandTube", strandMaterials[index], root, smoothTentaclePath(points, 4), 0.042, 0.012, 9);
  });
}

function buildBroodmassCreature(root) {
  const masses = [
    organicIco("BroodMainMass", fleshDark, root, [0, -0.02, 0.72], [0.64, 0.6, 0.68], 20.1, 3, 0.21),
    organicIco("BroodLeftMass", fleshDark, root, [-0.43, 0.02, 0.62], [0.38, 0.42, 0.45], 21.2, 3, 0.23),
    organicIco("BroodRightMass", fleshDark, root, [0.43, -0.03, 0.62], [0.39, 0.42, 0.47], 22.3, 3, 0.22),
    organicIco("BroodCrownMass", fleshDark, root, [0.02, -0.08, 1.25], [0.42, 0.4, 0.36], 23.4, 3, 0.24),
    organicIco("BroodRearMass", fleshDark, root, [0, -0.43, 0.65], [0.46, 0.33, 0.48], 24.5, 3, 0.24),
  ];
  remeshJoined(masses, 0.024);

  sphere("BroodBirthSlit", mouth, root, [0, 0.54, 0.58], [0.31, 0.05, 0.14], 18, 9);
  sphere("BroodBirthGlow", eggGlow, root, [0, 0.57, 0.58], [0.19, 0.026, 0.065], 14, 7);
  sphere("BroodUpperBirthLip", fleshWet, root, [0, 0.525, 0.705], [0.32, 0.04, 0.055], 16, 8);
  sphere("BroodLowerBirthLip", fleshWet, root, [0, 0.525, 0.455], [0.3, 0.04, 0.05], 16, 8);
  for (const x of [-0.2, -0.1, 0, 0.1, 0.2]) {
    cone("BroodLowerTooth", bone, root, [x, 0.57, 0.48], 0.028, 0.007, 0.12, 9);
    cone("BroodUpperTooth", bone, root, [x * 0.84, 0.57, 0.7], 0.026, 0.007, 0.1, 9, [Math.PI, 0, 0]);
  }

  for (const spec of [
    [-0.25, 0.43, 0.92, 0.07],
    [-0.04, 0.49, 0.98, 0.055],
    [0.2, 0.43, 0.9, 0.065],
    [0.37, 0.25, 0.77, 0.045],
    [-0.4, 0.22, 0.78, 0.05],
    [-0.13, 0.34, 1.25, 0.048],
    [0.14, 0.31, 1.28, 0.04],
    [-0.33, 0.07, 1.15, 0.036],
    [0.34, 0.04, 1.12, 0.038],
    [0.02, 0.47, 0.72, 0.042],
  ]) {
    eye(root, "Brood", spec[0], spec[1], spec[2], spec[3] * 1.3);
  }

  for (const [x, y, z, scale, glowing] of [
    [-0.34, 0.33, 0.42, 0.16, false],
    [0.34, 0.3, 0.39, 0.14, true],
    [-0.1, 0.42, 0.31, 0.13, true],
    [0.17, 0.38, 0.28, 0.11, false],
    [-0.46, -0.18, 0.38, 0.15, true],
    [0.45, -0.22, 0.36, 0.14, false],
  ]) {
    organicIco("BroodEggSac", glowing ? eggGlow : egg, root, [x, y, z], [scale, scale * 0.82, scale * 1.18], x * 31 + z * 7, 3, 0.12);
  }

  const tentacles = [
    [[-0.38, 0.24, 0.55], [-0.72, 0.4, 0.36], [-0.91, 0.62, 0.16], [-0.83, 0.88, 0.06]],
    [[0.39, 0.24, 0.55], [0.72, 0.39, 0.35], [0.91, 0.58, 0.15], [0.99, 0.82, 0.055]],
    [[-0.52, -0.08, 0.55], [-0.88, -0.16, 0.34], [-1.04, -0.38, 0.13], [-0.91, -0.62, 0.05]],
    [[0.52, -0.08, 0.55], [0.86, -0.18, 0.34], [1.05, -0.4, 0.14], [0.92, -0.67, 0.05]],
    [[-0.12, -0.46, 0.56], [-0.28, -0.75, 0.34], [-0.18, -1.0, 0.13], [0.02, -1.13, 0.05]],
    [[0.18, -0.45, 0.58], [0.38, -0.72, 0.36], [0.58, -0.88, 0.15], [0.52, -1.08, 0.055]],
    [[-0.25, 0.02, 1.16], [-0.52, 0.1, 1.36], [-0.64, 0.0, 1.55], [-0.54, -0.14, 1.67]],
    [[0.25, 0.02, 1.16], [0.5, 0.09, 1.34], [0.62, -0.03, 1.5], [0.5, -0.18, 1.62]],
  ];
  tentacles.forEach((points, index) => {
    tentacle(root, `BroodTentacle${index}`, points, index > 5 ? 0.1 : 0.14, 0.022, index % 2 ? fleshWet : flesh, 12);
    if (index < 6) suckers(root, `BroodTentacle${index}`, points, 6, 0.034);
  });

  for (const [base, tip, radius] of [
    [[-0.2, -0.24, 1.35], [-0.33, -0.37, 1.62], 0.06],
    [[0.18, -0.23, 1.35], [0.3, -0.37, 1.58], 0.055],
    [[0, -0.42, 1.08], [0.02, -0.62, 1.3], 0.052],
    [[-0.48, -0.22, 0.92], [-0.68, -0.34, 1.08], 0.046],
    [[0.48, -0.22, 0.92], [0.68, -0.34, 1.08], 0.046],
  ]) {
    spike(root, "Brood", base, tip, radius);
  }

  veins(root, "Brood", [
    [[-0.34, 0.39, 0.72], [-0.18, 0.5, 0.84], [0.02, 0.53, 0.82], [0.24, 0.42, 0.94]],
    [[0.36, 0.24, 0.62], [0.2, 0.41, 0.72], [-0.04, 0.5, 0.68]],
    [[-0.16, 0.29, 1.24], [0.02, 0.36, 1.16], [0.18, 0.28, 1.25]],
    [[-0.47, 0.06, 0.86], [-0.34, 0.24, 0.98], [-0.16, 0.32, 1.08]],
  ], 0.016);
  pustules(root, "Brood", [
    [-0.48, 0.18, 0.7, 0.065, fleshWet],
    [0.46, 0.16, 0.72, 0.055, fleshWet],
    [-0.22, 0.45, 1.08, 0.045, egg],
    [0.28, 0.38, 1.1, 0.04, fleshWet],
    [-0.53, -0.12, 0.48, 0.05, egg],
    [0.52, -0.14, 0.5, 0.046, fleshDark],
    [0.02, 0.18, 1.45, 0.045, eggGlow],
  ]);
}

const simple = empty("CreatureSimple", null, [0, 0, 0]);
const slimeRoot = empty("CreatureSlime", null, [2.1, 0, 0]);
const broodmass = empty("CreatureBroodmass", null, [4.7, 0, 0]);
broodmass.scale = [1.42, 1.42, 1.42];

buildSimpleCreature(simple);
buildSlimeCreature(slimeRoot);
buildBroodmassCreature(broodmass);

const consolidation = [
  joinMeshesByMaterial(simple),
  joinMeshesByMaterial(slimeRoot),
  joinMeshesByMaterial(broodmass),
];

const TILE_METERS = new Map([
  [flesh, 0.35],
  [fleshWet, 0.35],
  [fleshDark, 0.35],
  [bone, 0.25],
  [slime, 0.45],
  [slimeDark, 0.45],
  [egg, 0.3],
]);

const roots = new Set([simple, slimeRoot, broodmass]);
const uvScales = [];
for (const object of D.objects) {
  if (object.type !== "MESH" || !roots.has(object.parent)) continue;
  // The voxel-remeshed bodies come out flat-shaded; every creature surface is organic.
  for (let index = 0; index < object.data.polygons.length; index += 1) object.data.polygons[index].use_smooth = true;
  uvScales.push(unwrapToDensity(object, TILE_METERS.get(object.data.materials[0]) ?? 0.4));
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
  consolidation,
  uvScaleMin: Math.min(...uvScales),
  uvScaleMax: Math.max(...uvScales),
};
