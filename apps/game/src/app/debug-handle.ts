/**
 * Exposes camera/state control on `window.__bmbdm` for headless smoke tests and
 * screenshot capture. Gated behind the `?debug=1` query parameter so production
 * sessions never publish the handle.
 */
export function exposeDebugHandle(handle: unknown): void {
  if (new URLSearchParams(window.location.search).get("debug") === "1") {
    (window as unknown as Record<string, unknown>).__bmbdm = handle;
  }
}
