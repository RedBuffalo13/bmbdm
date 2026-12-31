"""Re-encode the images embedded in a glTF binary at a controlled quality.

The Baku exporter re-encodes every image with its own JPEG settings, which lose
detail in normal maps. This script decodes each embedded image, writes it as
optimized PNG or as 4:4:4 JPEG at the given quality (default 92), keeps the smaller
result, and rebuilds the binary chunk.
Usage: `py scripts/compress_glb_textures.py IN.glb OUT.glb [JPEG_QUALITY]`.
"""
import io
import json
import struct
import sys
from pathlib import Path

from PIL import Image

JPEG_QUALITY = 92
CHUNK_ALIGNMENT = 4


def read_glb(path: Path) -> tuple[dict, bytes]:
    data = path.read_bytes()
    magic, version, length = struct.unpack_from("<4sII", data, 0)
    if magic != b"glTF" or version != 2 or length != len(data):
        raise ValueError(f"{path}: not a glTF 2.0 binary")
    json_length = struct.unpack_from("<I", data, 12)[0]
    document = json.loads(data[20 : 20 + json_length])
    binary_offset = 20 + json_length
    binary_length = struct.unpack_from("<I", data, binary_offset)[0]
    return document, data[binary_offset + 8 : binary_offset + 8 + binary_length]


def encode(data: bytes, quality: int) -> tuple[bytes, str]:
    with Image.open(io.BytesIO(data)) as source:
        # An opaque alpha channel carries no information and JPEG cannot store it.
        transparent = "A" in source.getbands() and source.getchannel("A").getextrema()[0] < 255
        image = source.convert("RGBA" if transparent else "RGB")
    png = io.BytesIO()
    image.save(png, format="PNG", optimize=True)
    if transparent:
        return png.getvalue(), "image/png"
    jpeg = io.BytesIO()
    image.save(jpeg, format="JPEG", quality=quality, subsampling=0, optimize=True)
    if len(png.getvalue()) <= len(jpeg.getvalue()):
        return png.getvalue(), "image/png"
    return jpeg.getvalue(), "image/jpeg"


def rebuild(document: dict, binary: bytes, quality: int) -> bytes:
    images = {image["bufferView"]: image for image in document.get("images", []) if "bufferView" in image}
    rebuilt = bytearray()
    for index, view in enumerate(document["bufferViews"]):
        original = binary[view.get("byteOffset", 0) : view.get("byteOffset", 0) + view["byteLength"]]
        data, mime = encode(original, quality) if index in images else (original, None)
        if mime:
            before = view["byteLength"]
            view["byteLength"] = len(data)
            images[index]["mimeType"] = mime
            print(f"image {images[index].get('name', index)}: {before} -> {len(data)} bytes ({mime})")
        rebuilt.extend(data)
        rebuilt.extend(bytes(-len(data) % CHUNK_ALIGNMENT))
        view["byteOffset"] = len(rebuilt) - len(data) - (-len(data) % CHUNK_ALIGNMENT)
    document["buffers"][0]["byteLength"] = len(rebuilt)
    rebuilt.extend(bytes(-len(rebuilt) % CHUNK_ALIGNMENT))
    text = json.dumps(document, separators=(",", ":")).encode("utf-8")
    text += b" " * (-len(text) % CHUNK_ALIGNMENT)
    total = 12 + 8 + len(text) + 8 + len(rebuilt)
    header = struct.pack("<4sII", b"glTF", 2, total)
    json_header = struct.pack("<II", len(text), 0x4E4F534A)
    binary_header = struct.pack("<II", len(rebuilt), 0x004E4942)
    return header + json_header + text + binary_header + bytes(rebuilt)


def main(source: str, target: str) -> int:
    document, binary = read_glb(Path(source))
    quality = int(sys.argv[3]) if len(sys.argv) > 3 else JPEG_QUALITY
    result = rebuild(document, binary, quality)
    Path(target).write_bytes(result)
    print(f"{target}: {len(result)} bytes")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1], sys.argv[2]))
