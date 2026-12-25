import { Theme } from "./theme.js";
import { Track } from "./Track.js";

/**
 * Renders the single-screen futuristic Gravity Kart racing arena:
 * connected track segments, gravity rails, hazards, and backdrop.
 */
export class Arena {
  constructor() {
    this.time = 0;
    this.level = 1;
    this.track = new Track();
    this.switches = [
      { id: "bridge", label: "BRIDGE", rx: 0.88, ry: 0.5, active: false, timer: 0 },
      { id: "gate", label: "SHORTCUT", rx: 0.34, ry: 0.53, active: false, timer: 0 },
    ];
    this.rechargeStations = [
      { rx: 0.5, ry: 0.82 },
      { rx: 0.5, ry: 0.33 },
    ];
    this.stars = Array.from({ length: 55 }, (_, i) => ({
      x: ((i * 73) % 100) / 100,
      y: ((i * 41) % 100) / 100,
      size: (i % 3) * 0.7 + 0.8,
      speed: 0.008 + (i % 5) * 0.004,
      alpha: 0.25 + (i % 4) * 0.15,
    }));
  }

  update(dt) {
    this.time += dt;
    for (const star of this.stars) {
      star.x -= star.speed * dt;
      if (star.x < 0) {
        star.x = 1;
      }
    }

    // Level 2: timed environmental switches
    if (this.level >= 2) {
      for (const sw of this.switches) {
        if (sw.active && sw.timer > 0) {
          sw.timer -= dt;
          if (sw.timer <= 0) {
            sw.active = false;
            sw.timer = 0;
          }
        }
      }
    }
  }

  resetSwitches() {
    for (const sw of this.switches) {
      sw.active = false;
      sw.timer = 0;
    }
  }

  /**
   * Checks if the kart triggers any inactive environmental switch.
   * @param {import("./Kart.js").Kart} kart
   * @param {number} w
   * @param {number} h
   * @param {Function} [onActivate]
   */
  checkSwitches(kart, w, h, onActivate) {
    for (const sw of this.switches) {
      if (sw.active) continue;
      const sx = sw.rx * w;
      const sy = sw.ry * h;
      const dist = Math.hypot(kart.x - sx, kart.y - sy);
      if (dist < kart.radius + 18) {
        sw.active = true;
        sw.timer = this.level >= 2 ? 4.5 : 0;
        if (onActivate) {
          onActivate(sw);
        }
      }
    }
  }

  checkRecharge(kart, w, h, onRecharge) {
    for (const st of this.rechargeStations) {
      const dist = Math.hypot(kart.x - st.rx * w, kart.y - st.ry * h);
      if (dist < kart.radius + 18 && kart.rechargeEnergy()) {
        if (onRecharge) onRecharge();
      }
    }
  }

  /**
   * Returns solid track and platform rectangles in canvas pixel coordinates
   * for kart attachment and collision.
   * @param {number} w
   * @param {number} h
   */
  getSurfaces(w, h) {
    const surfaces = [...this.track.getCollisionSurfaces(w, h)];
    const bridgeSw = this.switches.find((s) => s.id === "bridge");
    if (bridgeSw?.active) {
      // Temporary track extension bridging the top ceiling gap
      surfaces.push({ x: w * 0.45, y: h * 0.14, w: w * 0.1, h: 24 });
    }
    return surfaces;
  }

  /**
   * Returns static spikes/barriers and moving obstacles in canvas coordinates.
   * @param {number} w
   * @param {number} h
   */
  getHazards(w, h) {
    const speedMult = this.level >= 2 ? 1.45 : 1;
    const oscX = Math.sin(this.time * 2.2 * speedMult) * (w * 0.08);
    const oscY = Math.cos(this.time * 2.5 * speedMult) * (h * 0.06);

    const hazards = [
      // Static track spikes
      { x: w * 0.34, y: h * 0.86 - 24 - 10, w: 28, h: 10, kind: "spike" },
      { x: w * 0.64, y: h * 0.86 - 24 - 10, w: 28, h: 10, kind: "spike" },
      // Moving plasma drone obstacle
      { x: w * 0.48 + oscX, y: h * 0.46 + oscY, w: 26, h: 26, kind: "moving" },
    ];

    if (this.level >= 2) {
      const oscX2 = Math.cos(this.time * 2.8) * (w * 0.1);
      hazards.push(
        { x: w * 0.28, y: h * 0.14 + 24, w: 26, h: 10, kind: "spike" },
        { x: w * 0.5 + oscX2, y: h * 0.68, w: 24, h: 24, kind: "moving" }
      );
    }

    return hazards;
  }

