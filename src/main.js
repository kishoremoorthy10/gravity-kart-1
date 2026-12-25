import { GameEngine } from "./engine/GameEngine.js";
import { GameStates } from "./engine/GameState.js";
import { InputManager } from "./engine/InputManager.js";
import { Renderer } from "./engine/Renderer.js";
import { Arena } from "./game/Arena.js";
import { Theme } from "./game/theme.js";

function bootstrap() {
  const canvas = document.getElementById("game-canvas");
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error("Missing #game-canvas element.");
  }

  const renderer = new Renderer(canvas);
  const input = new InputManager();
  const engine = new GameEngine({ renderer, input });
  const arena = new Arena();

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
    update(dt, { input: inp, stateManager: sm }) {
      arena.update(dt);
      if (inp.wasPressed("Escape") || inp.wasPressed("KeyP")) {
        sm.setState(GameStates.PAUSED);
      }
    },
    render(r) {
      arena.render(r);
      r.drawCenteredText("ARENA READY • P / ESC to Pause", 26, {
        font: "600 13px system-ui, sans-serif",
        color: Theme.textMuted,
      });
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
      r.drawCenteredText("GAME OVER", r.height * 0.44, {
        font: "700 36px system-ui, sans-serif",
        color: Theme.hazardCore,
      });
      r.drawCenteredText("Press SPACE or ENTER for Menu", r.height * 0.54, {
        font: "500 16px system-ui, sans-serif",
        color: Theme.textMuted,
      });
    },
  });

  engine.start();
}

window.addEventListener("DOMContentLoaded", bootstrap);
