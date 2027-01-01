import { CanvasTexture, RepeatWrapping, SRGBColorSpace, type Texture } from "three";

type Rgb = [number, number, number];
type Painter = (context: CanvasRenderingContext2D, size: number, random: () => number) => void;

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function makeTexture(size: number, seed: number, painter: Painter): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("2D canvas is unavailable for procedural textures");
  painter(context, size, seededRandom(seed));
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

function fillNoisyBase(
  context: CanvasRenderingContext2D,
  size: number,
  base: Rgb,
  variance: number,
  random: () => number,
): void {
  const noise = new Float32Array(size * size);
  for (let index = 0; index < noise.length; index += 1) {
    noise[index] = (random() - 0.5) * variance * 2;
  }

  const smoothed = new Float32Array(size * size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let sum = 0;
      let count = 0;
      for (let dy = -1; dy <= 1; dy += 1) {
        const yy = y + dy;
        if (yy < 0 || yy >= size) continue;
        for (let dx = -1; dx <= 1; dx += 1) {
          const xx = x + dx;
          if (xx < 0 || xx >= size) continue;
          sum += noise[yy * size + xx] ?? 0;
          count += 1;
        }
      }
      smoothed[y * size + x] = sum / count;
    }
  }

  const image = context.createImageData(size, size);
  for (let pixel = 0; pixel < size * size; pixel += 1) {
    const index = pixel * 4;
    const shift = (smoothed[pixel] ?? 0) * 0.85 + (noise[pixel] ?? 0) * 0.15;
    image.data[index] = Math.max(0, Math.min(255, base[0] + shift));
    image.data[index + 1] = Math.max(0, Math.min(255, base[1] + shift));
    image.data[index + 2] = Math.max(0, Math.min(255, base[2] + shift));
    image.data[index + 3] = 255;
  }
  context.putImageData(image, 0, 0);
}

function stains(
  context: CanvasRenderingContext2D,
  size: number,
  random: () => number,
  count: number,
  colors: readonly [string, string],
  maxRadius: number,
): void {
  for (let index = 0; index < count; index += 1) {
    const x = random() * size;
    const y = random() * size;
    const radius = maxRadius * (0.35 + random() * 0.65);
    const gradient = context.createRadialGradient(x, y, 1, x, y, radius);
    gradient.addColorStop(0, colors[0]);
    gradient.addColorStop(0.65, colors[1] ?? colors[0]);
    gradient.addColorStop(1, "rgba(0,0,0,0)");
    context.fillStyle = gradient;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }
}

function scratches(
  context: CanvasRenderingContext2D,
  size: number,
  random: () => number,
  count: number,
  color: string,
): void {
  context.lineCap = "round";
  for (let index = 0; index < count; index += 1) {
    const x = random() * size;
    const y = random() * size;
    context.strokeStyle = color;
    context.globalAlpha = 0.35 + random() * 0.55;
    context.lineWidth = 0.7 + random() * 1.4;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + (random() - 0.5) * size * 0.22, y + (random() - 0.5) * size * 0.09);
    context.stroke();
  }
  context.globalAlpha = 1;
}

