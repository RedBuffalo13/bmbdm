function pointLight(name, location, energy, color) {
  bpy.ops.object.light_add({ type: "POINT", location });
  const light = C.object;
  light.name = name;
  light.data.energy = energy;
  light.data.color = color;
  light.data.shadow_soft_size = 0.45;
  return light;
}

pointLight("PreviewKeyLight", [2.4, 3.2, 3.4], 520, [1.0, 0.84, 0.7]);
pointLight("PreviewFillLight", [-2.4, 2.2, 1.8], 230, [0.48, 0.7, 1.0]);
pointLight("PreviewRimLight", [0.0, -2.6, 2.8], 340, [0.42, 0.95, 1.0]);

return { lights: 3 };