  getFinishZone(w, h) {
    return {
      x: w * 0.12,
      y: h * 0.72,
      w: 44,
      h: h * 0.14,
    };
  }

  renderTutorialPrompts(ctx, w, h) {
    ctx.save();
    ctx.font = "600 12px system-ui, sans-serif";
    ctx.textAlign = "center";

    ctx.fillStyle = Theme.textMuted;
    ctx.fillText("1. W / ↑ Accelerate • A / D Steer", w * 0.34, h * 0.93);

    ctx.fillStyle = Theme.boostPad;
    ctx.fillText("2. SPACE at Corner → RIGHT Wall", w * 0.82, h * 0.74);

    ctx.fillStyle = Theme.railCore;
    ctx.fillText("3. SPACE → INVERTED ↑ Ceiling", w * 0.5, h * 0.11);

    ctx.fillStyle = Theme.accentGold;
    ctx.fillText("4. Reach FINISH!", w * 0.16, h * 0.62);
    ctx.restore();
  }

  _drawRechargeStations(ctx, w, h) {
    ctx.save();
    for (const st of this.rechargeStations) {
      const x = st.rx * w;
      const y = st.ry * h;
      ctx.fillStyle = "rgba(56, 189, 248, 0.18)";
      ctx.strokeStyle = Theme.trackEdge;
      ctx.shadowColor = Theme.trackGlow;
      ctx.shadowBlur = 10;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = Theme.trackEdge;
      ctx.font = "700 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("⚡", x, y + 3.5);
    }
    ctx.restore();
  }

  /**
   * @param {import("../engine/Renderer.js").Renderer} renderer
   */
  render(renderer) {
    const { ctx, width: w, height: h } = renderer;

    this._drawBackdrop(ctx, w, h);
    this.track.render(ctx, w, h);
    this._drawDynamicBridges(ctx, w, h);
    this._drawSwitches(ctx, w, h);
    this._drawRechargeStations(ctx, w, h);
    this._drawGravityRails(ctx, w, h);
    this._drawHazards(ctx, w, h);
    this._drawStartFinishGate(ctx, w, h);
  }

