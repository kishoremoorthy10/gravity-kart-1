import { GameStateManager, GameStates } from "./GameState.js";

/**
 * Core game engine managing the requestAnimationFrame loop, delta time,
 * and state-driven update/render cycles.
 */
export class GameEngine {
  /**
   * @param {{ renderer: import("./Renderer.js").Renderer, input: import("./InputManager.js").InputManager }} deps
   */
  constructor({ renderer, input }) {
    this.renderer = renderer;
    this.input = input;
    this.stateManager = new GameStateManager(GameStates.MENU);

    this.isRunning = false;
    this.rafId = null;
    this.lastTimestamp = 0;
    this.maxDeltaSeconds = 0.05;
  }

  start() {
    if (this.isRunning) {
      return;
    }

    this.isRunning = true;
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame((ts) => this._loop(ts));
  }

  stop() {
    if (!this.isRunning) {
      return;
    }

    this.isRunning = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  _loop(timestamp) {
    if (!this.isRunning) {
      return;
    }

    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const dt = Math.min(Math.max(rawDt, 0), this.maxDeltaSeconds);

    const context = {
      engine: this,
      input: this.input,
      stateManager: this.stateManager,
      width: this.renderer.width,
      height: this.renderer.height,
    };

    this.stateManager.update(dt, context);
    this.renderer.clear();
    this.stateManager.render(this.renderer, context);
    this.input.endFrame();

    this.rafId = requestAnimationFrame((ts) => this._loop(ts));
  }
}
