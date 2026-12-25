/**
 * Handles responsive HTML5 Canvas sizing (DPR-aware) and 2D rendering helpers.
 */
export class Renderer {
  /**
   * @param {HTMLCanvasElement} canvas
   */
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.shakeTimer = 0;
    this.shakeIntensity = 0;

    this._onResize = this.resize.bind(this);
    window.addEventListener("resize", this._onResize);
    this.resize();
  }

  /**
   * Syncs canvas backing store with CSS viewport size and devicePixelRatio.
   */
  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(1, Math.floor(rect.width));
    this.height = Math.max(1, Math.floor(rect.height));

    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);

    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  triggerShake(intensity = 6, duration = 0.2) {
    this.shakeIntensity = intensity;
    this.shakeTimer = duration;
  }

  clear(color = "#070b14") {
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - 1 / 60);
      const dx = (Math.random() - 0.5) * 2 * this.shakeIntensity;
      const dy = (Math.random() - 0.5) * 2 * this.shakeIntensity;
      this.ctx.translate(dx, dy);
    }
    this.ctx.fillStyle = color;
    this.ctx.fillRect(0, 0, this.width, this.height);
  }

  drawCenteredText(text, y, options = {}) {
    const {
      font = "600 24px system-ui, sans-serif",
      color = "#e6edf7",
      align = "center",
    } = options;

    this.ctx.save();
    this.ctx.font = font;
    this.ctx.fillStyle = color;
    this.ctx.textAlign = align;
    this.ctx.textBaseline = "middle";
    this.ctx.fillText(text, this.width / 2, y);
    this.ctx.restore();
  }

  destroy() {
    window.removeEventListener("resize", this._onResize);
  }
}
