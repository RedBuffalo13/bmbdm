import { createServer, get } from "node:http";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { serveStaticFile, staticFilePath } from "../src/static-files.js";

function requestRaw(url: string, headers: Record<string, string>) {
  return new Promise<{
    body: Buffer;
    headers: Record<string, string | string[] | undefined>;
    status: number | undefined;
  }>((resolve, reject) => {
    const request = get(url, { headers }, (response) => {
      const chunks: Buffer[] = [];
      response.on("data", (chunk: Buffer) => chunks.push(chunk));
      response.on("end", () => resolve({
        body: Buffer.concat(chunks),
        headers: response.headers,
        status: response.statusCode,
      }));
    });
    request.on("error", reject);
  });
}

describe("static file serving", () => {
  it("resolves index and nested files inside the static root", () => {
    const root = path.resolve("public");

    expect(staticFilePath(root, "/")).toBe(path.join(root, "index.html"));
    expect(staticFilePath(root, "/assets/index.js")).toBe(path.join(root, "assets", "index.js"));
  });

  it("rejects traversal, malformed escapes and null bytes", () => {
    const root = path.resolve("public");

    expect(staticFilePath(root, "/../secret.txt")).toBeNull();
    expect(staticFilePath(root, "/%2e%2e/secret.txt")).toBeNull();
    expect(staticFilePath(root, "/%E0%A4%A")).toBeNull();
    expect(staticFilePath(root, "/%00.txt")).toBeNull();
  });

  it("serves existing files over HTTP and returns false for missing files", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "bmbdm-static-"));
    const server = createServer((request, response) => {
      const pathname = new URL(request.url ?? "/", "http://localhost").pathname;
      void serveStaticFile(request, response, root, pathname).then((served) => {
        if (served) return;
        response.writeHead(404);
        response.end();
      });
    });

    try {
      await writeFile(path.join(root, "index.html"), "<h1>reactor</h1>");
      await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
      const address = server.address();
      if (typeof address !== "object" || !address) throw new Error("missing test server address");
      const base = `http://127.0.0.1:${address.port}`;

      const index = await fetch(`${base}/`);
      expect(index.status).toBe(200);
      expect(index.headers.get("content-type")).toBe("text/html; charset=utf-8");
      expect(await index.text()).toBe("<h1>reactor</h1>");

      const compressedIndex = gzipSync("<h1>reactor</h1>");
      await writeFile(path.join(root, "index.html.gz"), compressedIndex);
      const gzipResponse = await requestRaw(`${base}/`, { "accept-encoding": "gzip" });
      expect(gzipResponse.status).toBe(200);
      expect(gzipResponse.headers["content-encoding"]).toBe("gzip");
      expect(Number(gzipResponse.headers["content-length"])).toBe(compressedIndex.length);
      expect(gunzipSync(gzipResponse.body).toString()).toBe("<h1>reactor</h1>");

      const etag = gzipResponse.headers.etag;
      if (typeof etag !== "string") throw new Error("missing gzip etag");
      const revalidated = await requestRaw(`${base}/`, {
        "accept-encoding": "gzip",
        "if-none-match": etag,
      });
      expect(revalidated.status).toBe(304);
      expect(revalidated.body).toHaveLength(0);

      const missing = await fetch(`${base}/missing.txt`);
      expect(missing.status).toBe(404);
    } finally {
      await new Promise<void>((resolve) => {
        if (server.listening) server.close(() => resolve());
        else resolve();
      });
      await rm(root, { recursive: true, force: true });
    }
  });
});
