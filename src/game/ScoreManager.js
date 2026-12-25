/**
 * Tracks elapsed time, distance traveled, gravity transitions,
 * hazard penalties, and racing score.
 */
export class ScoreManager {
  constructor() {
    this.reset();
  }

  reset() {
    this.score = 0;
    this.elapsedTime = 0;
    this.distance = 0;
    this.gravityTransitions = 0;
    this.perfectSwitches = 0;
    this.collisions = 0;
  }

  update(dt, speed) {
    this.elapsedTime += dt;
    const stepDist = speed * dt;
    this.distance += stepDist;
    // Award points for fast driving
    if (speed > 180) {
      this.score += stepDist * 0.05;
    }
  }

  onGravitySwitch(isPerfect = false) {
    this.gravityTransitions += 1;
    if (isPerfect) {
      this.perfectSwitches += 1;
      this.score += 150;
    } else {
      this.score += 25;
    }
  }

  onSwitchActivated() {
    this.score += 200;
  }

  onHazardHit() {
    this.collisions += 1;
    this.score = Math.max(0, this.score - 100);
  }

  onLevelComplete() {
    const timeBonus = Math.max(0, Math.round((60 - this.elapsedTime) * 10));
    this.score += 500 + timeBonus;
  }

  get displayScore() {
    return Math.round(this.score);
  }
}