function rivet(context: CanvasRenderingContext2D, x: number, y: number, radius: number): void {
  context.fillStyle = "rgba(0,0,0,0.58)";
  context.beginPath();
  context.arc(x + radius * 0.22, y + radius * 0.28, radius, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "rgba(112,126,128,0.72)";
  context.beginPath();
  context.arc(x, y, radius * 0.72, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "rgba(214,226,220,0.28)";
  context.beginPath();
  context.arc(x - radius * 0.22, y - radius * 0.25, radius * 0.24, 0, Math.PI * 2);
  context.fill();
}

function rustStreaks(
  context: CanvasRenderingContext2D,
  size: number,
  random: () => number,
  count: number,
): void {
  for (let index = 0; index < count; index += 1) {
    const x = random() * size;
    const y = random() * size * 0.35;
    const length = size * (0.12 + random() * 0.35);
    const width = 2 + random() * 7;
    const gradient = context.createLinearGradient(x, y, x, y + length);
    gradient.addColorStop(0, "rgba(122,65,31,0.24)");
    gradient.addColorStop(0.7, "rgba(74,39,23,0.13)");
    gradient.addColorStop(1, "rgba(0,0,0,0)");
    context.fillStyle = gradient;
    context.fillRect(x - width / 2, y, width, length);
  }
}

function grimeLines(
  context: CanvasRenderingContext2D,
  size: number,
  random: () => number,
  count: number,
): void {
  context.fillStyle = "rgba(0,0,0,0.18)";
  for (let index = 0; index < count; index += 1) {
    context.fillRect(random() * size, random() * size, 12 + random() * 82, 1 + random() * 8);
  }
}

function createFloorTileCanvas(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("2d context unavailable");
  const random = seededRandom(0x5101);
  const size = 512;
  {
    fillNoisyBase(context, size, [31, 36, 38], 7, random);
    stains(context, size, random, 18, ["rgba(5,7,8,0.34)", "rgba(20,23,22,0.18)"], size * 0.26);
    stains(context, size, random, 8, ["rgba(103,59,31,0.2)", "rgba(45,28,18,0.12)"], size * 0.16);

    context.fillStyle = "rgba(8,10,11,0.92)";
    context.fillRect(0, 0, size, 12);
    context.fillRect(0, size - 12, size, 12);
    context.fillRect(0, 0, 12, size);
    context.fillRect(size - 12, 0, 12, size);
    context.fillStyle = "rgba(91,105,107,0.34)";
    context.fillRect(14, 14, size - 28, 3);
    context.fillRect(14, size - 17, size - 28, 2);
    context.fillRect(14, 14, 3, size - 28);
    context.fillRect(size - 17, 14, 2, size - 28);

    context.strokeStyle = "rgba(8,10,11,0.62)";
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(size * 0.34, 18);
    context.lineTo(size * 0.34, size - 18);
    context.moveTo(18, size * 0.63);
    context.lineTo(size - 18, size * 0.63);
    context.stroke();
    context.strokeStyle = "rgba(113,127,127,0.18)";
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(size * 0.34 + 4, 20);
    context.lineTo(size * 0.34 + 4, size - 20);
    context.moveTo(20, size * 0.63 + 4);
    context.lineTo(size - 20, size * 0.63 + 4);
    context.stroke();

    for (const x of [34, size - 34]) {
      for (const y of [34, size - 34]) rivet(context, x, y, 7);
    }
    for (const x of [size * 0.34, size * 0.66]) {
      rivet(context, x, size * 0.63, 5);
    }

    context.fillStyle = "rgba(135,151,149,0.08)";
    for (let index = 0; index < 26; index += 1) {
      context.fillRect(random() * size, random() * size, 3 + random() * 18, 1 + random() * 3);
    }
    scratches(context, size, random, 68, "rgba(142,158,154,0.16)");
    grimeLines(context, size, random, 18);

    const shade = context.createLinearGradient(0, 0, size, size);
    shade.addColorStop(0, "rgba(255,255,255,0.07)");
    shade.addColorStop(0.52, "rgba(0,0,0,0)");
    shade.addColorStop(1, "rgba(0,0,0,0.26)");
    context.fillStyle = shade;
    context.fillRect(0, 0, size, size);
  }
  return canvas;
}

export function createFloorTexture(): CanvasTexture {
  const tile = createFloorTileCanvas();
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1024;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("2d context unavailable");
  for (const [quadrantX, quadrantY, quarterTurns] of [
    [0, 0, 0],
    [1, 0, 1],
    [1, 1, 2],
    [0, 1, 3],
  ] as const) {
    context.save();
    context.translate(quadrantX * 512 + 256, quadrantY * 512 + 256);
    context.rotate((quarterTurns * Math.PI) / 2);
    context.drawImage(tile, -256, -256);
    context.restore();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

export function createCeilingTexture(): CanvasTexture {
  return makeTexture(512, 0x5201, (context, size, random) => {
    fillNoisyBase(context, size, [22, 27, 30], 8, random);
    stains(context, size, random, 24, ["rgba(0,0,0,0.36)", "rgba(18,19,18,0.2)"], size * 0.22);
    context.fillStyle = "rgba(5,7,8,0.88)";
    context.fillRect(0, 0, size, 18);
    context.fillRect(0, size - 18, size, 18);
    for (const y of [size * 0.28, size * 0.68]) {
      context.fillStyle = "rgba(6,8,9,0.72)";
      context.fillRect(0, y - 8, size, 16);
      context.fillStyle = "rgba(95,108,110,0.2)";
      context.fillRect(0, y + 8, size, 2);
    }
    for (let x = 42; x < size; x += 82) {
      context.fillStyle = "rgba(3,4,5,0.78)";
      context.fillRect(x, size * 0.34, 20, size * 0.25);
      context.fillStyle = "rgba(82,93,95,0.22)";
      context.fillRect(x + 3, size * 0.34, 2, size * 0.25);
    }
    for (const x of [32, size - 32]) {
      for (const y of [32, size - 32]) rivet(context, x, y, 5);
    }
    rustStreaks(context, size, random, 22);
    scratches(context, size, random, 42, "rgba(99,114,116,0.12)");
  });
}

export function createHardWallTexture(): CanvasTexture {
  return makeTexture(512, 0x5202, (context, size, random) => {
    fillNoisyBase(context, size, [43, 50, 54], 8, random);
    stains(context, size, random, 16, ["rgba(4,6,7,0.3)", "rgba(16,20,21,0.18)"], size * 0.2);

    context.fillStyle = "rgba(8,11,13,0.76)";
    context.fillRect(0, 0, size, 32);
    context.fillRect(0, size - 38, size, 38);
    context.fillStyle = "rgba(107,121,124,0.2)";
    context.fillRect(0, 31, size, 3);
    context.fillRect(0, size - 39, size, 2);

    for (const x of [0, size / 3, (size / 3) * 2, size - 5]) {
      context.fillStyle = "rgba(7,10,12,0.82)";
      context.fillRect(x, 0, 7, size);
      context.fillStyle = "rgba(111,126,130,0.18)";
      context.fillRect(x + 7, 0, 2, size);
    }

    for (const x of [42, size / 3 + 42, (size / 3) * 2 + 42, size - 42]) {
      for (const y of [58, size - 58]) rivet(context, x, y, 7);
    }

    context.fillStyle = "rgba(8,10,12,0.42)";
    context.fillRect(size * 0.08, size * 0.42, size * 0.84, 10);
    context.fillStyle = "rgba(115,129,131,0.12)";
    context.fillRect(size * 0.08, size * 0.42 + 10, size * 0.84, 2);

    rustStreaks(context, size, random, 34);
    scratches(context, size, random, 82, "rgba(127,145,148,0.13)");
    grimeLines(context, size, random, 20);

    const shade = context.createLinearGradient(0, 0, 0, size);
    shade.addColorStop(0, "rgba(255,255,255,0.08)");
    shade.addColorStop(0.58, "rgba(0,0,0,0)");
    shade.addColorStop(1, "rgba(0,0,0,0.34)");
    context.fillStyle = shade;
    context.fillRect(0, 0, size, size);
  });
}

export function createCargoTexture(): CanvasTexture {
  return makeTexture(512, 0x5303, (context, size, random) => {
    fillNoisyBase(context, size, [104, 78, 48], 10, random);
    stains(context, size, random, 14, ["rgba(31,20,13,0.28)", "rgba(64,43,25,0.16)"], size * 0.2);

    context.strokeStyle = "rgba(31,24,18,0.95)";
    context.lineWidth = 44;
    context.strokeRect(18, 18, size - 36, size - 36);
    context.strokeStyle = "rgba(151,115,70,0.42)";
    context.lineWidth = 5;
    context.strokeRect(52, 52, size - 104, size - 104);

    context.fillStyle = "rgba(47,34,23,0.5)";
    context.fillRect(size * 0.13, size * 0.16, size * 0.74, size * 0.18);
    context.fillRect(size * 0.13, size * 0.72, size * 0.74, size * 0.12);
    context.fillStyle = "rgba(184,147,91,0.14)";
    context.fillRect(size * 0.15, size * 0.18, size * 0.7, 4);

    context.save();
    context.beginPath();
    context.rect(42, size * 0.53, size - 84, 58);
    context.clip();
    context.fillStyle = "rgba(24,20,15,0.86)";
    context.fillRect(42, size * 0.53, size - 84, 58);
    for (let x = -size; x < size * 2; x += 54) {
      context.fillStyle = "rgba(205,153,45,0.72)";
      context.beginPath();
      context.moveTo(x, size * 0.53 + 58);
      context.lineTo(x + 27, size * 0.53 + 58);
      context.lineTo(x + 81, size * 0.53);
      context.lineTo(x + 54, size * 0.53);
      context.closePath();
      context.fill();
    }
    context.restore();

    context.fillStyle = "rgba(13,11,9,0.52)";
    context.fillRect(size * 0.34, size * 0.25, size * 0.32, 52);
    context.fillStyle = "rgba(198,207,190,0.28)";
    context.fillRect(size * 0.36, size * 0.27, size * 0.28, 11);
    context.fillRect(size * 0.36, size * 0.31, size * 0.18, 7);

    for (const x of [54, size - 54]) {
      for (const y of [54, size - 54]) rivet(context, x, y, 8);
    }
    rustStreaks(context, size, random, 20);
    scratches(context, size, random, 72, "rgba(226,190,131,0.14)");
    grimeLines(context, size, random, 16);
  });
}

export function createPlasmaBlastTexture(): CanvasTexture {
  return makeTexture(256, 0x5605, (context, size, random) => {
    const noise = new Float32Array(size * size);
    for (let index = 0; index < noise.length; index += 1) noise[index] = random();
    const smoothed = new Float32Array(size * size);
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        let sum = 0;
        let count = 0;
        for (let dy = -2; dy <= 2; dy += 1) {
          const yy = y + dy;
          if (yy < 0 || yy >= size) continue;
          for (let dx = -2; dx <= 2; dx += 1) {
            const xx = x + dx;
            if (xx < 0 || xx >= size) continue;
            sum += noise[yy * size + xx] ?? 0;
            count += 1;
          }
        }
        smoothed[y * size + x] = sum / count;
      }
    }

    const image = context.createImageData(size, size);
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const noiseIndex = y * size + x;
        const nx = (x / (size - 1)) * 2 - 1;
        const ny = (y / (size - 1)) * 2 - 1;
        const edge = Math.max(Math.abs(nx), Math.abs(ny));
        const radial = Math.sqrt(nx * nx + ny * ny);
        const turbulence = 0.62 + (smoothed[noiseIndex] ?? 0) * 0.5 + (noise[noiseIndex] ?? 0) * 0.08;
        const squareFalloff = Math.max(0, Math.min(1, (0.98 - edge) / 0.48));
        const core = Math.max(0, 1 - radial * 1.25);
        const alpha = Math.max(
          0,
          Math.min(1, (squareFalloff * 0.58 + core * 0.32) * turbulence),
        );
        const index = noiseIndex * 4;
        image.data[index] = 210;
        image.data[index + 1] = 255;
        image.data[index + 2] = 248;
        image.data[index + 3] = Math.round(alpha * 255);
      }
    }
    context.putImageData(image, 0, 0);

    context.lineCap = "round";
    for (let index = 0; index < 18; index += 1) {
      const vertical = index % 2 === 0;
      const offset = size * (0.24 + random() * 0.52);
      const start = size * (0.08 + random() * 0.18);
      const end = size * (0.72 + random() * 0.2);
      context.strokeStyle = `rgba(255,255,255,${0.04 + random() * 0.1})`;
      context.lineWidth = 1 + random() * 2.6;
      context.beginPath();
      if (vertical) {
        context.moveTo(offset, start);
        context.bezierCurveTo(
          offset + (random() - 0.5) * 26,
          size * 0.38,
          offset + (random() - 0.5) * 26,
          size * 0.62,
          offset + (random() - 0.5) * 18,
          end,
        );
      } else {
        context.moveTo(start, offset);
        context.bezierCurveTo(
          size * 0.38,
          offset + (random() - 0.5) * 26,
          size * 0.62,
          offset + (random() - 0.5) * 26,
          end,
          offset + (random() - 0.5) * 18,
        );
      }
      context.stroke();
    }
  });
}

