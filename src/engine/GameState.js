/**
 * Canonical game states for Gravity Kart (G0052).
 */
export const GameStates = Object.freeze({
  MENU: "MENU",
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
  GAME_OVER: "GAME_OVER",
});

/**
 * Manages active game state, transitions, and per-state lifecycle hooks.
 */
export class GameStateManager {
  constructor(initialState = GameStates.MENU) {
    this.currentState = initialState;
    this.previousState = null;
    this.handlers = new Map();
  }

  /**
   * Register lifecycle handlers for a state.
   * @param {string} stateName
   * @param {{ onEnter?: Function, onExit?: Function, update?: Function, render?: Function }} handler
   */
  register(stateName, handler) {
    this.handlers.set(stateName, handler);
  }

  /**
   * Transition to a new state, invoking onExit and onEnter hooks.
   * @param {string} nextState
   * @param {object} [payload]
   */
  setState(nextState, payload = {}) {
    if (!Object.values(GameStates).includes(nextState)) {
      throw new Error(`Invalid game state: ${nextState}`);
    }

    if (this.currentState === nextState) {
      return;
    }

    const currentHandler = this.handlers.get(this.currentState);
    if (currentHandler?.onExit) {
      currentHandler.onExit(nextState, payload);
    }

    this.previousState = this.currentState;
    this.currentState = nextState;

    const nextHandler = this.handlers.get(this.currentState);
    if (nextHandler?.onEnter) {
      nextHandler.onEnter(this.previousState, payload);
    }
  }

  update(dt, context) {
    const handler = this.handlers.get(this.currentState);
    if (handler?.update) {
      handler.update(dt, context);
    }
  }

  render(renderer, context) {
    const handler = this.handlers.get(this.currentState);
    if (handler?.render) {
      handler.render(renderer, context);
    }
  }
}
