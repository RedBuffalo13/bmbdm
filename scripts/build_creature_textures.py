"""Generate tileable PBR texture sets for the creature materials.

Outputs go to `assets/generated/textures/creatures/` and are loaded by the Baku
creature generator. Every map tiles seamlessly so it can repeat over the
smart-projected UV islands of the remeshed bodies.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

OUTPUT_ROOT = Path("assets/generated/textures/creatures")
SEED = 20261226


def value_noise(size: int, cells: int, rng: np.random.Generator) -> np.ndarray:
    grid = rng.random((cells, cells), dtype=np.float32)
    coordinates = np.arange(size, dtype=np.float32) * cells / size
    lower = np.floor(coordinates).astype(np.int64) % cells
    upper = (lower + 1) % cells
    weight = coordinates - np.floor(coordinates)
    weight = weight * weight * (3 - 2 * weight)
    rows = grid[np.ix_(lower, lower)] * (1 - weight)[None, :] + grid[np.ix_(lower, upper)] * weight[None, :]
    cols = grid[np.ix_(upper, lower)] * (1 - weight)[None, :] + grid[np.ix_(upper, upper)] * weight[None, :]
    return rows * (1 - weight)[:, None] + cols * weight[:, None]


def fbm(size: int, base_cells: int, octaves: int, rng: np.random.Generator, gain: float = 0.5) -> np.ndarray:
    total = np.zeros((size, size), dtype=np.float32)
    weight = 1.0
    norm = 0.0
    for octave in range(octaves):
        total += weight * value_noise(size, base_cells * 2**octave, rng)
        norm += weight
        weight *= gain
    return total / norm


def ridge(field: np.ndarray, width: float) -> np.ndarray:
    """Thin lines along the mid-values of a noise field: veins and cracks."""
    return np.clip(1 - np.abs(field - 0.5) / width, 0, 1)


def normal_map(height: np.ndarray, strength: float) -> np.ndarray:
    dx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * strength
    dy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * strength
    vectors = np.stack((-dx, dy, np.ones_like(height)), axis=-1)
    vectors /= np.linalg.norm(vectors, axis=-1, keepdims=True)
    return vectors * 0.5 + 0.5


def save(name: str, pixels: np.ndarray) -> None:
    OUTPUT_ROOT.mkdir(parents=True, exist_ok=True)
    path = OUTPUT_ROOT / f"{name}.png"
    image = np.clip(pixels * 255 + 0.5, 0, 255).astype(np.uint8)
    Image.fromarray(image, "RGB").save(path, optimize=True)
    print(f"{path}: {path.stat().st_size} bytes")


def occlusion_roughness_metalness(roughness: np.ndarray) -> np.ndarray:
    height, width = roughness.shape
    return np.stack((np.ones((height, width), dtype=np.float32), roughness, np.zeros((height, width), dtype=np.float32)), axis=-1)


def flesh_set(rng: np.random.Generator) -> None:
    size = 1024
    mottle = np.clip((fbm(size, 4, 6, rng) - 0.5) * 2.4 + 0.5, 0, 1)
    pores = np.clip((fbm(size, 32, 4, rng) - 0.5) * 1.8 + 0.5, 0, 1)
    veins = ridge(fbm(size, 6, 4, rng), 0.035) * (fbm(size, 3, 2, rng) > 0.5)
    bruises = np.clip(fbm(size, 2, 3, rng) * 1.6 - 0.3, 0, 1)

    red = 0.24 + 0.20 * mottle - 0.12 * bruises - 0.10 * veins
    green = 0.030 + 0.035 * pores - 0.010 * bruises
    blue = 0.040 + 0.055 * pores + 0.070 * bruises - 0.012 * veins
    color = np.clip(np.stack((red, green, blue), axis=-1) + veins[..., None] * np.array([0.20, 0.06, 0.08]), 0, 1)
    save("flesh_color", color)
    wet_color = np.clip(color * np.array([0.42, 0.42, 0.50]), 0, 1)
    save("membrane_color", wet_color)
    dark_color = np.clip(color * np.array([0.30, 0.34, 0.42]), 0, 1)
    save("flesh_dark_color", dark_color)

    height = 0.55 * mottle + 0.35 * pores + 0.5 * veins
    save("flesh_normal", normal_map(height, 9.0))
    save("flesh_orm", occlusion_roughness_metalness(np.clip(0.62 - 0.22 * pores + 0.10 * bruises, 0.2, 0.9)))
    save("membrane_orm", occlusion_roughness_metalness(np.clip(0.30 - 0.12 * pores, 0.08, 0.6)))


def bone_set(rng: np.random.Generator) -> None:
    size = 512
    grain = fbm(size, 8, 5, rng)
    cracks = ridge(fbm(size, 5, 3, rng), 0.03)
    shade = np.clip(0.6 * grain + 0.4, 0, 1)
    color = np.stack((0.52 + 0.20 * shade, 0.47 + 0.18 * shade, 0.34 + 0.14 * shade), axis=-1)
    color -= cracks[..., None] * np.array([0.18, 0.16, 0.12])
    save("bone_color", np.clip(color, 0, 1))
    save("bone_normal", normal_map(0.6 * grain + 0.8 * cracks, 7.0))
    save("bone_orm", occlusion_roughness_metalness(np.clip(0.62 - 0.15 * grain, 0.3, 0.9)))


def slime_set(rng: np.random.Generator) -> None:
    size = 1024
    blobs = fbm(size, 3, 5, rng)
    cells = np.clip((fbm(size, 6, 4, rng) - 0.48) * 1.8, 0, 1)
    fine = fbm(size, 48, 3, rng)
    glow = np.clip(cells * (0.35 + blobs * 0.9), 0, 1)
    red = 0.02 + 0.10 * glow
    green = 0.20 + 0.60 * glow - 0.08 * (1 - blobs)
    blue = 0.015 + 0.05 * glow
    slime_color = np.clip(np.stack((red, green, blue), axis=-1), 0, 1)
    save("slime_color", slime_color)
    save("slime_dark_color", np.clip(slime_color * np.array([0.45, 0.42, 0.55]), 0, 1))
    save("slime_normal", normal_map(0.8 * blobs + 0.5 * cells + 0.25 * fine, 10.0))
    save("slime_orm", occlusion_roughness_metalness(np.clip(0.16 - 0.08 * glow + 0.06 * fine, 0.04, 0.4)))


def egg_set(rng: np.random.Generator) -> None:
    size = 512
    mottle = fbm(size, 4, 5, rng)
    veins = ridge(fbm(size, 6, 4, rng), 0.04)
    color = np.stack((0.30 + 0.22 * mottle - 0.10 * veins, 0.40 + 0.22 * mottle - 0.08 * veins, 0.10 + 0.10 * mottle), axis=-1)
    save("egg_color", np.clip(color, 0, 1))
    save("egg_normal", normal_map(0.7 * mottle + 0.6 * veins, 9.0))
    save("egg_orm", occlusion_roughness_metalness(np.clip(0.34 - 0.08 * veins + 0.08 * mottle, 0.15, 0.6)))


def main() -> int:
    rng = np.random.default_rng(SEED)
    flesh_set(rng)
    bone_set(rng)
    slime_set(rng)
    egg_set(rng)
    return 0


if __name__ == "__main__":
    sys.exit(main())