export function createOrganicTexture(): CanvasTexture {
  return makeTexture(512, 0x5404, (context, size, random) => {
    fillNoisyBase(context, size, [24, 50, 34], 13, random);
    stains(context, size, random, 46, ["rgba(75,108,61,0.24)", "rgba(20,43,27,0.18)"], size * 0.16);
    stains(context, size, random, 24, ["rgba(7,17,11,0.44)", "rgba(8,27,16,0.24)"], size * 0.18);

    context.lineCap = "round";
    for (let index = 0; index < 38; index += 1) {
      const x = random() * size;
      const y = random() * size;
      const length = size * (0.12 + random() * 0.24);
      const drift = (random() - 0.5) * size * 0.22;
      context.strokeStyle = index % 3 === 0 ? "rgba(96,137,82,0.18)" : "rgba(5,20,12,0.32)";
      context.lineWidth = 1.5 + random() * 4.5;
      context.beginPath();
      context.moveTo(x, y);
      context.bezierCurveTo(
        x + length * 0.3,
        y + drift,
        x + length * 0.7,
        y - drift,
        x + length,
        y + (random() - 0.5) * size * 0.18,
      );
      context.stroke();
    }

    for (let index = 0; index < 54; index += 1) {
      const x = random() * size;
      const y = random() * size;
      const radius = 2 + random() * 9;
      const gradient = context.createRadialGradient(x - radius * 0.3, y - radius * 0.35, 0.5, x, y, radius);
      gradient.addColorStop(0, "rgba(154,190,122,0.32)");
      gradient.addColorStop(0.45, "rgba(67,103,55,0.26)");
      gradient.addColorStop(1, "rgba(4,14,8,0.08)");
      context.fillStyle = gradient;
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fill();
    }

    scratches(context, size, random, 24, "rgba(151,193,129,0.12)");
  });
}

