const GAMEPLAY_KEYS = new Set([
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Space",
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
]);

/**
 * Tracks keyboard and pointer input state for the game loop.
 */
export class InputManager {
  constructor(targetElement = window) {
    this.targetElement = targetElement;
    this.keysDown = new Set();
    this.keysPressed = new Set();

    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onBlur = this._onBlur.bind(this);

    window.addEventListener("keydown", this._onKeyDown);
    window.addEventListener("keyup", this._onKeyUp);
    window.addEventListener("blur", this._onBlur);
  }

  _onKeyDown(event) {
    if (GAMEPLAY_KEYS.has(event.code)) {
      event.preventDefault();
    }
    if (!this.keysDown.has(event.code)) {
      this.keysPressed.add(event.code);
    }
    this.keysDown.add(event.code);
  }

  _onKeyUp(event) {
    this.keysDown.delete(event.code);
  }

  _onBlur() {
    this.keysDown.clear();
    this.keysPressed.clear();
  }

  /**
   * Returns true while the key is held down.
   * @param {string} code
   */
  isDown(code) {
    return this.keysDown.has(code);
  }

  /**
   * Returns true only on the frame the key was pressed.
   * @param {string} code
   */
  wasPressed(code) {
    return this.keysPressed.has(code);
  }

  /**
   * Clears per-frame pressed keys at the end of each update tick.
   */
  endFrame() {
    this.keysPressed.clear();
  }

  destroy() {
    window.removeEventListener("keydown", this._onKeyDown);
    window.removeEventListener("keyup", this._onKeyUp);
    window.removeEventListener("blur", this._onBlur);
  }
}
