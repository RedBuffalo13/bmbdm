"""Download CC0 material maps from ambientCG into assets/source/scanned.

Downloaded archives are untrusted data. Members are never executed; only JPEG map
files that match the expected name pattern are written, under fixed names.
"""
import hashlib
import io
import json
import re
import sys
import urllib.request
import zipfile
from pathlib import Path

SOURCE = "https://ambientcg.com/get?file={asset}_1K-JPG.zip"
LICENSE = "CC0"
MAPS = ("Color", "NormalGL", "Roughness", "Metalness", "AmbientOcclusion")
MAX_ARCHIVE_BYTES = 40 * 1024 * 1024
MAX_IMAGE_BYTES = 8 * 1024 * 1024
JPEG_MAGIC = b"\xff\xd8\xff"


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def fetch(url: str, limit: int) -> tuple[bytes, str]:
    request = urllib.request.Request(url, headers={"User-Agent": "bmbdm-asset-sourcing/1.0"})
    with urllib.request.urlopen(request, timeout=60) as response:
        if response.status != 200:
            raise RuntimeError(f"{url}: HTTP {response.status}")
        final_url = response.geturl()
        data = response.read(limit + 1)
    if len(data) > limit or len(data) <= 0:
        raise RuntimeError(f"{url}: unexpected size {len(data)}")
    return data, final_url


def allowed_member(asset: str, name: str) -> str | None:
    match = re.fullmatch(rf"{asset}_1K-JPG_(Color|NormalGL|Roughness|Metalness|AmbientOcclusion)\.jpg", name)
    return match.group(1) if match else None


def main(assets: list[str], root: Path) -> int:
    root.mkdir(parents=True, exist_ok=True)
    manifest_path = root / "manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8")) if manifest_path.exists() else {"source": "ambientCG", "license": LICENSE, "assets": {}}
    failures = 0
    for asset in assets:
        url = SOURCE.format(asset=asset)
        try:
            archive, download_url = fetch(url, MAX_ARCHIVE_BYTES)
            if not archive.startswith(b"PK\x03\x04"):
                raise RuntimeError("response is not a zip archive")
            archive_sha = sha256(archive)
            target = root / asset
            target.mkdir(exist_ok=True)
            entry = {"url": url, "downloadUrl": download_url, "license": LICENSE, "archiveSha256": archive_sha, "archiveBytes": len(archive), "maps": {}}
            skipped = []
            with zipfile.ZipFile(io.BytesIO(archive)) as bundle:
                for info in bundle.infolist():
                    wanted = allowed_member(asset, info.filename)
                    if wanted is None:
                        skipped.append(info.filename)
                        continue
                    if info.file_size > MAX_IMAGE_BYTES:
                        raise RuntimeError(f"{info.filename}: too large")
                    data = bundle.read(info)
                    if not data.startswith(JPEG_MAGIC):
                        raise RuntimeError(f"{info.filename}: not a JPEG")
                    (target / wanted).write_bytes(data)
                    entry["maps"][wanted] = {"bytes": len(data), "sha256": sha256(data)}
            entry["skippedMembers"] = len(skipped)
            manifest["assets"][asset] = entry
            print(f"{asset}: {len(entry['maps'])} maps, archive {len(archive)} bytes, skipped {len(skipped)} non-map members")
        except Exception as error:
            failures += 1
            print(f"{asset}: FAILED {type(error).__name__}: {error}")
    manifest_path.write_text(json.dumps(manifest, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:], Path("assets/source/scanned")))
