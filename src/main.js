import { GameEngine } from "./engine/GameEngine.js";
import { GameStates } from "./engine/GameState.js";
import { InputManager } from "./engine/InputManager.js";
import { Renderer } from "./engine/Renderer.js";
import { SoundManager } from "./engine/SoundManager.js";
import { Arena } from "./game/Arena.js";
import { HUD } from "./game/HUD.js";
import { Kart } from "./game/Kart.js";
import { ParticleSystem } from "./game/ParticleSystem.js";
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
  const hud = new HUD();
  const particles = new ParticleSystem();
  let levelTime = 0;
  let hasLeftStart = false;
  let levelCompleted = false;
  let endReason = "";

  function resetLevel() {
    kart.maxEnergy = arena.level >= 2 ? 75 : 100;
    kart.reset(renderer.width * 0.16, renderer.height * 0.82, 0);
    arena.resetSwitches();
    scoreManager.reset();
    particles.particles.length = 0;
    levelTime = 0;
    hasLeftStart = false;
    levelCompleted = false;
    endReason = "";
  }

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
        resetLevel();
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
        sound.playGravitySwitch();
        particles.emit(kart.x, kart.y, kart.gravity.color, 12, 140);
      }
      if (kart.throttle > 0 && Math.random() < 0.45) {
        particles.emit(
          kart.x - Math.cos(kart.angle) * 14,
          kart.y - Math.sin(kart.angle) * 14,
          kart.gravity.color,
          1,
          50
        );
      }
      scoreManager.update(dt, Math.hypot(kart.vx, kart.vy));
      particles.update(dt);

      if (kart.checkHazards(arena.getHazards(width, height))) {
        scoreManager.onHazardHit();
        sound.playHazard();
        renderer.triggerShake(7, 0.22);
        particles.emit(kart.x, kart.y, Theme.hazardCore, 16, 170);
      }
      arena.checkSwitches(kart, width, height, (sw) => {
        sound.playSwitch();
        scoreManager.onSwitchActivated();
        particles.emit(kart.x, kart.y, Theme.boostPad, 14, 130);
        kart.feedbackText = `${sw.label} ACTIVE!`;
        kart.feedbackTimer = 0.9;
      });
      arena.checkRecharge(kart, width, height, () => {
        sound.playSwitch();
        particles.emit(kart.x, kart.y, Theme.trackEdge, 10, 100);
      });

      // Level finish-line check
      const fz = arena.getFinishZone(width, height);
      const inFinish =
        kart.x >= fz.x && kart.x <= fz.x + fz.w && kart.y >= fz.y && kart.y <= fz.y + fz.h;
      if (!inFinish && levelTime > 1.5) {
        hasLeftStart = true;
      }
      if (hasLeftStart && inFinish) {
        levelCompleted = true;
        endReason = "FINISH LINE REACHED";
        scoreManager.onLevelComplete();
        sound.playVictory();
        particles.emit(kart.x, kart.y, Theme.accentGold, 24, 180);
        sm.setState(GameStates.GAME_OVER);
      }

      // Lose conditions: time limit exceeded or stranded without gravity energy
      const timeLimit = arena.level >= 2 ? 75 : 90;
      if (levelTime >= timeLimit) {
        levelCompleted = false;
        endReason = "TIME LIMIT EXCEEDED";
        sound.playHazard();
        sm.setState(GameStates.GAME_OVER);
      } else if (
        kart.energy < kart.energyCost &&
        !kart.isGrounded &&
        Math.hypot(kart.vx, kart.vy) < 12 &&
        levelTime > 2
      ) {
        levelCompleted = false;
        endReason = "OUT OF GRAVITY ENERGY";
        sound.playHazard();
        sm.setState(GameStates.GAME_OVER);
      }

      if (inp.wasPressed("KeyM")) {
        const isMuted = sound.toggleMute();
        kart.feedbackText = isMuted ? "AUDIO MUTED" : "AUDIO ON";
        kart.feedbackTimer = 0.8;
      }

      if (inp.wasPressed("KeyR")) {
        resetLevel();
      } else if (inp.wasPressed("Escape") || inp.wasPressed("KeyP")) {
        sm.setState(GameStates.PAUSED);
      }
    },
    render(r) {
      arena.render(r);
      if (arena.level === 1) {
        arena.renderTutorialPrompts(r.ctx, r.width, r.height);
      }
      particles.render(r.ctx);
      kart.render(r);
      hud.render(r, { kart, arena, scoreManager });
    },
  });

  stateManager.register(GameStates.PAUSED, {
    update(_dt, { input: inp, stateManager: sm }) {
      if (inp.wasPressed("Escape") || inp.wasPressed("KeyP")) {
        sm.setState(GameStates.PLAYING);
      } else if (inp.wasPressed("KeyR")) {
        resetLevel();
        sm.setState(GameStates.PLAYING);
      } else if (inp.wasPressed("KeyM")) {
        arena.level = 1;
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
      } else if (inp.wasPressed("KeyR")) {
        sm.setState(GameStates.PLAYING);
      } else if (inp.wasPressed("KeyM") || inp.wasPressed("Space") || inp.wasPressed("Enter")) {
        arena.level = 1;
        sm.setState(GameStates.MENU);
      }
    },
    render(r) {
      arena.render(r);
      r.ctx.fillStyle = "rgba(5, 8, 17, 0.78)";
      r.ctx.fillRect(0, 0, r.width, r.height);
      r.drawCenteredText(
        levelCompleted ? `LEVEL ${arena.level} COMPLETE!` : "RACE FAILED",
        r.height * 0.36,
        {
          font: "800 38px system-ui, sans-serif",
          color: levelCompleted ? Theme.boostPad : Theme.hazardCore,
        }
      );
      r.drawCenteredText(endReason, r.height * 0.44, {
        font: "600 15px system-ui, sans-serif",
        color: Theme.textMuted,
      });
      r.drawCenteredText(
        `FINAL SCORE: ${scoreManager.displayScore}  •  TIME: ${scoreManager.elapsedTime.toFixed(1)}s`,
        r.height * 0.52,
        {
          font: "700 18px system-ui, sans-serif",
          color: Theme.textPrimary,
        }
      );
      r.drawCenteredText(
        levelCompleted && arena.level === 1
          ? "SPACE / ENTER: Level 2  •  R: Restart  •  M: Menu"
          : "R: Restart Level  •  SPACE / M: Menu",
        r.height * 0.62,
        {
          font: "500 15px system-ui, sans-serif",
          color: Theme.trackEdge,
        }
      );
    },
  });

  engine.start();
}

if (document.readyState === "loading") {
  window.addEventListener("DOMContentLoaded", bootstrap);
} else {
  bootstrap();
}
