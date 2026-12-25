import { Theme } from "./theme.js";

/**
 * Polished, non-obstructive in-game HUD for Gravity Kart (G0052).
 */
export class HUD {
  /**
   * @param {import("../engine/Renderer.js").Renderer} renderer
   * @param {{ kart: import("./Kart.js").Kart, arena: import("./Arena.js").Arena, scoreManager: import("./ScoreManager.js").ScoreManager }} state
   */
  render(renderer, { kart, arena, scoreManager }) {
    const { ctx, width: w } = renderer;

    // Top-left: Gravity Energy & Speed
    this._drawEnergyAndSpeed(ctx, kart);

    // Top-center: Level, Gravity Direction, & Finish Progress
    this._drawCenterStatus(ctx, w, kart, arena, scoreManager);

    // Top-right: Score, Timer, & Switch/Route Pills
    this._drawScoreAndSwitches(ctx, w, arena, scoreManager);
  }

  _drawEnergyAndSpeed(ctx, kart) {
    const barW = 140;
    const barH = 9;
    const x = 18;
    const y = 14;
    const ratio = Math.max(0, kart.energy / kart.maxEnergy);
    const barColor =
      kart.energy < kart.energyCost
        ? Theme.hazardCore
        : ratio <= 0.5
        ? Theme.accentGold
        : Theme.boostPad;

    ctx.save();
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, barW, barH, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = barColor;
    ctx.beginPath();
    ctx.roundRect(x + 1, y + 1, Math.max(0, (barW - 2) * ratio), barH - 2, 3);
    ctx.fill();

    const speedKmh = Math.round(Math.hypot(kart.vx, kart.vy) * 0.45);
    ctx.font = "700 11px system-ui, sans-serif";
    ctx.fillStyle = barColor;
    ctx.textAlign = "left";
    ctx.fillText(`ENERGY ${Math.round(kart.energy)}%`, x, y + 22);

    ctx.fillStyle = Theme.textMuted;
    ctx.fillText(`SPEED ${speedKmh} KM/H`, x, y + 36);
    ctx.restore();
  }

  _drawCenterStatus(ctx, w, kart, arena, scoreManager) {
    ctx.save();
    ctx.textAlign = "center";
    ctx.font = "700 13px system-ui, sans-serif";
    ctx.fillStyle = kart.gravity.color;
    ctx.fillText(`LEVEL ${arena.level}  •  GRAVITY: ${kart.gravity.label}`, w / 2, 22);

    // Finish progress bar
    const progW = 180;
    const progH = 5;
    const progX = w / 2 - progW / 2;
    const progY = 30;
    const targetDist = Math.max(1200, w * 2.2);
    const progress = Math.min(1, scoreManager.distance / targetDist);

    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.beginPath();
    ctx.roundRect(progX, progY, progW, progH, 3);
    ctx.fill();

    ctx.fillStyle = Theme.trackEdge;
    ctx.beginPath();
    ctx.roundRect(progX, progY, progW * progress, progH, 3);
    ctx.fill();
    ctx.restore();
  }

  _drawScoreAndSwitches(ctx, w, arena, scoreManager) {
    ctx.save();
    ctx.textAlign = "right";
    ctx.fillStyle = Theme.textPrimary;
    ctx.font = "700 14px system-ui, sans-serif";
    ctx.fillText(`SCORE ${scoreManager.displayScore}`, w - 18, 22);

    ctx.fillStyle = Theme.textMuted;
    ctx.font = "600 11px system-ui, sans-serif";
    ctx.fillText(`TIME ${scoreManager.elapsedTime.toFixed(1)}s`, w - 18, 36);

    // Switch & route status pills
    let pillX = w - 18;
    ctx.font = "700 9px system-ui, sans-serif";
    for (let i = arena.switches.length - 1; i >= 0; i--) {
      const sw = arena.switches[i];
      const label = `${sw.label}: ${sw.active ? "ON" : "OFF"}`;
      const pillW = 74;
      pillX -= pillW;
      ctx.fillStyle = sw.active ? "rgba(52, 211, 153, 0.2)" : "rgba(15, 23, 42, 0.8)";
      ctx.strokeStyle = sw.active ? Theme.boostPad : "rgba(148, 163, 184, 0.3)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(pillX, 44, pillW, 16, 4);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.fillStyle = sw.active ? Theme.boostPad : Theme.textMuted;
      ctx.fillText(label, pillX + pillW / 2, 55);
      pillX -= 6;
    }
    ctx.restore();
  }
}
