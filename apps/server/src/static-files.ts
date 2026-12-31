import { createReadStream, type Stats } from "node:fs";
import { stat } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import { pipeline } from "node:stream/promises";

const CONTENT_TYPES = new Map([
  [".css", "text/css; charset=utf-8"],
  [".gif", "image/gif"],
  [".glb", "model/gltf-binary"],
  [".html", "text/html; charset=utf-8"],
  [".ico", "image/x-icon"],
  [".jpeg", "image/jpeg"],
  [".jpg", "image/jpeg"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".map", "application/json; charset=utf-8"],
  [".png", "image/png"],
  [".svg", "image/svg+xml"],
  [".wasm", "application/wasm"],
  [".webp", "image/webp"],
]);

const COMPRESSIBLE_EXTENSIONS = new Set([
  ".css",
  ".glb",
  ".html",
  ".js",
  ".json",
  ".map",
  ".svg",
  ".wasm",
]);

function acceptsGzip(request: IncomingMessage): boolean {
  const headerValue = request.headers["accept-encoding"];
  const header = Array.isArray(headerValue) ? headerValue.join(",") : headerValue ?? "";
  return header.split(",").some((encoding) => {
    const parts = encoding.split(";").map((part) => part.trim().toLowerCase());
    if (parts[0] !== "gzip") return false;
    return !parts.slice(1).some((part) => /^q=0(?:\.0+)?$/.test(part));
  });
}

function entityTag(fileStat: Stats, compressed: boolean): string {
  const size = fileStat.size.toString(16);
  const modified = Math.round(fileStat.mtimeMs).toString(16);
  return `W/"${size}-${modified}${compressed ? "-gzip" : ""}"`;
}

function matchesEntityTag(headerValue: string | string[] | undefined, etag: string): boolean {
  const header = Array.isArray(headerValue) ? headerValue.join(",") : headerValue ?? "";
  return header.split(",").some((candidate) => {
    const value = candidate.trim();
    return value === "*" || value === etag;
  });
}

export function staticFilePath(root: string, requestPath: string): string | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(requestPath);
  } catch {
    return null;
  }
  if (!decoded.startsWith("/") || decoded.includes("\0")) return null;

  const rootPath = path.resolve(root);
  const relativePath = decoded === "/" ? "index.html" : decoded.slice(1);
  const filePath = path.resolve(rootPath, relativePath);
  if (filePath !== rootPath && !filePath.startsWith(rootPath + path.sep)) return null;
  return filePath;
}

export async function serveStaticFile(
  request: IncomingMessage,
  response: ServerResponse,
  root: string,
  requestPath: string,
): Promise<boolean> {
  const filePath = staticFilePath(root, requestPath);
  if (!filePath) return false;

  const fileStat = await stat(filePath).catch(() => null);
  if (!fileStat?.isFile()) return false;

  const extension = path.extname(filePath).toLowerCase();
  let bodyPath = filePath;
  let bodySize = fileStat.size;
  let compressed = false;
  if (COMPRESSIBLE_EXTENSIONS.has(extension) && acceptsGzip(request)) {
    const compressedStat = await stat(`${filePath}.gz`).catch(() => null);
    if (compressedStat?.isFile()) {
      bodyPath = `${filePath}.gz`;
      bodySize = compressedStat.size;
      compressed = true;
    }
  }

  const contentType = CONTENT_TYPES.get(extension) ?? "application/octet-stream";
  const cacheControl = requestPath.startsWith("/assets/")
    ? "public, max-age=31536000, immutable"
    : "no-cache";
  const etag = entityTag(fileStat, compressed);
  const validatorHeaders = {
    "cache-control": cacheControl,
    etag,
    "last-modified": fileStat.mtime.toUTCString(),
    vary: "accept-encoding",
  };
  if (matchesEntityTag(request.headers["if-none-match"], etag)) {
    response.writeHead(304, validatorHeaders);
    response.end();
    return true;
  }

  response.writeHead(200, {
    ...validatorHeaders,
    ...(compressed ? { "content-encoding": "gzip" } : {}),
    "content-length": bodySize,
    "content-type": contentType,
  });
  if (request.method === "HEAD") {
    response.end();
    return true;
  }

  try {
    await pipeline(createReadStream(bodyPath), response);
  } catch {
    if (!response.destroyed) response.destroy();
  }
  return true;
}
