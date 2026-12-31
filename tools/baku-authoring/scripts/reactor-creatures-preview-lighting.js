function pointLight(name, location, energy, color) {
  bpy.ops.object.light_add({ type: "POINT", location });
  const light = C.object;
  light.name = name;
  light.data.energy = energy;
  light.data.color = color;
  light.data.shadow_soft_size = 0.55;
  return light;
}

const floorMaterial = D.materials.new("PreviewFloorMaterial");
floorMaterial.use_nodes = true;
floorMaterial.node_tree.nodes.get("Principled BSDF").inputs.get("Base Color").default_value = [0.055, 0.065, 0.07, 1];
floorMaterial.node_tree.nodes.get("Principled BSDF").inputs.get("Roughness").default_value = 0.82;
bpy.ops.mesh.primitive_plane_add({ size: 18, location: [2.35, 0, -0.015] });
const floor = C.object;
floor.name = "PreviewFloor";
floor.data.materials.append(floorMaterial);
if (C.scene.world) C.scene.world.color = [0.018, 0.022, 0.026];

pointLight("PreviewKeyLight", [2.4, 4.4, 5.0], 620, [1.0, 0.68, 0.52]);
pointLight("PreviewFillLight", [0.2, 2.5, 2.4], 280, [0.34, 0.52, 1.0]);
pointLight("PreviewRimLight", [5.8, -3.2, 3.6], 520, [0.42, 0.95, 1.0]);
pointLight("PreviewSlimeLight", [2.0, 0.6, 1.0], 150, [0.28, 1.0, 0.2]);
pointLight("PreviewBroodLight", [5.0, 1.2, 1.5], 120, [1.0, 0.18, 0.08]);

return { lights: 5 };
