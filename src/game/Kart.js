import { Theme } from "./theme.js";

/**
 * Player-controlled Gravity Kart with arcade physics, smooth steering,
 * direction tracking, boundary collisions, and procedural neon graphics.
 */
export class Kart {
  constructor(x = 180, y = 400) {
    this.reset(x, y);

    this.radius = 16;
    this.maxSpeed = 380;
    this.reverseMaxSpeed = 140;
    this.acceleration = 520;
    this.brakeForce = 640;
    this.friction = 2.4;
    this.turnSpeed = 3.6; // radians per second
  }

  reset(x, y, angle = 0) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.angle = angle;
    this.throttle = 0;
    this.gravityDir = 1; // 1 = normal, -1 = inverted
  }

  toggleGravity() {
    this.gravityDir *= -1;
  }

  /**
   * @param {number} dt
   * @param {import("../engine/InputManager.js").InputManager} input
   * @param {{ width: number, height: number }} bounds
   */
  update(dt, input, bounds) {
    const up = input.isDown("ArrowUp") || input.isDown("KeyW");
    const down = input.isDown("ArrowDown") || input.isDown("KeyS");
    const left = input.isDown("ArrowLeft") || input.isDown("KeyA");
    const right = input.isDown("ArrowRight") || input.isDown("KeyD");

    if (input.wasPressed("Space")) {
      this.toggleGravity();
    }

    // Steering: responsive at all speeds, slightly tighter when moving
    const speed = Math.hypot(this.vx, this.vy);
    const steerFactor = 0.55 + 0.45 * Math.min(speed / this.maxSpeed, 1);
    if (left) {
      this.angle -= this.turnSpeed * steerFactor * dt;
    }
    if (right) {
      this.angle += this.turnSpeed * steerFactor * dt;
    }

    const dirX = Math.cos(this.angle);
    const dirY = Math.sin(this.angle);

    // Acceleration & braking
    this.throttle = 0;
    if (up) {
      this.vx += dirX * this.acceleration * dt;
      this.vy += dirY * this.acceleration * dt;
      this.throttle = 1;
    } else if (down) {
      this.vx -= dirX * this.brakeForce * dt;
      this.vy -= dirY * this.brakeForce * dt;
      this.throttle = -0.5;
    }

    // Natural drag / friction
    const drag = Math.max(0, 1 - this.friction * dt);
    this.vx *= drag;
    this.vy *= drag;

    // Clamp max speed
    const newSpeed = Math.hypot(this.vx, this.vy);
    const limit = down && !up ? this.reverseMaxSpeed : this.maxSpeed;
    if (newSpeed > limit) {
      const scale = limit / newSpeed;
      this.vx *= scale;
      this.vy *= scale;
    }

    // Integrate position
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Single-screen boundary collision
    this._constrainToBounds(bounds.width, bounds.height);
  }

  _constrainToBounds(width, height) {
    const pad = this.radius + 6;
    const bounce = -0.35;

    if (this.x < pad) {
      this.x = pad;
      this.vx *= bounce;
    } else if (this.x > width - pad) {
      this.x = width - pad;
      this.vx *= bounce;
    }

    if (this.y < pad) {
      this.y = pad;
      this.vy *= bounce;
    } else if (this.y > height - pad) {
      this.y = height - pad;
      this.vy *= bounce;
    }
  }

  /**
   * @param {import("../engine/Renderer.js").Renderer} renderer
   */
  render(renderer) {
    const { ctx } = renderer;
    const speedRatio = Math.min(Math.hypot(this.vx, this.vy) / this.maxSpeed, 1);

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    // Thruster flame when accelerating
    if (this.throttle > 0 || speedRatio > 0.15) {
      const flameLen = 10 + speedRatio * 14 + (this.throttle > 0 ? 6 : 0);
      ctx.fillStyle = Theme.railCore;
      ctx.shadowColor = Theme.railGlow;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(-14, -5);
      ctx.lineTo(-14 - flameLen, 0);
      ctx.lineTo(-14, 5);
      ctx.closePath();
      ctx.fill();
    }

    // Main chassis
    ctx.shadowColor = this.gravityDir === 1 ? Theme.trackGlow : Theme.railGlow;
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#0f172a";
    ctx.strokeStyle = this.gravityDir === 1 ? Theme.trackEdge : Theme.railCore;
    ctx.lineWidth = 2.2;

    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-10, -11);
    ctx.lineTo(-14, -6);
    ctx.lineTo(-14, 6);
    ctx.lineTo(-10, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cockpit canopy
    ctx.shadowBlur = 0;
    ctx.fillStyle = Theme.boostPad;
    ctx.beginPath();
    ctx.ellipse(2, 0, 6, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Nose direction indicator
    ctx.fillStyle = Theme.accentGold;
    ctx.beginPath();
    ctx.arc(13, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
