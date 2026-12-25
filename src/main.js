import { GameEngine } from "./engine/GameEngine.js";
import { GameStates } from "./engine/GameState.js";
import { InputManager } from "./engine/InputManager.js";
import { Renderer } from "./engine/Renderer.js";
import { SoundManager } from "./engine/SoundManager.js";
import { Arena } from "./game/Arena.js";
import { Kart } from "./game/Kart.js";
import { ScoreManager } from "./game/ScoreManager.js";
import { Theme } from "./game/theme.js";

function bootstrap() {
  const canvas = document.getElementById("game-canvas");
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error("Missing #game-canvas element.");
  }

  const renderer = new Renderer(canvas);
  const input = new InputManager();
  const sound = new SoundManager();
  const engine = new GameEngine({ renderer, input });
  const arena = new Arena();
  const kart = new Kart(renderer.width * 0.16, renderer.height * 0.68);
  const scoreManager = new ScoreManager();
  let levelTime = 0;
  let hasLeftStart = false;
  let levelCompleted = false;

  const { stateManager } = engine;

  stateManager.register(GameStates.MENU, {
    update(dt, { input: inp, stateManager: sm }) {
      arena.update(dt);
      if (inp.wasPressed("Space") || inp.wasPressed("Enter")) {
        sm.setState(GameStates.PLAYING);
      }
    },
    render(r) {
      arena.render(r);
      r.ctx.fillStyle = "rgba(5, 8, 17, 0.55)";
      r.ctx.fillRect(0, 0, r.width, r.height);
      r.drawCenteredText("GRAVITY KART", r.height * 0.42, {
        font: "800 46px system-ui, sans-serif",
        color: Theme.textPrimary,
      });
      r.drawCenteredText("Press SPACE or ENTER to Race", r.height * 0.53, {
        font: "500 18px system-ui, sans-serif",
        color: Theme.trackEdge,
      });
    },
  });

  stateManager.register(GameStates.PLAYING, {
    onEnter(prevState) {
      if (prevState === GameStates.MENU || prevState === GameStates.GAME_OVER) {
        kart.maxEnergy = arena.level >= 2 ? 75 : 100;
        kart.reset(renderer.width * 0.16, renderer.height * 0.82, 0);
        arena.resetSwitches();
        scoreManager.reset();
        levelTime = 0;
        hasLeftStart = false;
        levelCompleted = false;
      }
    },
    update(dt, { input: inp, stateManager: sm, width, height }) {
      levelTime += dt;
      arena.update(dt);
      const prevBoost = kart.boostTimer;
      const prevEnergy = kart.energy;
      kart.update(
        dt,
        inp,
        { width, height },
        arena.getSurfaces(width, height),
        arena.track.getCornerZones(width, height)
      );
      if (kart.energy < prevEnergy) {
        scoreManager.onGravitySwitch(kart.boostTimer > prevBoost);
      }
      scoreManager.update(dt, Math.hypot(kart.vx, kart.vy));

      if (kart.checkHazards(arena.getHazards(width, height))) {
        scoreManager.onHazardHit();
      }
      arena.checkSwitches(kart, width, height, (sw) => {
        sound.playSwitch();
        scoreManager.onSwitchActivated();
        kart.feedbackText = `${sw.label} ACTIVE!`;
        kart.feedbackTimer = 0.9;
      });
      arena.checkRecharge(kart, width, height, () => sound.playSwitch());

      // Level finish-line check
      const fz = arena.getFinishZone(width, height);
      const inFinish =
        kart.x >= fz.x && kart.x <= fz.x + fz.w && kart.y >= fz.y && kart.y <= fz.y + fz.h;
      if (!inFinish && levelTime > 1.5) {
        hasLeftStart = true;
      }
      if (hasLeftStart && inFinish) {
        levelCompleted = true;
        scoreManager.onLevelComplete();
        sm.setState(GameStates.GAME_OVER);
      }

      if (inp.wasPressed("Escape") || inp.wasPressed("KeyP")) {
        sm.setState(GameStates.PAUSED);
      }
    },
    render(r) {
      arena.render(r);
      if (arena.level === 1) {
        arena.renderTutorialPrompts(r.ctx, r.width, r.height);
      }
      kart.render(r);
      r.drawCenteredText(
        `LEVEL ${arena.level} • ${levelTime.toFixed(1)}s • Gravity: ${kart.gravity.label} • P: Pause`,
        26,
        {
          font: "600 13px system-ui, sans-serif",
          color: kart.gravity.color,
        }
      );

      // Gravity Energy HUD bar
      const barW = 140;
      const barH = 10;
      const barX = 20;
      const barY = 18;
      const ratio = Math.max(0, kart.energy / kart.maxEnergy);
      const barColor =
        kart.energy < kart.energyCost
          ? Theme.hazardCore
          : ratio <= 0.5
          ? Theme.accentGold
          : Theme.boostPad;

      r.ctx.save();
      r.ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
      r.ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
      r.ctx.lineWidth = 1.5;
      r.ctx.beginPath();
      r.ctx.roundRect(barX, barY, barW, barH, 4);
      r.ctx.fill();
      r.ctx.stroke();

      r.ctx.fillStyle = barColor;
      r.ctx.beginPath();
      r.ctx.roundRect(barX + 1, barY + 1, Math.max(0, (barW - 2) * ratio), barH - 2, 3);
      r.ctx.fill();

      r.ctx.font = "700 11px system-ui, sans-serif";
      r.ctx.fillStyle = barColor;
      r.ctx.fillText(`ENERGY ${Math.round(kart.energy)}%`, barX, barY + 24);

      // Top-right Score & Timer HUD
      r.ctx.textAlign = "right";
      r.ctx.fillStyle = Theme.textPrimary;
      r.ctx.font = "700 14px system-ui, sans-serif";
      r.ctx.fillText(`SCORE ${scoreManager.displayScore}`, r.width - 20, 26);
      r.ctx.fillStyle = Theme.textMuted;
      r.ctx.font = "600 11px system-ui, sans-serif";
      r.ctx.fillText(`TIME ${scoreManager.elapsedTime.toFixed(1)}s`, r.width - 20, 42);
      r.ctx.restore();
    },
  });

  stateManager.register(GameStates.PAUSED, {
    update(_dt, { input: inp, stateManager: sm }) {
      if (inp.wasPressed("Escape") || inp.wasPressed("KeyP")) {
        sm.setState(GameStates.PLAYING);
      } else if (inp.wasPressed("KeyM")) {
        sm.setState(GameStates.MENU);
      }
    },
    render(r) {
      arena.render(r);
      r.ctx.fillStyle = "rgba(5, 8, 17, 0.65)";
      r.ctx.fillRect(0, 0, r.width, r.height);
      r.drawCenteredText("PAUSED", r.height * 0.44, {
        font: "700 34px system-ui, sans-serif",
        color: Theme.accentGold,
      });
      r.drawCenteredText("Press P / ESC to Resume • M for Menu", r.height * 0.54, {
        font: "500 16px system-ui, sans-serif",
        color: Theme.textMuted,
      });
    },
  });

  stateManager.register(GameStates.GAME_OVER, {
    update(_dt, { input: inp, stateManager: sm }) {
      if (levelCompleted && arena.level === 1 && (inp.wasPressed("Space") || inp.wasPressed("Enter"))) {
        arena.level = 2;
        sm.setState(GameStates.PLAYING);
      } else if (inp.wasPressed("Space") || inp.wasPressed("Enter")) {
        arena.level = 1;
        sm.setState(GameStates.MENU);
      }
    },
    render(r) {
      arena.render(r);
      r.ctx.fillStyle = "rgba(5, 8, 17, 0.7)";
      r.ctx.fillRect(0, 0, r.width, r.height);
      r.drawCenteredText(
        levelCompleted
          ? `LEVEL ${arena.level} COMPLETE! • SCORE ${scoreManager.displayScore}`
          : "GAME OVER",
        r.height * 0.44,
        {
          font: "700 36px system-ui, sans-serif",
          color: levelCompleted ? Theme.boostPad : Theme.hazardCore,
        }
      );
      r.drawCenteredText(
        levelCompleted && arena.level === 1
          ? "Press SPACE or ENTER for LEVEL 2"
          : "Press SPACE or ENTER for Menu",
        r.height * 0.54,
        {
          font: "500 16px system-ui, sans-serif",
          color: Theme.textMuted,
        }
      );
    },
  });

  engine.start();
}

window.addEventListener("DOMContentLoaded", bootstrap);
