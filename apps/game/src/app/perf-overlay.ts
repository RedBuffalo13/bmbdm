import type { PerfStats } from "./perf-monitor.js";

/**
 * Small fixed-position performance overlay shown in debug sessions.
 * Toggled with F3; hidden by default until the first toggle.
 */
export class PerfOverlay {
  private readonly element: HTMLDivElement;
  private visible: boolean;

  constructor(root: HTMLElement, initiallyVisible: boolean) {
    this.element = document.createElement("div");
    this.element.className = "perf-overlay";
    this.visible = initiallyVisible;
    this.element.hidden = !this.visible;
    root.append(this.element);
    window.addEventListener("keydown", (event) => {
      if (event.code !== "F3") return;
      event.preventDefault();
      this.visible = !this.visible;
      this.element.hidden = !this.visible;
    });
  }

  update(stats: PerfStats, drawCalls: number, triangles: number): void {
    if (!this.visible) return;
    this.element.textContent =
      `FPS ${stats.fpsAvg.toFixed(0)} · 1%low ${stats.fpsLow1.toFixed(0)} · ` +
      `${stats.frameMsAvg.toFixed(1)}ms · dc ${drawCalls} · tris ${(triangles / 1000).toFixed(0)}k`;
  }
}
