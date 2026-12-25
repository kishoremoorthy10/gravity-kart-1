import { Theme } from "./theme.js";

export const GravityOrientations = Object.freeze([
  { id: "DOWN", label: "NORMAL ↓", gx: 0, gy: 1, color: Theme.trackEdge },
  { id: "RIGHT", label: "RIGHT →", gx: 1, gy: 0, color: Theme.boostPad },
  { id: "UP", label: "INVERTED ↑", gx: 0, gy: -1, color: Theme.railCore },
  { id: "LEFT", label: "LEFT ←", gx: -1, gy: 0, color: Theme.accentGold },
]);

/**
 * Player-controlled Gravity Kart with 4-way gravity switching,
 * track surface attachment, smooth steering, and procedural neon graphics.
 */
export class Kart {
  constructor(x = 180, y = 400) {
    this.radius = 16;
    this.maxSpeed = 380;
    this.reverseMaxSpeed = 140;
    this.acceleration = 520;
    this.brakeForce = 640;
    this.friction = 2.4;
    this.turnSpeed = 3.6;
    this.gravityStrength = 480;
    this.maxEnergy = 100;
    this.energyCost = 25;

    this.reset(x, y);
  }

  reset(x, y, angle = 0) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.angle = angle;
    this.throttle = 0;
    this.gravityIndex = 0;
    this.isGrounded = false;
    this.transitionTimer = 0;
    this.boostTimer = 0;
    this.stunTimer = 0;
    this.energy = this.maxEnergy;
    this.feedbackText = "";
    this.feedbackTimer = 0;
  }

  get gravity() {
    return GravityOrientations[this.gravityIndex];
  }

  rechargeEnergy(amount = this.maxEnergy) {
    if (this.energy >= this.maxEnergy) {
      return false;
    }
    this.energy = Math.min(this.maxEnergy, this.energy + amount);
    this.feedbackText = "ENERGY RESTORED";
    this.feedbackTimer = 0.8;
    return true;
  }

  cycleGravity(cornerZones = []) {
    if (this.energy < this.energyCost) {
      this.feedbackText = "NO ENERGY!";
      this.feedbackTimer = 0.8;
      return false;
    }

    this.energy -= this.energyCost;
    this.gravityIndex = (this.gravityIndex + 1) % GravityOrientations.length;
    this.isGrounded = false;
    this.transitionTimer = 0.35;

    // Check if player switched gravity accurately inside a corner zone
    const inZone = cornerZones.find(
      (z) => this.x >= z.x && this.x <= z.x + z.w && this.y >= z.y && this.y <= z.y + z.h
    );
    if (inZone) {
      if (this.gravity.id === inZone.expectedGravity) {
        this.boostTimer = 1.2;
        this.vx *= 1.25;
        this.vy *= 1.25;
        this.feedbackText = "PERFECT SWITCH!";
        this.feedbackTimer = 0.9;
      } else {
        this.vx *= 0.7;
        this.vy *= 0.7;
        this.feedbackText = "MISSED CORNER";
        this.feedbackTimer = 0.8;
      }
    }
  }

  /**
   * @param {number} dt
   * @param {import("../engine/InputManager.js").InputManager} input
   * @param {{ width: number, height: number }} bounds
   * @param {Array<{ x: number, y: number, w: number, h: number }>} [surfaces]
   */
  update(dt, input, bounds, surfaces = [], cornerZones = []) {
    const up = input.isDown("ArrowUp") || input.isDown("KeyW");
    const down = input.isDown("ArrowDown") || input.isDown("KeyS");
    const left = input.isDown("ArrowLeft") || input.isDown("KeyA");
    const right = input.isDown("ArrowRight") || input.isDown("KeyD");

    if (input.wasPressed("Space")) {
      this.cycleGravity(cornerZones);
    }

    if (this.transitionTimer > 0) {
      this.transitionTimer = Math.max(0, this.transitionTimer - dt);
    }
    if (this.boostTimer > 0) {
      this.boostTimer = Math.max(0, this.boostTimer - dt);
    }
    if (this.stunTimer > 0) {
      this.stunTimer = Math.max(0, this.stunTimer - dt);
    }
    if (this.feedbackTimer > 0) {
      this.feedbackTimer = Math.max(0, this.feedbackTimer - dt);
    }

    // Steering (disabled while stunned)
    const speed = Math.hypot(this.vx, this.vy);
    const steerFactor = 0.55 + 0.45 * Math.min(speed / this.maxSpeed, 1);
    if (this.stunTimer <= 0) {
      if (left) {
        this.angle -= this.turnSpeed * steerFactor * dt;
      }
      if (right) {
        this.angle += this.turnSpeed * steerFactor * dt;
      }
    }

    const dirX = Math.cos(this.angle);
    const dirY = Math.sin(this.angle);

    // Acceleration & braking (disabled while stunned)
    this.throttle = 0;
    if (this.stunTimer <= 0) {
      if (up) {
        this.vx += dirX * this.acceleration * dt;
        this.vy += dirY * this.acceleration * dt;
        this.throttle = 1;
      } else if (down) {
        this.vx -= dirX * this.brakeForce * dt;
        this.vy -= dirY * this.brakeForce * dt;
        this.throttle = -0.5;
      }
    }

    // Apply active gravity force
    const g = this.gravity;
    this.vx += g.gx * this.gravityStrength * dt;
    this.vy += g.gy * this.gravityStrength * dt;

    // Natural drag / friction
    const drag = Math.max(0, 1 - this.friction * dt);
    this.vx *= drag;
    this.vy *= drag;

    // Clamp max speed (boosted if corner switch was accurate)
    const activeMax = this.boostTimer > 0 ? this.maxSpeed * 1.35 : this.maxSpeed;
    const newSpeed = Math.hypot(this.vx, this.vy);
    const limit = down && !up ? this.reverseMaxSpeed : activeMax;
    if (newSpeed > limit) {
      const scale = limit / newSpeed;
      this.vx *= scale;
      this.vy *= scale;
    }

    // Integrate position with sub-steps to prevent tunneling through thin track segments
    const subSteps = 4;
    const subDt = dt / subSteps;
    this.isGrounded = false;
    for (let i = 0; i < subSteps; i++) {
      this.x += this.vx * subDt;
      this.y += this.vy * subDt;
      this._resolveSurfaces(surfaces);
      this._constrainToBounds(bounds.width, bounds.height);
    }
  }

  /**
   * Rotation-invariant circle-vs-AABB hazard collision check.
   * Applies speed reduction, temporary stun, and knockback on impact.
   * @param {Array<{ x: number, y: number, w: number, h: number, kind?: string }>} hazards
   */
  checkHazards(hazards) {
    if (this.stunTimer > 0) {
      return false;
    }

    const r = this.radius - 2;
    for (const hz of hazards) {
      const closestX = Math.max(hz.x, Math.min(this.x, hz.x + hz.w));
      const closestY = Math.max(hz.y, Math.min(this.y, hz.y + hz.h));
      const dx = this.x - closestX;
      const dy = this.y - closestY;

      if (dx * dx + dy * dy < r * r) {
        this.stunTimer = 0.6;
        this.boostTimer = 0;
        this.vx *= -0.35;
        this.vy *= -0.35;
        this.feedbackText = "HAZARD HIT!";
        this.feedbackTimer = 0.8;
        return true;
      }
    }
    return false;
  }

  _resolveSurfaces(surfaces) {
    const r = this.radius;
    for (const s of surfaces) {
      const closestX = Math.max(s.x, Math.min(this.x, s.x + s.w));
      const closestY = Math.max(s.y, Math.min(this.y, s.y + s.h));
      const dx = this.x - closestX;
      const dy = this.y - closestY;
      const distSq = dx * dx + dy * dy;

      if (distSq < r * r) {
        const dist = Math.sqrt(distSq) || 0.001;
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = r - dist;

        this.x += nx * overlap;
        this.y += ny * overlap;

        // Preserve tangential velocity along the surface; zero out inward normal velocity
        const vn = this.vx * nx + this.vy * ny;
        if (vn < 0) {
          this.vx -= vn * nx;
          this.vy -= vn * ny;
        }

        // Mark grounded if surface opposes current gravity
        const g = this.gravity;
        if (nx * g.gx + ny * g.gy < -0.5) {
          this.isGrounded = true;
        }
      }
    }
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
    const g = this.gravity;
    const speedRatio = Math.min(Math.hypot(this.vx, this.vy) / this.maxSpeed, 1);

    // Gravity transition pulse ring
    if (this.transitionTimer > 0) {
      const t = 1 - this.transitionTimer / 0.35;
      ctx.save();
      ctx.strokeStyle = g.color;
      ctx.globalAlpha = 1 - t;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius + t * 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Directional gravity indicator arrow
    ctx.save();
    ctx.strokeStyle = g.color;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 2;
    const ax = this.x + g.gx * (this.radius + 10);
    const ay = this.y + g.gy * (this.radius + 10);
    ctx.beginPath();
    ctx.moveTo(this.x + g.gx * (this.radius + 3), this.y + g.gy * (this.radius + 3));
    ctx.lineTo(ax, ay);
    ctx.stroke();
    ctx.restore();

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
    ctx.shadowColor = g.color;
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#0f172a";
    ctx.strokeStyle = g.color;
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

    // Floating corner feedback text
    if (this.feedbackTimer > 0 && this.feedbackText) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, this.feedbackTimer * 1.5);
      ctx.font = "700 12px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = this.boostTimer > 0 ? Theme.boostPad : Theme.hazardCore;
      ctx.fillText(this.feedbackText, this.x, this.y - this.radius - 14);
      ctx.restore();
    }
  }
}