/**
 * Equirectangular reactor surroundings for `scene.environment`. The top image row
 * is the upward direction, and every glow is repeated one image width to each side
 * so the horizontal wrap has no seam.
 */
export function createReactorEnvironmentTexture(): Texture {
  const width = 512;
  const height = 256;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("2D canvas is unavailable for the reactor environment");
  const heightGradient = context.createLinearGradient(0, 0, 0, height);
  heightGradient.addColorStop(0, "#26313d");
  heightGradient.addColorStop(0.45, "#1b2025");
  heightGradient.addColorStop(0.62, "#17110d");
  heightGradient.addColorStop(1, "#0c0806");
  context.fillStyle = heightGradient;
  context.fillRect(0, 0, width, height);

  const glow = (centerX: number, centerY: number, radius: number, color: string) => {
    for (const offset of [-width, 0, width]) {
      const gradient = context.createRadialGradient(centerX + offset, centerY, 0, centerX + offset, centerY, radius);
      gradient.addColorStop(0, color);
      gradient.addColorStop(1, "rgba(0,0,0,0)");
      context.fillStyle = gradient;
      context.fillRect(centerX + offset - radius, centerY - radius, radius * 2, radius * 2);
    }
  };
  for (const azimuth of [0.12, 0.46, 0.8]) glow(azimuth * width, height * 0.58, width * 0.22, "rgba(255,96,24,0.7)");
  for (const azimuth of [0.05, 0.3, 0.55, 0.8]) glow(azimuth * width, height * 0.1, width * 0.08, "rgba(196,222,255,0.85)");
  glow(width * 0.95, height * 0.5, width * 0.16, "rgba(120,178,255,0.45)");

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

type PowerupPictogramType = "bomb-capacity" | "blast-range" | "speed" | "bomb-kick";

function pictogramCanvas(painter: (context: CanvasRenderingContext2D, size: number) => void): CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("2D canvas is unavailable for powerup pictograms");
  painter(context, size);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function pictogramBacking(context: CanvasRenderingContext2D, size: number, color: string): void {
  const center = size / 2;
  const gradient = context.createRadialGradient(center, center, size * 0.08, center, center, size * 0.46);
  gradient.addColorStop(0, color);
  gradient.addColorStop(0.75, color);
  gradient.addColorStop(1, "rgba(0,0,0,0)");
  context.fillStyle = gradient;
  context.beginPath();
  context.arc(center, center, size * 0.46, 0, Math.PI * 2);
  context.fill();
}

function drawBombIcon(context: CanvasRenderingContext2D, size: number): void {
  const unit = size / 128;
  context.fillStyle = "#0c1016";
  context.strokeStyle = "#0c1016";
  context.beginPath();
  context.arc(64 * unit, 76 * unit, 34 * unit, 0, Math.PI * 2);
  context.fill();
  context.beginPath();
  context.roundRect(52 * unit, 32 * unit, 24 * unit, 14 * unit, 4 * unit);
  context.fill();
  context.lineWidth = 6 * unit;
  context.lineCap = "round";
  context.beginPath();
  context.moveTo(64 * unit, 32 * unit);
  context.quadraticCurveTo(72 * unit, 16 * unit, 88 * unit, 14 * unit);
  context.stroke();
  context.lineWidth = 4 * unit;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, -0.7]] as const) {
    context.beginPath();
    context.moveTo((88 + dx * 5) * unit, (14 + dy * 5) * unit);
    context.lineTo((88 + dx * 13) * unit, (14 + dy * 13) * unit);
    context.stroke();
  }
  context.fillStyle = "rgba(255,255,255,0.28)";
  context.beginPath();
  context.ellipse(52 * unit, 62 * unit, 9 * unit, 13 * unit, 0.6, 0, Math.PI * 2);
  context.fill();
}

