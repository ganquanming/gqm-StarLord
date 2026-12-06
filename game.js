const W = 1280;
const H = 640;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const random = (min, max) => min + Math.random() * (max - min);
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export class MilanoGame {
  constructor(canvas, hooks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.hooks = hooks;
    this.active = false;
    this.status = 'idle';
    this.soundEnabled = true;
    this.keys = new Set();
    this.pointer = { x: 930, y: 300, down: false };
    this.lastTime = performance.now();
    this.elapsed = 0;
    this.shake = 0;
    this.stars = Array.from({ length: 150 }, () => ({ x: Math.random() * W, y: Math.random() * H, size: random(.4, 2), speed: random(5, 45), alpha: random(.2, .85) }));
    this.platforms = [{ x: 480, y: 464, w: 155, h: 16 }, { x: 940, y: 525, w: 135, h: 15 }];
    this.resetState();
    this.bindEvents();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  resetState() {
    this.player = { x: 215, y: 330, vx: 0, vy: 0, health: 100, energy: 100, fireCooldown: 0, dashCooldown: 0, invulnerable: 0, gunSide: 1, blastCooldown: 0, shieldTimer: 0, shieldCooldown: 0 };
    this.bullets = [];
    this.enemyBullets = [];
    this.blasts = [];
    this.enemies = [];
    this.particles = [];
    this.floaters = [];
    this.kills = 0;
    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.shots = 0;
    this.hits = 0;
    this.spawnTimer = .5;
    this.elapsed = 0;
    this.shake = 0;
  }

  bindEvents() {
    window.addEventListener('keydown', event => {
      if (!this.active) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
      this.keys.add(event.code);
      if (event.code === 'Enter' && ['idle', 'won', 'lost'].includes(this.status)) this.start();
      if (event.code === 'KeyP' && !event.repeat) this.togglePause();
      if ((event.code === 'ShiftLeft' || event.code === 'ShiftRight') && !event.repeat) this.dash();
      if (event.code === 'KeyQ' && !event.repeat) this.novaBlast();
      if (event.code === 'KeyE' && !event.repeat) this.starShield();
    });
    window.addEventListener('keyup', event => this.keys.delete(event.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.pointer.down = false; if (this.status === 'running') this.togglePause(); });
    const locate = event => {
      const rect = this.canvas.getBoundingClientRect();
      this.pointer.x = (event.clientX - rect.left) * W / rect.width;
      this.pointer.y = (event.clientY - rect.top) * H / rect.height;
    };
    this.canvas.addEventListener('pointermove', locate);
    this.canvas.addEventListener('pointerdown', event => { locate(event); this.pointer.down = true; this.canvas.setPointerCapture?.(event.pointerId); this.ensureAudio(); });
    this.canvas.addEventListener('pointerup', () => { this.pointer.down = false; });
    this.canvas.addEventListener('pointercancel', () => { this.pointer.down = false; });
    this.canvas.addEventListener('contextmenu', event => event.preventDefault());
    document.querySelectorAll('[data-key]').forEach(button => {
      button.addEventListener('pointerdown', event => { event.preventDefault(); this.keys.add(button.dataset.key); button.setPointerCapture?.(event.pointerId); });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => button.addEventListener(type, () => this.keys.delete(button.dataset.key)));
    });
    const mobileFire = document.querySelector('#mobileFire');
    mobileFire?.addEventListener('pointerdown', event => { event.preventDefault(); this.pointer.down = true; this.autoAim(); mobileFire.setPointerCapture?.(event.pointerId); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => mobileFire?.addEventListener(type, () => { this.pointer.down = false; }));
  }

  setActive(active) {
    this.active = active;
    if (!active && this.status === 'running') this.togglePause();
    this.keys.clear();
    this.pointer.down = false;
  }

  start() {
    this.resetState();
    this.status = 'running';
    this.pointer.down = false;
    this.ensureAudio();
    this.hooks.onStart?.();
    this.sfx('start');
    this.emit();
  }

  togglePause() {
    if (this.status === 'running') {
      this.status = 'paused';
      this.pointer.down = false;
      this.hooks.onPause?.(true);
    } else if (this.status === 'paused') {
      this.status = 'running';
      this.lastTime = performance.now();
      this.hooks.onPause?.(false);
      this.ensureAudio();
    }
    this.emit();
  }

  toggleSound() {
    this.soundEnabled = !this.soundEnabled;
    return this.soundEnabled;
  }

  ensureAudio() {
    if (!this.soundEnabled) return;
    if (!this.audio) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) this.audio = new AudioContext();
    }
    if (this.audio?.state === 'suspended') this.audio.resume();
  }

  tone(frequency, duration, type = 'square', volume = .025, slide = 0) {
    if (!this.soundEnabled || !this.audio) return;
    const now = this.audio.currentTime;
    const oscillator = this.audio.createOscillator();
    const gain = this.audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    if (slide) oscillator.frequency.exponentialRampToValueAtTime(Math.max(30, frequency + slide), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(.0001, now + duration);
    oscillator.connect(gain).connect(this.audio.destination);
    oscillator.start(now); oscillator.stop(now + duration);
  }

  sfx(name) {
    if (name === 'shoot') this.tone(230, .07, 'square', .012, -130);
    if (name === 'hit') this.tone(95, .08, 'sawtooth', .025, 40);
    if (name === 'explode') { this.tone(75, .22, 'sawtooth', .04, -35); this.tone(180, .1, 'square', .018, -100); }
    if (name === 'hurt') this.tone(120, .25, 'sawtooth', .035, -70);
    if (name === 'dash') this.tone(280, .15, 'sine', .03, 380);
    if (name === 'start') { this.tone(220, .16, 'triangle', .03, 220); setTimeout(() => this.tone(440, .25, 'triangle', .025, 220), 120); }
    if (name === 'win') [330, 440, 554, 660].forEach((note, i) => setTimeout(() => this.tone(note, .3, 'triangle', .035, 80), i * 120));
  }

  autoAim() {
    if (!this.enemies.length) { this.pointer.x = W; this.pointer.y = this.player.y; return; }
    const target = this.enemies.reduce((nearest, enemy) => distance(this.player, enemy) < distance(this.player, nearest) ? enemy : nearest, this.enemies[0]);
    this.pointer.x = target.x;
    this.pointer.y = target.y;
  }

  dash() {
    if (this.status !== 'running' || this.player.dashCooldown > 0) return;
    const direction = this.pointer.x >= this.player.x ? 1 : -1;
    this.player.vx = direction * 720;
    this.player.invulnerable = .42;
    this.player.dashCooldown = 1.65;
    this.shake = 4;
    for (let i = 0; i < 16; i++) this.particle(this.player.x, this.player.y, '#9bd6cb', random(1, 4), random(-180, 180), random(-100, 100), .45);
    this.sfx('dash');
  }

  novaBlast() {
    const p = this.player;
    if (this.status !== 'running' || p.blastCooldown > 0 || p.energy < 30) return;
    p.energy -= 30;
    p.blastCooldown = 8;
    p.invulnerable = Math.max(p.invulnerable, .3);
    this.blasts.push({ x: p.x, y: p.y, radius: 18, life: .55, maxLife: .55 });
    this.shake = 9;
    this.sfx('blast');
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      if (distance(p, enemy) > 250) continue;
      enemy.hp -= 2;
      enemy.hitFlash = .14;
      this.hits++;
      this.explode(enemy.x, enemy.y, '#ffd08a', 8);
      if (enemy.hp <= 0) {
        this.enemies.splice(i, 1);
        this.kills++;
        this.combo = Math.min(9, this.combo + 1);
        this.comboTimer = 3.2;
        this.score += 90 * Math.max(1, this.combo);
        this.explode(enemy.x, enemy.y, '#e77a51', 18);
        if (this.kills >= 12) this.finish(true);
      }
    }
    this.enemyBullets = this.enemyBullets.filter(bullet => distance(p, bullet) > 250);
    this.addFloater(p.x, p.y - 48, 'NOVA BLAST', '#8fd8ff');
  }

  starShield() {
    const p = this.player;
    if (this.status !== 'running' || p.shieldCooldown > 0 || p.energy < 22) return;
    p.energy -= 22;
    p.shieldTimer = 3.2;
    p.shieldCooldown = 12;
    p.invulnerable = Math.max(p.invulnerable, p.shieldTimer);
    this.sfx('shield');
    this.addFloater(p.x, p.y - 48, 'STAR SHIELD', '#8fd8ff');
  }

  fire() {
    const p = this.player;
    if (p.fireCooldown > 0) return;
    let dx = this.pointer.x - p.x;
    let dy = this.pointer.y - p.y;
    const length = Math.hypot(dx, dy) || 1;
    dx /= length; dy /= length;
    p.gunSide *= -1;
    this.bullets.push({ x: p.x + dx * 34, y: p.y - 9 + p.gunSide * 8, vx: dx * 850, vy: dy * 850, life: 1.5, radius: 4 });
    p.fireCooldown = .135;
    p.vx -= dx * 8;
    this.shots++;
    this.sfx('shoot');
    for (let i = 0; i < 3; i++) this.particle(p.x + dx * 38, p.y - 9, '#ffd18a', random(1, 3), dx * random(60, 160) + random(-30, 30), dy * random(60, 160) + random(-30, 30), .16);
  }

  spawnEnemy() {
    const elite = this.kills >= 7 && Math.random() > .55;
    this.enemies.push({
      x: W + 60, y: random(110, 480), baseY: random(120, 450), targetX: random(770, 1130),
      vx: elite ? -125 : -95, hp: elite ? 3 : 2, maxHp: elite ? 3 : 2,
      phase: random(0, Math.PI * 2), fireTimer: random(.9, 2.1), radius: elite ? 30 : 25, elite, hitFlash: 0
    });
  }

  particle(x, y, color, size, vx, vy, life) {
    this.particles.push({ x, y, color, size, vx, vy, life, maxLife: life });
  }

  explode(x, y, color = '#ef8a53', amount = 18) {
    for (let i = 0; i < amount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = random(45, 260);
      this.particle(x, y, i % 3 === 0 ? '#f7d89b' : color, random(1.5, 5), Math.cos(angle) * speed, Math.sin(angle) * speed, random(.25, .8));
    }
  }

  addFloater(x, y, text, color = '#f2c77d') {
    this.floaters.push({ x, y, text, color, life: .8 });
  }

  update(dt) {
    const p = this.player;
    this.elapsed += dt;
    p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    p.blastCooldown = Math.max(0, p.blastCooldown - dt);
    p.shieldCooldown = Math.max(0, p.shieldCooldown - dt);
    p.shieldTimer = Math.max(0, p.shieldTimer - dt);
    p.invulnerable = Math.max(0, p.invulnerable - dt);
    for (const blast of this.blasts) { blast.life -= dt; blast.radius = 18 + (1 - blast.life / blast.maxLife) * 250; }
    this.blasts = this.blasts.filter(blast => blast.life > 0);
    this.shake = Math.max(0, this.shake - dt * 20);
    this.comboTimer -= dt;
    if (this.comboTimer <= 0) this.combo = 0;

    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight');
    const up = this.keys.has('KeyW') || this.keys.has('ArrowUp');
    const down = this.keys.has('KeyS') || this.keys.has('ArrowDown');
    const horizontal = Number(right) - Number(left);
    const vertical = Number(down) - Number(up);
    p.vx += horizontal * 1100 * dt;
    p.vy += (vertical * 650 + 145) * dt;
    if (this.keys.has('Space') && p.energy > 0) {
      p.vy -= 1080 * dt;
      p.energy = Math.max(0, p.energy - 29 * dt);
      if (Math.random() > .35) this.particle(p.x - 7 + random(-9, 9), p.y + 31, '#f29a56', random(2, 5), random(-50, 50), random(120, 240), .25);
    } else {
      p.energy = Math.min(100, p.energy + (p.y > 548 ? 33 : 19) * dt);
    }
    p.vx *= Math.pow(.035, dt);
    p.vy *= Math.pow(.23, dt);
    p.vx = clamp(p.vx, -390, 390);
    p.vy = clamp(p.vy, -365, 340);
    const previousY = p.y;
    p.x = clamp(p.x + p.vx * dt, 38, W - 42);
    p.y += p.vy * dt;
    if (p.y < 82) { p.y = 82; p.vy = Math.max(0, p.vy); }
    if (p.y > 557) { p.y = 557; p.vy = Math.min(0, p.vy); }
    for (const platform of this.platforms) {
      if (p.vy >= 0 && previousY + 31 <= platform.y && p.y + 31 >= platform.y && p.x > platform.x - 15 && p.x < platform.x + platform.w + 15) {
        p.y = platform.y - 31; p.vy = 0;
      }
    }
    if (this.pointer.down || this.keys.has('KeyJ')) {
      if (matchMedia('(pointer: coarse)').matches && this.pointer.down) this.autoAim();
      this.fire();
    }

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.enemies.length < 6 && this.kills < 12) {
      this.spawnEnemy();
      this.spawnTimer = Math.max(.7, 1.45 - this.elapsed * .006);
    }

    for (const bullet of this.bullets) { bullet.x += bullet.vx * dt; bullet.y += bullet.vy * dt; bullet.life -= dt; }
    for (const bullet of this.enemyBullets) { bullet.x += bullet.vx * dt; bullet.y += bullet.vy * dt; bullet.life -= dt; }

    for (const enemy of this.enemies) {
      enemy.phase += dt * 2.1;
      enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);
      if (enemy.x > enemy.targetX) enemy.x += enemy.vx * dt;
      else enemy.x += Math.sin(enemy.phase * .55) * 16 * dt;
      enemy.y += (enemy.baseY + Math.sin(enemy.phase) * 54 - enemy.y) * dt * 2.2;
      enemy.fireTimer -= dt;
      if (enemy.fireTimer <= 0 && enemy.x < W - 25) {
        const dx = p.x - enemy.x; const dy = p.y - enemy.y;
        const len = Math.hypot(dx, dy) || 1;
        const speed = enemy.elite ? 310 : 260;
        this.enemyBullets.push({ x: enemy.x - 22, y: enemy.y, vx: dx / len * speed, vy: dy / len * speed, life: 5, radius: enemy.elite ? 7 : 5 });
        enemy.fireTimer = random(enemy.elite ? 1.1 : 1.65, enemy.elite ? 1.8 : 2.7);
      }
    }

    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const bullet = this.bullets[i];
      let remove = bullet.life <= 0 || bullet.x < -20 || bullet.x > W + 20 || bullet.y < 40 || bullet.y > H;
      for (let j = this.enemies.length - 1; j >= 0 && !remove; j--) {
        const enemy = this.enemies[j];
        if (distance(bullet, enemy) < enemy.radius + 5) {
          remove = true;
          enemy.hp--;
          enemy.hitFlash = .1;
          this.hits++;
          this.explode(bullet.x, bullet.y, '#e9bc76', 5);
          this.sfx('hit');
          if (enemy.hp <= 0) {
            this.enemies.splice(j, 1);
            this.kills++;
            this.combo = Math.min(9, this.combo + 1);
            this.comboTimer = 3.2;
            const gain = (enemy.elite ? 180 : 100) * Math.max(1, this.combo);
            this.score += gain;
            this.addFloater(enemy.x, enemy.y - 25, `+${gain}${this.combo > 1 ? `  ×${this.combo}` : ''}`);
            this.explode(enemy.x, enemy.y, enemy.elite ? '#bc78cf' : '#e77a51', 26);
            this.shake = 7;
            this.sfx('explode');
            if (this.kills >= 12) this.finish(true);
          }
        }
      }
      if (remove) this.bullets.splice(i, 1);
    }

    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const bullet = this.enemyBullets[i];
      let remove = bullet.life <= 0 || bullet.x < -20 || bullet.x > W + 20 || bullet.y < 40 || bullet.y > H;
      if (!remove && distance(bullet, p) < (bullet.radius || 5) + 38) {
        if (p.shieldTimer > 0) {
          const direction = Math.sign(bullet.vx) || 1;
          bullet.vx = direction * Math.abs(bullet.vx) * 1.2;
          bullet.vy *= -1;
          bullet.x = p.x + direction * 40;
          bullet.damage = 22;
          bullet.kind = 'reflected';
          bullet.life = 2;
          this.bullets.push(bullet);
          this.explode(bullet.x, bullet.y, '#8fd8ff', 6);
          this.sfx('shield');
          remove = true;
        } else if (p.invulnerable <= 0) {
          remove = true;
          this.damage(bullet.damage || 12);
        }
      }
      if (remove) this.enemyBullets.splice(i, 1);
    }

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      if (distance(enemy, p) < enemy.radius + 23 && p.invulnerable <= 0) {
        this.damage(20);
        this.explode(enemy.x, enemy.y);
        this.enemies.splice(i, 1);
      }
    }

    for (const platform of this.platforms) {
      this.bullets = this.bullets.filter(b => !(b.x > platform.x && b.x < platform.x + platform.w && b.y > platform.y && b.y < platform.y + platform.h));
      this.enemyBullets = this.enemyBullets.filter(b => !(b.x > platform.x && b.x < platform.x + platform.w && b.y > platform.y && b.y < platform.y + platform.h));
    }

    for (const particle of this.particles) { particle.x += particle.vx * dt; particle.y += particle.vy * dt; particle.vy += 100 * dt; particle.life -= dt; }
    this.particles = this.particles.filter(particle => particle.life > 0);
    for (const floater of this.floaters) { floater.y -= 35 * dt; floater.life -= dt; }
    this.floaters = this.floaters.filter(floater => floater.life > 0);
    this.emit();
  }

  damage(amount) {
    const p = this.player;
    p.health = Math.max(0, p.health - amount);
    p.invulnerable = .85;
    p.vx = -180;
    this.combo = 0;
    this.shake = 12;
    this.explode(p.x, p.y, '#ef6351', 15);
    this.sfx('hurt');
    if (p.health <= 0) this.finish(false);
  }

  finish(won) {
    if (this.status !== 'running') return;
    this.status = won ? 'won' : 'lost';
    this.pointer.down = false;
    if (won) { this.score += Math.max(0, Math.round(3000 - this.elapsed * 20)); this.sfx('win'); }
    this.emit();
    this.hooks.onEnd?.({ won, score: this.score, accuracy: this.shots ? Math.round(this.hits / this.shots * 100) : 0, elapsed: this.elapsed });
  }

  emit() {
    this.hooks.onUpdate?.({ health: this.player.health, energy: this.player.energy, score: this.score, kills: this.kills, combo: this.combo, status: this.status });
  }

  loop(time) {
    const dt = Math.min((time - this.lastTime) / 1000, .034);
    this.lastTime = time;
    if (this.status === 'running') this.update(dt);
    else {
      for (const star of this.stars) { star.x -= star.speed * dt * .12; if (star.x < 0) star.x = W; }
      if (this.status === 'idle') this.player.y = 330 + Math.sin(time / 700) * 12;
    }
    if (this.status === 'running') for (const star of this.stars) { star.x -= star.speed * dt; if (star.x < 0) { star.x = W; star.y = Math.random() * H; } }
    this.draw(time / 1000);
    requestAnimationFrame(this.loop);
  }

  draw(time) {
    const ctx = this.ctx;
    ctx.save();
    if (this.shake > 0) ctx.translate(random(-this.shake * .45, this.shake * .45), random(-this.shake * .45, this.shake * .45));
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#07111d'); bg.addColorStop(.62, '#152731'); bg.addColorStop(1, '#26322f');
    ctx.fillStyle = bg; ctx.fillRect(-20, -20, W + 40, H + 40);

    const planet = ctx.createRadialGradient(1020, 125, 15, 1020, 125, 155);
    planet.addColorStop(0, '#d6b17a'); planet.addColorStop(.55, '#987765'); planet.addColorStop(1, '#3e4850');
    ctx.fillStyle = planet; ctx.beginPath(); ctx.arc(1020, 125, 128, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#b8b99b25'; ctx.lineWidth = 16; ctx.beginPath(); ctx.ellipse(1020, 130, 210, 40, -.25, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#08121b55'; ctx.beginPath(); ctx.arc(1060, 95, 126, 0, Math.PI * 2); ctx.fill();

    for (const star of this.stars) {
      ctx.globalAlpha = star.alpha; ctx.fillStyle = star.size > 1.5 ? '#f4d8a7' : '#c0d5d5';
      ctx.fillRect(star.x, star.y, star.size, star.size);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#101f29';
    ctx.beginPath(); ctx.moveTo(0, 500); ctx.lineTo(150, 380); ctx.lineTo(260, 490); ctx.lineTo(390, 360); ctx.lineTo(540, 495); ctx.lineTo(730, 385); ctx.lineTo(890, 510); ctx.lineTo(1080, 390); ctx.lineTo(1280, 500); ctx.lineTo(1280, 640); ctx.lineTo(0, 640); ctx.fill();
    ctx.fillStyle = '#17282e';
    for (let x = 0; x < W; x += 95) { const height = 35 + ((x * 13) % 85); ctx.fillRect(x, 570 - height, 24, height); ctx.fillRect(x - 8, 570 - height, 40, 8); }
    ctx.fillStyle = '#1a292c'; ctx.fillRect(0, 590, W, 50);
    ctx.strokeStyle = '#5b6e6533'; ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 590); ctx.lineTo(x - 25, 640); ctx.stroke(); }
    ctx.fillStyle = '#d2835133'; ctx.fillRect(0, 589, W, 2);

    for (const platform of this.platforms) {
      ctx.fillStyle = '#293b40'; ctx.fillRect(platform.x, platform.y, platform.w, platform.h);
      ctx.fillStyle = '#708077'; ctx.fillRect(platform.x, platform.y, platform.w, 3);
      ctx.fillStyle = '#df895033'; ctx.fillRect(platform.x + 8, platform.y + 7, platform.w - 16, 3);
      ctx.strokeStyle = '#34484b'; ctx.beginPath(); ctx.moveTo(platform.x + 15, platform.y + platform.h); ctx.lineTo(platform.x + 4, 590); ctx.moveTo(platform.x + platform.w - 15, platform.y + platform.h); ctx.lineTo(platform.x + platform.w - 4, 590); ctx.stroke();
    }

    for (const bullet of this.bullets) {
      ctx.strokeStyle = '#ffd28a'; ctx.lineWidth = 3; ctx.shadowColor = '#ff9a52'; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.moveTo(bullet.x, bullet.y); ctx.lineTo(bullet.x - bullet.vx * .022, bullet.y - bullet.vy * .022); ctx.stroke();
    }
    ctx.shadowBlur = 0;
    for (const bullet of this.enemyBullets) {
      ctx.fillStyle = '#e276bd'; ctx.shadowColor = '#ef5fc4'; ctx.shadowBlur = 13;
      ctx.beginPath(); ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#efb2dc'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(bullet.x, bullet.y, bullet.radius + 4, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.shadowBlur = 0;
    for (const enemy of this.enemies) this.drawDrone(enemy, time);
    this.drawPlayer(time);
    for (const particle of this.particles) {
      ctx.globalAlpha = particle.life / particle.maxLife;
      ctx.fillStyle = particle.color; ctx.fillRect(particle.x, particle.y, particle.size, particle.size);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center'; ctx.font = '700 15px "Space Mono", monospace';
    for (const floater of this.floaters) { ctx.globalAlpha = floater.life / .8; ctx.fillStyle = floater.color; ctx.fillText(floater.text, floater.x, floater.y); }
    ctx.globalAlpha = 1;

    if (this.status === 'running') {
      const p = this.player;
      ctx.strokeStyle = '#dce8dc44'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(this.pointer.x, this.pointer.y, 13, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(this.pointer.x - 20, this.pointer.y); ctx.lineTo(this.pointer.x - 7, this.pointer.y); ctx.moveTo(this.pointer.x + 7, this.pointer.y); ctx.lineTo(this.pointer.x + 20, this.pointer.y); ctx.moveTo(this.pointer.x, this.pointer.y - 20); ctx.lineTo(this.pointer.x, this.pointer.y - 7); ctx.moveTo(this.pointer.x, this.pointer.y + 7); ctx.lineTo(this.pointer.x, this.pointer.y + 20); ctx.stroke();
      if (p.dashCooldown > 0) { ctx.fillStyle = '#91a5a4'; ctx.font = '9px "Space Mono", monospace'; ctx.textAlign = 'left'; ctx.fillText(`DASH ${p.dashCooldown.toFixed(1)}s`, 25, H - 24); }
      else { ctx.fillStyle = '#b9d7c7'; ctx.font = '9px "Space Mono", monospace'; ctx.textAlign = 'left'; ctx.fillText('DASH READY', 25, H - 24); }
    }

    const vignette = ctx.createRadialGradient(W / 2, H / 2, 180, W / 2, H / 2, 760);
    vignette.addColorStop(.5, '#00000000'); vignette.addColorStop(1, '#02070b99');
    ctx.fillStyle = vignette; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffffff05';
    for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1);
    ctx.restore();
  }

  drawPlayer(time) {
    const ctx = this.ctx; const p = this.player;
    if (p.invulnerable > 0 && Math.floor(time * 18) % 2 === 0) ctx.globalAlpha = .35;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(clamp(p.vy / 1600, -.16, .16));
    const jetting = (this.keys.has('Space') && p.energy > 0 && this.status === 'running') || this.status === 'idle';
    if (jetting) {
      const flame = 23 + Math.sin(time * 35) * 7;
      const gradient = ctx.createLinearGradient(0, 25, 0, 60 + flame);
      gradient.addColorStop(0, '#fff0a8'); gradient.addColorStop(.35, '#f3974f'); gradient.addColorStop(1, '#ef5c3700');
      ctx.fillStyle = gradient;
      ctx.beginPath(); ctx.moveTo(-16, 24); ctx.lineTo(-4, 24); ctx.lineTo(-10, 50 + flame); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(7, 25); ctx.lineTo(18, 25); ctx.lineTo(13, 47 + flame); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = '#1b252d'; ctx.lineWidth = 10; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-7, 10); ctx.lineTo(-12, 31); ctx.moveTo(8, 11); ctx.lineTo(12, 31); ctx.stroke();
    ctx.strokeStyle = '#947456'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-18, 31); ctx.lineTo(-6, 31); ctx.moveTo(7, 31); ctx.lineTo(20, 31); ctx.stroke();
    ctx.fillStyle = '#813f3c'; ctx.beginPath(); ctx.moveTo(-17, -23); ctx.lineTo(16, -22); ctx.lineTo(22, 17); ctx.lineTo(2, 12); ctx.lineTo(-17, 19); ctx.lineTo(-23, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b75e49'; ctx.beginPath(); ctx.moveTo(-16, -21); ctx.lineTo(-3, -12); ctx.lineTo(-10, 10); ctx.lineTo(-20, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#202b32'; ctx.fillRect(-6, -16, 18, 27);
    ctx.fillStyle = '#cab27f'; ctx.fillRect(-16, 6, 34, 4);
    const aimAngle = Math.atan2(this.pointer.y - p.y, this.pointer.x - p.x);
    const facing = Math.cos(aimAngle) >= 0 ? 1 : -1;
    ctx.save(); ctx.translate(0, -13); ctx.rotate(aimAngle); ctx.strokeStyle = '#9d5444'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(22, 0); ctx.stroke(); ctx.fillStyle = '#aeb8af'; ctx.fillRect(18, -5, 28, 9); ctx.fillStyle = '#e88c51'; ctx.fillRect(35, -3, 12, 3); ctx.restore();
    ctx.fillStyle = '#ad7560'; ctx.fillRect(-7, -30, 14, 10);
    ctx.fillStyle = '#773e3c'; ctx.beginPath(); ctx.arc(0, -39, 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#283139'; ctx.fillRect(-17, -45, 34, 14);
    ctx.fillStyle = '#ff8854'; ctx.shadowColor = '#ff6a3c'; ctx.shadowBlur = 9;
    ctx.fillRect(facing > 0 ? 0 : -14, -41, 14, 4); ctx.shadowBlur = 0;
    ctx.fillStyle = '#85877b'; ctx.fillRect(-20, -45, 4, 19); ctx.fillRect(16, -45, 4, 19);
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  drawDrone(enemy, time) {
    const ctx = this.ctx;
    ctx.save(); ctx.translate(enemy.x, enemy.y); ctx.rotate(Math.sin(enemy.phase) * .08);
    if (enemy.hitFlash > 0) { ctx.shadowColor = '#fff'; ctx.shadowBlur = 25; }
    ctx.fillStyle = enemy.elite ? '#6f466f' : '#394b55';
    ctx.strokeStyle = enemy.elite ? '#c382bb' : '#789294'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-35, -6); ctx.lineTo(-17, -22); ctx.lineTo(20, -20); ctx.lineTo(37, 0); ctx.lineTo(17, 21); ctx.lineTo(-20, 19); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1b2931'; ctx.beginPath(); ctx.moveTo(-45, -14); ctx.lineTo(-18, -10); ctx.lineTo(-23, 4); ctx.lineTo(-47, 10); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(45, -14); ctx.lineTo(18, -10); ctx.lineTo(23, 4); ctx.lineTo(47, 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = enemy.elite ? '#ef83d0' : '#ed7954'; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(-4, 0, enemy.elite ? 9 : 7, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
    ctx.strokeStyle = '#9eb1ac55'; ctx.beginPath(); ctx.moveTo(-12, 20); ctx.lineTo(-19, 31); ctx.moveTo(12, 20); ctx.lineTo(19, 31); ctx.stroke();
    if (enemy.hp < enemy.maxHp) {
      ctx.fillStyle = '#0b151b'; ctx.fillRect(-23, -36, 46, 4); ctx.fillStyle = '#e8a369'; ctx.fillRect(-23, -36, 46 * enemy.hp / enemy.maxHp, 4);
    }
    ctx.restore();
  }
}
