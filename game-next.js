import { MilanoGame } from './game.js';
import { createVisuals, configureHiDPI, advanceVisuals, drawBackdrop, drawBullet, drawEnemyBullet, drawPlayer, drawDrone, drawBoss, drawBossBeam, drawParticles, drawScreenFx, drawSkillFx, drawMilanoShip, drawCorvus } from './game-fx.js';
import { initBossState, startBoss, updateBoss, hitBoss, bossPayload } from './game-boss.js';

const W = 1280;
const H = 640;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export class MilanoGameEnhanced extends MilanoGame {
  constructor(canvas, hooks = {}) {
    super(canvas, hooks);
    this.visuals = createVisuals();
    this.dpr = configureHiDPI(canvas, this.ctx);
    const resize = () => { this.dpr = configureHiDPI(canvas, this.ctx); };
    window.addEventListener('resize', resize);
    document.addEventListener('fullscreenchange', resize);
  }

  resetState() {
    super.resetState();
    initBossState(this);
    this.corvusSpawned = false;
  }

  sfx(name) {
    super.sfx(name);
    if (name === 'boss') {
      this.tone(58, .75, 'sawtooth', .045, -18);
      this.tone(116, .9, 'triangle', .025, 44);
    }
    if (name === 'phase') {
      this.tone(196, .3, 'sawtooth', .025, 180);
      setTimeout(() => this.tone(392, .35, 'triangle', .02, 120), 110);
    }
    if (name === 'charge') this.tone(240, .18, 'sine', .018, 320);
    if (name === 'beam') this.tone(115, .6, 'sawtooth', .035, 190);
    if (name === 'bossHit') this.tone(150, .07, 'square', .02, -45);
    if (name === 'shield') this.tone(620, .07, 'sine', .018, -180);
    if (name === 'blast') { this.tone(90, .35, 'sawtooth', .035, 240); this.tone(440, .22, 'triangle', .02, -260); }
    if (name === 'crit') { this.tone(660, .12, 'square', .028, 240); setTimeout(() => this.tone(990, .16, 'triangle', .02, 120), 70); }
    if (name === 'victory') [220, 330, 440, 660, 880].forEach((note, i) => setTimeout(() => this.tone(note, .28, 'triangle', .03, 60), i * 100));
  }

  autoAim() {
    if (this.boss && !this.boss.dead) {
      this.pointer.x = this.boss.x - 40;
      this.pointer.y = this.boss.y - 20;
      return;
    }
    super.autoAim();
  }

  spawnEnemy() {
    if (this.boss) return;
    if (!this.corvusSpawned && this.kills >= 4 && this.kills < 12) {
      this.corvusSpawned = true;
      this.enemies.push({
        x: W + 50, y: 150 + Math.random() * 270, baseY: 280, targetX: 820,
        vx: -82, hp: 6, maxHp: 6, phase: 0, fireTimer: 1.1,
        radius: 34, elite: true, kind: 'corvus', hitFlash: 0
      });
      this.addFloater(1060, 210, 'CORVUS GLAVE', '#c9a0ff');
      this.sfx('boss');
      return;
    }
    super.spawnEnemy();
  }

  fire() {
    const before = this.bullets.length;
    super.fire();
    const bullet = this.bullets[before];
    if (!bullet) return;
    const crit = this.shots % 3 === 0;
    bullet.damage = crit ? 46 : 18;
    bullet.kind = crit ? 'crit' : 'plasma';
    if (!crit) return;
    bullet.radius = 9;
    this.addFloater(this.player.x + 18, this.player.y - 50, 'MIX CRIT', '#ffd76b');
    for (let i = 0; i < 12; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 70 + Math.random() * 140;
      this.particle(bullet.x, bullet.y, i % 2 ? '#ffd76b' : '#8fd8ff', 2 + Math.random() * 3, Math.cos(angle) * speed, Math.sin(angle) * speed, .35, 'tape');
    }
    this.sfx('crit');
    this.shake = Math.max(this.shake, 4);
  }

  novaBlast() {
    const used = this.status === 'running' && this.player.energy >= 30 && this.player.blastCooldown <= 0;
    super.novaBlast();
    if (!used || !this.boss || this.boss.dead || !this.bossActive) return;
    if (Math.hypot(this.player.x - this.boss.x, this.player.y - this.boss.y) < 270) {
      hitBoss(this, { x: this.boss.x - 30, y: this.boss.y, damage: 45, radius: 8, kind: 'nova' });
      this.explode(this.boss.x - 40, this.boss.y, '#8fd8ff', 14);
    }
  }

  particle(x, y, color, size, vx, vy, life, shape = 'spark') {
    super.particle(x, y, color, size, vx, vy, life);
    const created = this.particles[this.particles.length - 1];
    if (created) { created.shape = shape; created.glow = true; }
  }

  explode(x, y, color = '#ef8a53', amount = 18) {
    super.explode(x, y, color, amount);
    this.particle(x, y, color, Math.max(8, amount * .55), 0, 0, .5, 'ring');
  }

  update(dt) {
    super.update(dt);
    if (this.status !== 'running') return;
    updateBoss(this, dt);
    if (this.status !== 'running') return;
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      if (hitBoss(this, this.bullets[i])) this.bullets.splice(i, 1);
    }
    this.emit();
  }

  finish(won) {
    if (this.status !== 'running') return;
    if (won && !this.bossDefeated) { startBoss(this); return; }
    this.status = won ? 'won' : 'lost';
    this.pointer.down = false;
    if (won) {
      this.score += Math.max(0, Math.round(3000 - this.elapsed * 20));
      this.sfx('win');
    }
    this.emit();
    this.hooks.onEnd?.({
      won,
      bossDefeated: this.bossDefeated,
      score: this.score,
      accuracy: this.shots ? Math.round(this.hits / this.shots * 100) : 0,
      elapsed: this.elapsed
    });
  }

  emit() {
    this.hooks.onUpdate?.({
      health: this.player.health,
      energy: this.player.energy,
      score: this.score,
      kills: this.kills,
      combo: this.combo,
      status: this.status,
      bossActive: this.bossActive,
      bossDefeated: this.bossDefeated,
      blastCooldown: this.player.blastCooldown,
      shieldTimer: this.player.shieldTimer,
      shieldCooldown: this.player.shieldCooldown,
      boss: bossPayload(this)
    });
  }

  loop(time) {
    const dt = Math.min((time - this.lastTime) / 1000, .034);
    this.lastTime = time;
    if (this.status === 'running') this.update(dt);
    else if (this.status === 'idle') this.player.y = 330 + Math.sin(time / 700) * 12;
    advanceVisuals(this.visuals, dt, this.status === 'running' ? 1 : .14);
    this.draw(time / 1000);
    requestAnimationFrame(this.loop);
  }

  draw(time) {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.save();
    if (this.shake > 0) ctx.translate((Math.random() - .5) * this.shake * .9, (Math.random() - .5) * this.shake * .9);

    const bossPhase = this.boss?.phase || 0;
    drawBackdrop(ctx, this.visuals, time, this.platforms, bossPhase);
    drawMilanoShip(ctx, 960 + Math.sin(time * .22) * 150, 170, .92, time);
    drawBossBeam(ctx, this.bossBeam, time);
    for (const enemy of this.enemies) {
      if (enemy.kind === 'corvus') drawCorvus(ctx, enemy, time);
      else drawDrone(ctx, enemy, time);
    }
    if (this.boss) drawBoss(ctx, this.boss, time);
    drawPlayer(ctx, this.player, time, {
      pointer: this.pointer,
      status: this.status,
      invulnerable: this.player.shieldTimer > 0 ? 0 : this.player.invulnerable,
      jetting: (this.keys.has('Space') && this.player.energy > 0 && this.status === 'running') || this.status === 'idle'
    });
    for (const bullet of this.bullets) drawBullet(ctx, bullet, time);
    for (const bullet of this.enemyBullets) drawEnemyBullet(ctx, bullet, time);
    drawParticles(ctx, this.particles, time);

    ctx.textAlign = 'center';
    ctx.font = '700 15px "Space Mono", monospace';
    for (const floater of this.floaters) {
      ctx.globalAlpha = clamp(floater.life / .8, 0, 1);
      ctx.shadowColor = floater.color;
      ctx.shadowBlur = 12;
      ctx.fillStyle = floater.color;
      ctx.fillText(floater.text, floater.x, floater.y);
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;

    if (this.boss && this.boss.intro > 0 && !this.boss.dead) {
      const alpha = clamp(this.boss.intro / 1.2, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#f9dfa1';
      ctx.font = '700 12px "Space Mono", monospace';
      ctx.fillText('FINAL BOSS · ORIGINAL FAN ART', W / 2, 150);
      ctx.font = '800 38px "Barlow Condensed", sans-serif';
      ctx.fillText('无限泰坦 / INFINITY TITAN', W / 2, 190);
      ctx.globalAlpha = 1;
    }

    if (this.status === 'running') {
      ctx.strokeStyle = '#dce8dc55';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(this.pointer.x, this.pointer.y, 13, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(this.pointer.x - 20, this.pointer.y); ctx.lineTo(this.pointer.x - 7, this.pointer.y);
      ctx.moveTo(this.pointer.x + 7, this.pointer.y); ctx.lineTo(this.pointer.x + 20, this.pointer.y);
      ctx.moveTo(this.pointer.x, this.pointer.y - 20); ctx.lineTo(this.pointer.x, this.pointer.y - 7);
      ctx.moveTo(this.pointer.x, this.pointer.y + 7); ctx.lineTo(this.pointer.x, this.pointer.y + 20);
      ctx.stroke();
      ctx.font = '9px "Space Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillStyle = this.player.dashCooldown > 0 ? '#91a5a4' : '#b9d7c7';
      ctx.fillText(this.player.dashCooldown > 0 ? `DASH ${this.player.dashCooldown.toFixed(1)}s` : 'DASH READY', 25, H - 24);
      ctx.fillStyle = this.player.blastCooldown > 0 ? '#91a5a4' : '#8fd8ff';
      ctx.fillText(this.player.blastCooldown > 0 ? `Q NOVA ${this.player.blastCooldown.toFixed(1)}s` : 'Q NOVA READY', 25, H - 38);
      ctx.fillStyle = this.player.shieldCooldown > 0 ? '#91a5a4' : '#8fd8ff';
      ctx.fillText(this.player.shieldTimer > 0 ? `E SHIELD ${this.player.shieldTimer.toFixed(1)}s` : this.player.shieldCooldown > 0 ? `E SHIELD ${this.player.shieldCooldown.toFixed(1)}s` : 'E SHIELD READY', 25, H - 52);
    }

    drawSkillFx(ctx, this, time);
    drawScreenFx(ctx, time, bossPhase);
    ctx.restore();
  }
}