function drawFlameIcon(context: CanvasRenderingContext2D, size: number): void {
  const unit = size / 128;
  context.fillStyle = "#0c1016";
  context.beginPath();
  context.moveTo(64 * unit, 10 * unit);
  context.bezierCurveTo(78 * unit, 30 * unit, 96 * unit, 44 * unit, 96 * unit, 74 * unit);
  context.bezierCurveTo(96 * unit, 100 * unit, 82 * unit, 116 * unit, 64 * unit, 116 * unit);
  context.bezierCurveTo(46 * unit, 116 * unit, 32 * unit, 100 * unit, 32 * unit, 74 * unit);
  context.bezierCurveTo(32 * unit, 56 * unit, 42 * unit, 44 * unit, 50 * unit, 30 * unit);
  context.bezierCurveTo(54 * unit, 40 * unit, 58 * unit, 44 * unit, 62 * unit, 46 * unit);
  context.bezierCurveTo(60 * unit, 34 * unit, 60 * unit, 22 * unit, 64 * unit, 10 * unit);
  context.closePath();
  context.fill();
  context.fillStyle = "rgba(255,255,255,0.3)";
  context.beginPath();
  context.moveTo(64 * unit, 62 * unit);
  context.bezierCurveTo(72 * unit, 74 * unit, 78 * unit, 82 * unit, 78 * unit, 92 * unit);
  context.bezierCurveTo(78 * unit, 104 * unit, 72 * unit, 110 * unit, 64 * unit, 110 * unit);
  context.bezierCurveTo(56 * unit, 110 * unit, 50 * unit, 104 * unit, 50 * unit, 92 * unit);
  context.bezierCurveTo(50 * unit, 82 * unit, 56 * unit, 72 * unit, 64 * unit, 62 * unit);
  context.closePath();
  context.fill();
}

