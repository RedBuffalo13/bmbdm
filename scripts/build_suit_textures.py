"""Compose the player-suit PBR texture set from CC0 scanned materials.

Scanned maps come from `assets/source/scanned/` (see `manifest.json` there for
sources and checksums). Each output keeps the scanned surface detail and is
tinted to the suit's linear base colors. Outputs are written to
`assets/generated/textures/suit/` and loaded by the Baku suit generator.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

SCAN_ROOT = Path("assets/source/scanned")
OUTPUT_ROOT = Path("assets/generated/textures/suit")


def linear_to_srgb(linear: tuple[float, float, float]) -> np.ndarray:
    values = np.asarray(linear, dtype=np.float32)
    return np.where(values <= 0.0031308, 12.92 * values, 1.055 * np.power(values, 1 / 2.4) - 0.055)


def load(asset: str, kind: str) -> np.ndarray:
    image = Image.open(SCAN_ROOT / asset / kind).convert("RGB")
    return np.asarray(image, dtype=np.float32) / 255


def save(name: str, pixels: np.ndarray) -> None:
    OUTPUT_ROOT.mkdir(parents=True, exist_ok=True)
    path = OUTPUT_ROOT / f"{name}.png"
    Image.fromarray(np.clip(pixels * 255 + 0.5, 0, 255).astype(np.uint8), "RGB").save(path, optimize=True)
    print(f"{path}: {path.stat().st_size} bytes")


def circular_lowpass(scanned: np.ndarray, sigma: float) -> np.ndarray:
    """Gaussian low-pass via FFT. Circular convolution keeps tileable textures seamless."""
    height, width = scanned.shape[:2]
    fy = np.fft.fftfreq(height)[:, None]
    fx = np.fft.fftfreq(width)[None, :]
    transfer = np.exp(-2 * (np.pi**2) * (sigma**2) * (fx**2 + fy**2))
    channels = scanned.shape[2] if scanned.ndim == 3 else 1
    flat = scanned.reshape(height, width, channels)
    out = np.empty_like(flat)
    for channel in range(channels):
        out[..., channel] = np.real(np.fft.ifft2(np.fft.fft2(flat[..., channel]) * transfer))
    return out.reshape(scanned.shape).astype(np.float32)


def surface_detail(scanned: np.ndarray, sigma: float, low_strength: float, high_strength: float) -> np.ndarray:
    """Split the scan into frequency bands: big stains are attenuated to low_strength
    while fine grain and scratches keep high_strength. Result mean is normalized to 1
    per channel so the target tint brightness is preserved."""
    mean = np.maximum(scanned.reshape(-1, scanned.shape[-1]).mean(axis=0), 1e-3)
    low = circular_lowpass(scanned, sigma) / mean
    high = scanned / np.maximum(circular_lowpass(scanned, sigma), 1e-3)
    detail = 1 + (low - 1) * low_strength + (high - 1) * high_strength
    detail /= np.maximum(detail.reshape(-1, detail.shape[-1]).mean(axis=0), 1e-3)
    return detail.astype(np.float32)


def tinted(scanned: np.ndarray, base: tuple[float, float, float], sigma: float = 40.0, low: float = 0.25, high: float = 0.85) -> np.ndarray:
    detail = surface_detail(scanned, sigma, low, high)
    return linear_to_srgb(base) * detail


def occlusion_roughness_metalness(roughness: np.ndarray, roughness_scale: float, metalness: np.ndarray | float) -> np.ndarray:
    height, width = roughness.shape
    occlusion = np.ones((height, width), dtype=np.float32)
    return np.stack((occlusion, np.clip(roughness * roughness_scale, 0, 1), np.broadcast_to(metalness, (height, width))), axis=-1)


def luminance(asset: str) -> np.ndarray:
    return load(asset, "Color").mean(axis=2)


def gray(asset: str, kind: str) -> np.ndarray:
    return load(asset, kind)[..., 0]


def main() -> int:
    armor = load("Metal010", "Color")
    save("armor_white_color", tinted(armor, (0.80, 0.78, 0.72), sigma=48, low=0.35, high=0.75))
    save("armor_shadow_color", tinted(armor, (0.34, 0.35, 0.33), sigma=48, low=0.35, high=0.75))
    save("armor_normal", load("Metal010", "NormalGL"))
    # Painted armor is a dielectric coating: bare-metal scans would read as solid
    # metal, so the metalness channel is compressed towards zero.
    save("armor_orm", occlusion_roughness_metalness(gray("Metal010", "Roughness"), 0.85, gray("Metal010", "Metalness") * 0.2))

    fabric = luminance("Fabric019")
    save("fabric_color", tinted(np.repeat(fabric[..., None], 3, axis=2), (0.56, 0.55, 0.50)))
    save("joint_color", tinted(np.repeat(fabric[..., None], 3, axis=2), (0.035, 0.045, 0.048)))
    save("fabric_normal", load("Fabric019", "NormalGL"))
    save("fabric_orm", occlusion_roughness_metalness(gray("Fabric019", "Roughness"), 0.82, 0.0))

    rubber = load("Rubber001", "Color")
    save("rubber_color", tinted(rubber, (0.018, 0.025, 0.027)))
    save("rubber_normal", load("Rubber001", "NormalGL"))
    save("rubber_orm", occlusion_roughness_metalness(gray("Rubber001", "Roughness"), 1.0, 0.0))

    steel = load("Metal010", "Color")
    save("steel_color", tinted(steel, (0.11, 0.135, 0.14)))
    save("steel_normal", load("Metal010", "NormalGL"))
    save("steel_orm", occlusion_roughness_metalness(gray("Metal010", "Roughness"), 1.1, gray("Metal010", "Metalness")))
    return 0


if __name__ == "__main__":
    sys.exit(main())
