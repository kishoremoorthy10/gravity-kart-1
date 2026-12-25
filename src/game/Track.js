import { Theme } from "./theme.js";

/**
 * Connected 2D racing track for testing 4-way gravity driving:
 * straight roads, vertical wall sections, curved corners, elevated platforms,
 * gaps, and gravity-compatible attachment zones.
 */
export class Track {
  /**
   * Builds normalized-to-pixel track segments for the current viewport.
   * @param {number} w
   * @param {number} h
   */
  getSegments(w, h) {
    const padX = w * 0.08;
    const padY = h * 0.14;
    const innerW = w - padX * 2;
    const innerH = h - padY * 2;
    const t = 24; // standard track thickness

    return [
      // Bottom main straight (NORMAL ↓ gravity)
      { x: padX + 40, y: h - padY - t, w: innerW - 80, h: t, kind: "straight", gravities: ["DOWN", "UP"] },

      // Top ceiling straight with mid-gap (INVERTED ↑ gravity)
      { x: padX + 40, y: padY, w: innerW * 0.38, h: t, kind: "ceiling", gravities: ["UP", "DOWN"] },
      { x: w - padX - 40 - innerW * 0.38, y: padY, w: innerW * 0.38, h: t, kind: "ceiling", gravities: ["UP", "DOWN"] },

      // Left vertical wall section (LEFT ← gravity)
      { x: padX, y: padY + 40, w: t, h: innerH - 80, kind: "wall", gravities: ["LEFT", "RIGHT"] },

      // Right vertical wall section (RIGHT → gravity)
      { x: w - padX - t, y: padY + 40, w: t, h: innerH - 80, kind: "wall", gravities: ["RIGHT", "LEFT"] },

      // Elevated mid-arena platforms with gaps for gravity-switch jumps
      { x: w * 0.24, y: h * 0.56, w: w * 0.18, h: 18, kind: "platform", gravities: ["DOWN", "UP"] },
      { x: w * 0.58, y: h * 0.56, w: w * 0.18, h: 18, kind: "platform", gravities: ["DOWN", "UP"] },
      { x: w * 0.4, y: h * 0.36, w: w * 0.2, h: 18, kind: "platform", gravities: ["DOWN", "UP"] },
    ];
  }

  /**
   * Returns collision geometry for all solid track segments.
   * @param {number} w
   * @param {number} h
   */
  getCollisionSurfaces(w, h) {
    return this.getSegments(w, h);
  }

  /**
   * Defines gravity-switch corner zones: switching to `expectedGravity`
   * inside a zone rewards a speed boost; missing it penalizes speed.
   * @param {number} w
   * @param {number} h
   */
  getCornerZones(w, h) {
    const padX = w * 0.08;
    const padY = h * 0.14;
    const size = 64;
    return [
      { id: "BR", x: w - padX - size, y: h - padY - size, w: size, h: size, expectedGravity: "RIGHT" },
      { id: "TR", x: w - padX - size, y: padY, w: size, h: size, expectedGravity: "UP" },
      { id: "TL", x: padX, y: padY, w: size, h: size, expectedGravity: "LEFT" },
      { id: "BL", x: padX, y: h - padY - size, w: size, h: size, expectedGravity: "DOWN" },
    ];
  }

  /**
   * Renders connected track segments, curved corners, and gravity-zone accents.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} w
   * @param {number} h
   */
  render(ctx, w, h) {
    const padX = w * 0.08;
    const padY = h * 0.14;
    const t = 24;

    // Draw curved corner connectors first
    this._drawCorners(ctx, padX, padY, w, h, t);

    // Draw route indicators (Safe outer route vs. Gravity shortcut)
    this._drawRouteIndicators(ctx, w, h);

    // Draw all straight, wall, ceiling, and platform segments
    for (const seg of this.getSegments(w, h)) {
      const isWall = seg.kind === "wall";
      const isPlatform = seg.kind === "platform";
      const edge = isWall ? Theme.railCore : isPlatform ? Theme.platformEdge : Theme.trackEdge;
      const fill = isPlatform ? Theme.platformFill : Theme.trackFill;
      const glow = isWall ? Theme.railGlow : Theme.trackGlow;

      ctx.save();
      ctx.shadowColor = glow;
      ctx.shadowBlur = 12;
      ctx.fillStyle = fill;
      ctx.strokeStyle = edge;
      ctx.lineWidth = 2.2;

      ctx.beginPath();
      ctx.roundRect(seg.x, seg.y, seg.w, seg.h, 6);
      ctx.fill();
      ctx.stroke();

      // Center lane line
      ctx.shadowBlur = 0;
      ctx.strokeStyle = Theme.trackLane;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      if (isWall) {
        ctx.moveTo(seg.x + seg.w / 2, seg.y + 10);
        ctx.lineTo(seg.x + seg.w / 2, seg.y + seg.h - 10);
      } else {
        ctx.moveTo(seg.x + 10, seg.y + seg.h / 2);
        ctx.lineTo(seg.x + seg.w - 10, seg.y + seg.h / 2);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawCorners(ctx, padX, padY, w, h, t) {
    const r = 40;
    const corners = [
      { cx: padX + r, cy: padY + r, start: Math.PI, end: Math.PI * 1.5 }, // top-left
      { cx: w - padX - r, cy: padY + r, start: Math.PI * 1.5, end: Math.PI * 2 }, // top-right
      { cx: w - padX - r, cy: h - padY - r, start: 0, end: Math.PI * 0.5 }, // bottom-right
      { cx: padX + r, cy: h - padY - r, start: Math.PI * 0.5, end: Math.PI }, // bottom-left
    ];

    ctx.save();
    ctx.strokeStyle = Theme.altRouteEdge;
    ctx.shadowColor = "rgba(129, 140, 248, 0.4)";
    ctx.shadowBlur = 10;
    ctx.lineWidth = t * 0.65;
    ctx.lineCap = "round";

    for (const c of corners) {
      ctx.beginPath();
      ctx.arc(c.cx, c.cy, r - t / 2, c.start, c.end);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawRouteIndicators(ctx, w, h) {
    ctx.save();
    ctx.font = "700 11px system-ui, sans-serif";
    ctx.textAlign = "center";

    // Shorter gravity-dependent shortcut indicator
    ctx.fillStyle = Theme.platformEdge;
    ctx.fillText("SHORTCUT • GRAVITY SWITCH →", w * 0.5, h * 0.33);

    // Safer longer outer route indicator
    ctx.fillStyle = Theme.trackEdge;
    ctx.fillText("SAFE ROUTE ↓", w * 0.5, h * 0.83);
    ctx.restore();
  }
}
