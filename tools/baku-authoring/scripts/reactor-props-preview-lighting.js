function pointLight(name, location, energy, color) {
  bpy.ops.object.light_add({ type: "POINT", location });
  const light = C.object;
  light.name = name;
  light.data.energy = energy;
  light.data.color = color;
  light.data.shadow_soft_size = 0.55;
  return light;
}

pointLight("PreviewKeyLight", [5.0, 4.2, 4.2], 520, [1.0, 0.72, 0.5]);
pointLight("PreviewFillLight", [4.8, 3.0, 2.0], 240, [0.36, 0.58, 1.0]);
pointLight("PreviewRimLight", [5.0, -3.4, 3.2], 380, [0.28, 0.95, 1.0]);
pointLight("PreviewOrganicLight", [6.2, 0.6, 1.1], 90, [0.32, 1.0, 0.38]);

return { lights: 4 };
