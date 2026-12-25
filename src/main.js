import { GameEngine } from "./engine/GameEngine.js";
import { GameStates } from "./engine/GameState.js";
import { InputManager } from "./engine/InputManager.js";
import { Renderer } from "./engine/Renderer.js";
import { SoundManager } from "./engine/SoundManager.js";
import { Arena } from "./game/Arena.js";
import { Kart } from "./game/Kart.js";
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
        kart.reset(renderer.width * 0.16, renderer.height * 0.82, 0);
        arena.resetSwitches();
        levelTime = 0;
        hasLeftStart = false;
        levelCompleted = false;
      }
    },
    update(dt, { input: inp, stateManager: sm, width, height }) {
      levelTime += dt;
      arena.update(dt);
      kart.update(
        dt,
        inp,
        { width, height },
        arena.getSurfaces(width, height),
        arena.track.getCornerZones(width, height)
      );
      kart.checkHazards(arena.getHazards(width, height));
      arena.checkSwitches(kart, width, height, (sw) => {
        sound.playSwitch();
        kart.feedbackText = `${sw.label} ACTIVE!`;
        kart.feedbackTimer = 0.9;
      });

      // Level 1 finish-line check
      const fz = arena.getFinishZone(width, height);
      const inFinish =
        kart.x >= fz.x && kart.x <= fz.x + fz.w && kart.y >= fz.y && kart.y <= fz.y + fz.h;
      if (!inFinish && levelTime > 1.5) {
        hasLeftStart = true;
      }
      if (hasLeftStart && inFinish) {
        levelCompleted = true;
        sm.setState(GameStates.GAME_OVER);
      }

      if (inp.wasPressed("Escape") || inp.wasPressed("KeyP")) {
        sm.setState(GameStates.PAUSED);
      }
    },
    render(r) {
      arena.render(r);
      arena.renderTutorialPrompts(r.ctx, r.width, r.height);
      kart.render(r);
      r.drawCenteredText(
        `LEVEL 1 • ${levelTime.toFixed(1)}s • Gravity: ${kart.gravity.label} • P: Pause`,
        26,
        {
          font: "600 13px system-ui, sans-serif",
          color: kart.gravity.color,
        }
      );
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
      if (inp.wasPressed("Space") || inp.wasPressed("Enter")) {
        sm.setState(GameStates.MENU);
      }
    },
    render(r) {
      arena.render(r);
      r.ctx.fillStyle = "rgba(5, 8, 17, 0.7)";
      r.ctx.fillRect(0, 0, r.width, r.height);
      r.drawCenteredText(
        levelCompleted ? `LEVEL 1 COMPLETE! (${levelTime.toFixed(1)}s)` : "GAME OVER",
        r.height * 0.44,
        {
          font: "700 36px system-ui, sans-serif",
          color: levelCompleted ? Theme.boostPad : Theme.hazardCore,
        }
      );
      r.drawCenteredText("Press SPACE or ENTER for Menu", r.height * 0.54, {
        font: "500 16px system-ui, sans-serif",
        color: Theme.textMuted,
      });
    },
  });

  engine.start();
}

window.addEventListener("DOMContentLoaded", bootstrap);
