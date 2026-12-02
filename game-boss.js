import { GEM_COLORS, bossGauntlet } from './game-fx.js';

const W = 1280;
const H = 640;
const random = (min, max) => min + Math.random() * (max - min);

function rayDistance(point, origin, angle) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const vx = point.x - origin.x;
  const vy = point.y - origin.y;
  const projection = vx * dx + vy * dy;
  if (projection < 0) return Infinity;
  return Math.abs(vx * dy - vy * dx);
}

export function initBossState(game) {
  game.boss = null;
  game.bossActive = false;
  game.bossDefeated = false;
  game.bossBeam = null;
  game.bossPhase = 0;
  game.bossIntro = 0;
}

export function startBoss(game) {
  if (game.bossActive || game.bossDefeated || game.boss) return;
  game.enemies.length = 0;
  game.enemyBullets.length = 0;
  game.bossActive = true;
  game.bossDefeated = false;
  game.bossPhase = 1;
  game.bossIntro = 3.1;
  game.player.health = Math.min(100, game.player.health + 25);
  game.player.energy = 100;
  game.boss = {
    x: W + 190, y: H / 2, targetX: 1052,
    hp: 900, maxHp: 900, phase: 1,
    entering: true, intro: 3.1, dead: false, deathTimer: 0,
    hitFlash: 0, gemPulse: 0, attackTimer: 2.1, attackIndex: 0
  };
  game.shake = 18;
  game.sfx('boss');
  game.addFloater(W / 2, 190, 'FINAL BOSS // 无限泰坦', '#ffd87c');
  for (let i = 0; i < 42; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = random(40, 190);
    game.particle(W - 120, H / 2, GEM_COLORS[i % GEM_COLORS.length], random(2, 6), Math.cos(angle) * speed, Math.sin(angle) * speed, random(.4, 1.1));
  }
  game.hooks.onBossStart?.({ name: '无限泰坦', phase: 1 });
  game.emit();
}

function changePhase(game, phase) {
  const boss = game.boss;
  boss.phase = phase;
  game.bossPhase = phase;
  game.shake = 14;
  game.sfx('phase');
  game.addFloater(boss.x, boss.y - 150, `PHASE 0${phase} // 宝石共鸣`, GEM_COLORS[(phase + 1) % GEM_COLORS.length]);
  for (let i = 0; i < 36; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = random(70, 260);
    game.particle(boss.x, boss.y, GEM_COLORS[i % GEM_COLORS.length], random(2, 5), Math.cos(angle) * speed, Math.sin(angle) * speed, random(.35, .9));
  }
  game.particle(boss.x, boss.y, GEM_COLORS[phase % GEM_COLORS.length], 20, 0, 0, .65, 'ring');
  game.hooks.onBossPhase?.(phase);
}

function gemFan(game) {
  const boss = game.boss;
  const origin = bossGauntlet(boss);
  const base = Math.atan2(game.player.y - origin.y, game.player.x - origin.x);
  const count = 5 + boss.phase * 2;
  for (let i = 0; i < count; i++) {
    const angle = base + (i - (count - 1) / 2) * (.105 + boss.phase * .01);
    const speed = 250 + boss.phase * 38;
    game.enemyBullets.push({
      x: origin.x, y: origin.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      life: 5.5, radius: 7, damage: 10 + boss.phase * 2, kind: 'gem', color: GEM_COLORS[i % GEM_COLORS.length], spin: random(0, 6)
    });
  }
  game.sfx('charge');
  game.particle(origin.x, origin.y, '#ffd77b', 12, 0, 0, .35, 'ring');
}

function meteorRain(game) {
  const boss = game.boss;
  const count = 4 + boss.phase;
  for (let i = 0; i < count; i++) {
    const x = random(180, 1170);
    game.enemyBullets.push({
      x, y: 58, vx: random(-90, -25), vy: random(180, 245) + boss.phase * 24,
      life: 6, radius: 11, damage: 14 + boss.phase, kind: 'meteor', color: i % 2 ? '#c274ff' : '#ff9b58', spin: random(0, 6)
    });
  }
  game.shake = 6;
  game.sfx('charge');
}

function chargeBeam(game) {
  const boss = game.boss;
  const origin = bossGauntlet(boss);
  game.bossBeam = {
    x: origin.x, y: origin.y, state: 'warmup', timer: .9 - boss.phase * .08,
    duration: 1.05 + boss.phase * .12, width: 20 + boss.phase * 4,
    angle: Math.atan2(game.player.y - origin.y, game.player.x - origin.x), hitTimer: 0
  };
  game.sfx('charge');
  game.addFloater(origin.x - 90, origin.y - 30, 'SIX-GEM CHARGE', '#ff9bb7');
}

function novaBurst(game) {
  const boss = game.boss;
  const count = 10 + boss.phase * 4;
  for (let i = 0; i < count; i++) {
    const angle = i / count * Math.PI * 2 + boss.gemPulse * .2;
    const speed = 205 + boss.phase * 30;
    game.enemyBullets.push({
      x: boss.x, y: boss.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      life: 5, radius: 6, damage: 9 + boss.phase, kind: 'gem', color: GEM_COLORS[i % GEM_COLORS.length], spin: angle
    });
  }
  game.particle(boss.x, boss.y, GEM_COLORS[boss.phase % GEM_COLORS.length], 24, 0, 0, .7, 'ring');
  game.shake = 10;
  game.sfx('phase');
}