  _drawDynamicBridges(ctx, w, h) {
    const bridgeSw = this.switches.find((s) => s.id === "bridge");
    if (!bridgeSw?.active) return;

    ctx.save();
    ctx.fillStyle = Theme.platformFill;
    ctx.strokeStyle = Theme.boostPad;
    ctx.shadowColor = "rgba(52, 211, 153, 0.55)";
    ctx.shadowBlur = 12;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(w * 0.45, h * 0.14, w * 0.1, 24, 6);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  _drawRechargeStations(ctx, w, h) {
    ctx.save();
    for (const st of this.rechargeStations) {
      const x = st.rx * w;
      const y = st.ry * h;
      ctx.fillStyle = "rgba(56, 189, 248, 0.18)";
      ctx.strokeStyle = Theme.trackEdge;
      ctx.shadowColor = Theme.trackGlow;
      ctx.shadowBlur = 10;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = Theme.trackEdge;
      ctx.font = "700 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("⚡", x, y + 3.5);
    }
    ctx.restore();
  }

  _drawSwitches(ctx, w, h) {
    ctx.save();
    for (const sw of this.switches) {
      const sx = sw.rx * w;
      const sy = sw.ry * h;
      const color = sw.active ? Theme.boostPad : Theme.accentGold;
      ctx.fillStyle = sw.active ? "rgba(52, 211, 153, 0.25)" : "rgba(250, 204, 21, 0.2)";
      ctx.strokeStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 10;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = color;
      ctx.font = "700 9px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(sw.active ? "ON" : sw.label, sx, sy + 24);
    }
    ctx.restore();
  }

  _drawRechargeStations(ctx, w, h) {
    ctx.save();
    for (const st of this.rechargeStations) {
      const x = st.rx * w;
      const y = st.ry * h;
      ctx.fillStyle = "rgba(56, 189, 248, 0.18)";
      ctx.strokeStyle = Theme.trackEdge;
      ctx.shadowColor = Theme.trackGlow;
      ctx.shadowBlur = 10;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = Theme.trackEdge;
      ctx.font = "700 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("⚡", x, y + 3.5);
    }
    ctx.restore();
  }

  _drawBackdrop(ctx, w, h) {
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
    grad.addColorStop(0, Theme.bgRadialInner);
    grad.addColorStop(1, Theme.bgDeep);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle cyber grid
    ctx.strokeStyle = Theme.bgGrid;
    ctx.lineWidth = 1;
    const step = 48;
    ctx.beginPath();
    for (let x = 0; x <= w; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = 0; y <= h; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();

    // Starfield
    for (const star of this.stars) {
      ctx.fillStyle = `rgba(226, 232, 240, ${star.alpha})`;
      ctx.beginPath();
      ctx.arc(star.x * w, star.y * h, star.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawFloatingTracks(ctx, w, h) {
    // Main lower-mid floating track
    this._drawTrackSegment(ctx, w * 0.08, h * 0.68, w * 0.84, 34, Theme.trackFill, Theme.trackEdge, Theme.trackGlow);
    // Mid-level floating straight
    this._drawTrackSegment(ctx, w * 0.22, h * 0.44, w * 0.56, 26, Theme.trackFill, Theme.trackEdge, Theme.trackGlow);
  }

  _drawAlternateRoutes(ctx, w, h) {
    // Upper sky-bridge alternate route
    this._drawTrackSegment(ctx, w * 0.26, h * 0.21, w * 0.48, 20, Theme.altRouteFill, Theme.altRouteEdge, "rgba(129, 140, 248, 0.35)");
    // Lower under-track bypass
    this._drawTrackSegment(ctx, w * 0.32, h * 0.85, w * 0.36, 18, Theme.altRouteFill, Theme.altRouteEdge, "rgba(129, 140, 248, 0.35)");
  }

  _drawTrackSegment(ctx, x, y, width, height, fill, edge, glow) {
    ctx.save();
    ctx.shadowColor = glow;
    ctx.shadowBlur = 14;
    ctx.fillStyle = fill;
    ctx.strokeStyle = edge;
    ctx.lineWidth = 2.5;

    ctx.beginPath();
    ctx.roundRect(x, y, width, height, 8);
    ctx.fill();
    ctx.stroke();

    // Center lane dashes
    ctx.shadowBlur = 0;
    ctx.strokeStyle = Theme.trackLane;
    ctx.lineWidth = 2;
    ctx.setLineDash([14, 12]);
    ctx.beginPath();
    ctx.moveTo(x + 14, y + height / 2);
    ctx.lineTo(x + width - 14, y + height / 2);
    ctx.stroke();
    ctx.restore();
  }

  _drawRechargeStations(ctx, w, h) {
    ctx.save();
    for (const st of this.rechargeStations) {
      const x = st.rx * w;
      const y = st.ry * h;
      ctx.fillStyle = "rgba(56, 189, 248, 0.18)";
      ctx.strokeStyle = Theme.trackEdge;
      ctx.shadowColor = Theme.trackGlow;
      ctx.shadowBlur = 10;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = Theme.trackEdge;
      ctx.font = "700 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("⚡", x, y + 3.5);
    }
    ctx.restore();
  }

  _drawGravityRails(ctx, w, h) {
    const rails = [
      [w * 0.14, h * 0.68, w * 0.24, h * 0.45],
      [w * 0.76, h * 0.45, w * 0.86, h * 0.68],
      [w * 0.28, h * 0.44, w * 0.32, h * 0.23],
      [w * 0.68, h * 0.23, w * 0.72, h * 0.44],
    ];

    ctx.save();
    ctx.strokeStyle = Theme.railCore;
    ctx.shadowColor = Theme.railGlow;
    ctx.shadowBlur = 12;
    ctx.lineWidth = 3;

    for (const [x1, y1, x2, y2] of rails) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Animated pulse node along the rail
      const t = (this.time * 0.65) % 1;
      const px = x1 + (x2 - x1) * t;
      const py = y1 + (y2 - y1) * t;
      ctx.fillStyle = "#fdf4ff";
      ctx.beginPath();
      ctx.arc(px, py, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawRechargeStations(ctx, w, h) {
    ctx.save();
    for (const st of this.rechargeStations) {
      const x = st.rx * w;
      const y = st.ry * h;
      ctx.fillStyle = "rgba(56, 189, 248, 0.18)";
      ctx.strokeStyle = Theme.trackEdge;
      ctx.shadowColor = Theme.trackGlow;
      ctx.shadowBlur = 10;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = Theme.trackEdge;
      ctx.font = "700 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("⚡", x, y + 3.5);
    }
    ctx.restore();
  }

  _drawPlatforms(ctx, w, h) {
    const platforms = [
      { x: w * 0.1, y: h * 0.34, w: w * 0.1, h: 16, boost: false },
      { x: w * 0.8, y: h * 0.34, w: w * 0.1, h: 16, boost: false },
      { x: w * 0.45, y: h * 0.66, w: w * 0.1, h: 10, boost: true },
      { x: w * 0.46, y: h * 0.19, w: w * 0.08, h: 8, boost: true },
    ];

    ctx.save();
    for (const p of platforms) {
      ctx.fillStyle = p.boost ? Theme.boostPad : Theme.platformFill;
      ctx.strokeStyle = p.boost ? Theme.boostPad : Theme.platformEdge;
      ctx.shadowColor = p.boost ? "rgba(52, 211, 153, 0.5)" : "rgba(45, 212, 191, 0.35)";
      ctx.shadowBlur = 10;
      ctx.lineWidth = 2;

      ctx.beginPath();
      ctx.roundRect(p.x, p.y, p.w, p.h, 5);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawRechargeStations(ctx, w, h) {
    ctx.save();
    for (const st of this.rechargeStations) {
      const x = st.rx * w;
      const y = st.ry * h;
      ctx.fillStyle = "rgba(56, 189, 248, 0.18)";
      ctx.strokeStyle = Theme.trackEdge;
      ctx.shadowColor = Theme.trackGlow;
      ctx.shadowBlur = 10;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = Theme.trackEdge;
      ctx.font = "700 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("⚡", x, y + 3.5);
    }
    ctx.restore();
  }

  _drawHazards(ctx, w, h) {
    const pulse = 0.65 + 0.35 * Math.sin(this.time * 6);
    const hazards = this.getHazards(w, h);

    ctx.save();
    ctx.shadowColor = Theme.hazardGlow;
    ctx.shadowBlur = 12 * pulse;
    for (const hz of hazards) {
      ctx.fillStyle = hz.kind === "moving" ? Theme.hazardWarn : Theme.hazardCore;
      ctx.strokeStyle = Theme.hazardWarn;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(hz.x, hz.y, hz.w, hz.h, hz.kind === "moving" ? 6 : 3);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawRechargeStations(ctx, w, h) {
    ctx.save();
    for (const st of this.rechargeStations) {
      const x = st.rx * w;
      const y = st.ry * h;
      ctx.fillStyle = "rgba(56, 189, 248, 0.18)";
      ctx.strokeStyle = Theme.trackEdge;
      ctx.shadowColor = Theme.trackGlow;
      ctx.shadowBlur = 10;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = Theme.trackEdge;
      ctx.font = "700 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("⚡", x, y + 3.5);
    }
    ctx.restore();
  }

  _drawStartFinishGate(ctx, w, h) {
    const gx = w * 0.16;
    const gy = h * 0.68;
    ctx.save();
    ctx.strokeStyle = Theme.accentGold;
    ctx.shadowColor = "rgba(250, 204, 21, 0.5)";
    ctx.shadowBlur = 10;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(gx, gy - 44);
    ctx.lineTo(gx, gy);
    ctx.stroke();

    ctx.fillStyle = Theme.accentGold;
    ctx.font = "700 11px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("START", gx, gy - 50);
    ctx.restore();
  }

  _drawRechargeStations(ctx, w, h) {
    ctx.save();
    for (const st of this.rechargeStations) {
      const x = st.rx * w;
      const y = st.ry * h;
      ctx.fillStyle = "rgba(56, 189, 248, 0.18)";
      ctx.strokeStyle = Theme.trackEdge;
      ctx.shadowColor = Theme.trackGlow;
      ctx.shadowBlur = 10;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = Theme.trackEdge;
      ctx.font = "700 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("⚡", x, y + 3.5);
    }
    ctx.restore();
  }
}