function drawSpeedIcon(context: CanvasRenderingContext2D, size: number): void {
  const unit = size / 128;
  context.fillStyle = "#0c1016";
  context.beginPath();
  context.moveTo(72 * unit, 12 * unit);
  context.lineTo(42 * unit, 66 * unit);
  context.lineTo(59 * unit, 66 * unit);
  context.lineTo(50 * unit, 114 * unit);
  context.lineTo(88 * unit, 54 * unit);
  context.lineTo(69 * unit, 54 * unit);
  context.closePath();
  context.fill();
  context.fillStyle = "rgba(255,255,255,0.3)";
  context.beginPath();
  context.moveTo(68 * unit, 24 * unit);
  context.lineTo(54 * unit, 56 * unit);
  context.lineTo(60 * unit, 56 * unit);
  context.lineTo(70 * unit, 30 * unit);
  context.closePath();
  context.fill();
}

/** Camera-facing pictogram for a powerup pickup: colored backing disc plus a dark icon. */
function drawKickIcon(context: CanvasRenderingContext2D, size: number): void {
  drawBombIcon(context, size);
  const unit = size / 128;
  context.strokeStyle = "#0c1016";
  context.lineWidth = 7 * unit;
  context.lineCap = "round";
  for (const [y, length] of [[58, 22], [76, 30], [94, 22]] as const) {
    context.beginPath();
    context.moveTo(30 * unit, y * unit);
    context.lineTo((30 - length) * unit, y * unit);
    context.stroke();
  }
}

export function createPowerupPictogramTexture(type: PowerupPictogramType): CanvasTexture {
  return pictogramCanvas((context, size) => {
    if (type === "bomb-capacity") {
      pictogramBacking(context, size, "rgba(57,200,255,0.92)");
      drawBombIcon(context, size);
    } else if (type === "blast-range") {
      pictogramBacking(context, size, "rgba(255,210,58,0.92)");
      drawFlameIcon(context, size);
    } else if (type === "bomb-kick") {
      pictogramBacking(context, size, "rgba(196,110,255,0.92)");
      drawKickIcon(context, size);
    } else {
      pictogramBacking(context, size, "rgba(124,255,90,0.92)");
      drawSpeedIcon(context, size);
    }
  });
}