function bossAttack(game) {
  const boss = game.boss;
  const patterns = boss.phase === 1 ? ['fan', 'meteor', 'beam'] : boss.phase === 2 ? ['fan', 'beam', 'nova', 'meteor'] : ['nova', 'beam', 'fan', 'meteor'];
  const pattern = patterns[boss.attackIndex % patterns.length];
  boss.attackIndex++;
  if (pattern === 'fan') gemFan(game);
  else if (pattern === 'meteor') meteorRain(game);
  else if (pattern === 'beam') chargeBeam(game);
  else novaBurst(game);
  boss.attackTimer = Math.max(.82, 2.15 - boss.phase * .36) + random(0, .4);
}

function updateBeam(game, dt) {
  const beam = game.bossBeam;
  if (!beam || !game.boss) return;
  const origin = bossGauntlet(game.boss);
  beam.x = origin.x;
  beam.y = origin.y;
  if (beam.state === 'warmup') {
    beam.angle = Math.atan2(game.player.y - origin.y, game.player.x - origin.x);
    beam.timer -= dt;
    if (beam.timer <= 0) {
      beam.state = 'active';
      beam.timer = beam.duration;
      game.shake = 12;
      game.sfx('beam');
    }
    return;
  }
  beam.timer -= dt;
  beam.hitTimer -= dt;
  const hitDistance = rayDistance(game.player, beam, beam.angle);
  if (hitDistance < beam.width * .5 + 22 && beam.hitTimer <= 0) {
    game.damage(13 + game.boss.phase * 2);
    beam.hitTimer = .9;
    for (let i = 0; i < 8; i++) game.particle(game.player.x, game.player.y, GEM_COLORS[i % GEM_COLORS.length], random(2, 5), random(-100, 100), random(-100, 100), .4);
  }
  if (beam.timer <= 0) game.bossBeam = null;
}

export function updateBoss(game, dt) {
  const boss = game.boss;
  if (!boss) return;
  boss.gemPulse += dt;
  boss.hitFlash = Math.max(0, boss.hitFlash - dt);
  if (boss.dead) {
    boss.deathTimer -= dt;
    if (Math.random() > .55) {
      game.particle(boss.x + random(-70, 70), boss.y + random(-130, 120), GEM_COLORS[Math.floor(Math.random() * 6)], random(2, 6), random(-90, 90), random(-130, 60), random(.3, .8));
    }
    if (boss.deathTimer <= 0 && game.status === 'running') game.finish(true);
    return;
  }
  boss.intro = Math.max(0, boss.intro - dt);
  game.bossIntro = boss.intro;
  const ratio = boss.hp / boss.maxHp;
  const nextPhase = ratio > .66 ? 1 : ratio > .33 ? 2 : 3;
  if (nextPhase > boss.phase) changePhase(game, nextPhase);
  if (boss.entering) {
    boss.x += (boss.targetX - boss.x) * Math.min(1, dt * 1.5);
    boss.y = H / 2 + Math.sin(game.elapsed * 1.6) * 14;
    if (boss.intro <= 0) { boss.entering = false; boss.x = boss.targetX; }
  } else {
    boss.x = boss.targetX + Math.sin(game.elapsed * .55) * 16;
    boss.y = H / 2 + Math.sin(game.elapsed * (.75 + boss.phase * .18)) * (28 + boss.phase * 5);
  }
  updateBeam(game, dt);
  if (!boss.entering && !game.bossBeam) {
    boss.attackTimer -= dt;
    if (boss.attackTimer <= 0) bossAttack(game);
  }
}

export function hitBoss(game, bullet) {
  const boss = game.boss;
  if (!boss || boss.dead) return false;
  if (bullet.x < boss.x - 78 || bullet.x > boss.x + 78 || bullet.y < boss.y - 176 || bullet.y > boss.y + 145) return false;
  if (boss.intro > 0) {
    game.particle(bullet.x, bullet.y, '#8ee9ff', 8, 0, 0, .28, 'ring');
    game.sfx('shield');
    return true;
  }
  const damage = bullet.damage || 12;
  boss.hp = Math.max(0, boss.hp - damage);
  boss.hitFlash = .13;
  game.hits++;
  game.score += Math.max(1, game.combo) * 18;
  game.explode(bullet.x, bullet.y, '#f5c873', 8);
  game.particle(bullet.x, bullet.y, '#ffffff', 9, 0, 0, .3, 'ring');
  game.sfx('bossHit');
  if (boss.hp <= 0) defeatBoss(game);
  return true;
}

function defeatBoss(game) {
  const boss = game.boss;
  boss.dead = true;
  boss.deathTimer = 2.25;
  game.bossActive = false;
  game.bossDefeated = true;
  game.bossBeam = null;
  game.enemyBullets.length = 0;
  game.score += 5000;
  game.shake = 24;
  game.sfx('victory');
  game.addFloater(boss.x, boss.y - 145, 'INFINITY CORE COLLAPSE', '#fff0ac');
  for (let i = 0; i < 6; i++) {
    setTimeout(() => {
      if (!game.active || !game.boss) return;
      game.explode(boss.x + random(-70, 70), boss.y + random(-120, 110), GEM_COLORS[i % GEM_COLORS.length], 28);
    }, i * 160);
  }
  game.hooks.onBossDefeated?.();
  game.emit();
}

export function bossPayload(game) {
  if (!game.boss) return null;
  const boss = game.boss;
  return {
    hp: boss.hp, maxHp: boss.maxHp, phase: boss.phase,
    intro: boss.intro, dead: boss.dead, entering: boss.entering,
    active: game.bossActive, defeated: game.bossDefeated
  };
}
