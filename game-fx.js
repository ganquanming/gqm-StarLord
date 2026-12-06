const W = 1280;
const H = 640;
const TWO_PI = Math.PI * 2;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export const GEM_COLORS = ['#65e8ff', '#f7d15f', '#c274ff', '#72ef9f', '#ff875a', '#ff5f93'];

export function createVisuals() {
  const stars = Array.from({ length: 260 }, (_, index) => {
    const layer = index % 3;
    return {
      x: Math.random() * W, y: Math.random() * H,
      size: layer === 2 ? 1.4 + Math.random() * 1.8 : .5 + Math.random() * 1.2,
      speed: (layer + 1) * (5 + Math.random() * 13),
      alpha: .22 + Math.random() * .7,
      phase: Math.random() * TWO_PI,
      color: index % 11 === 0 ? '#ffd5a0' : index % 7 === 0 ? '#a8ddff' : '#e8f6ff',
      layer
    };
  });
  const nebulae = [
    { x: 340, y: 160, r: 360, color: '72, 117, 156', alpha: .16 },
    { x: 890, y: 280, r: 410, color: '128, 69, 148', alpha: .12 },
    { x: 1140, y: 470, r: 300, color: '204, 113, 76', alpha: .09 }
  ];
  const debris = Array.from({ length: 22 }, () => ({
    x: Math.random() * W, y: 70 + Math.random() * 460,
    size: 4 + Math.random() * 16, speed: 12 + Math.random() * 30,
    rotation: Math.random() * TWO_PI, spin: (Math.random() - .5) * .4,
    alpha: .12 + Math.random() * .16
  }));
  return { stars, nebulae, debris, time: 0 };
}

export function configureHiDPI(canvas, ctx) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  return dpr;
}

export function advanceVisuals(visuals, dt, multiplier = 1) {
  visuals.time += dt;
  for (const star of visuals.stars) {
    star.x -= star.speed * dt * multiplier;
    if (star.x < -4) { star.x = W + Math.random() * 80; star.y = Math.random() * H; }
  }
  for (const rock of visuals.debris) {
    rock.x -= rock.speed * dt * multiplier;
    rock.rotation += rock.spin * dt;
    if (rock.x < -30) { rock.x = W + Math.random() * 120; rock.y = 70 + Math.random() * 460; }
  }
}

function polygon(ctx, points) {
  ctx.beginPath();
  points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
}

export function drawBackdrop(ctx, visuals, time, platforms, bossPhase = 0) {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, bossPhase >= 3 ? '#100a1d' : '#050d18');
  bg.addColorStop(.42, bossPhase >= 2 ? '#1c1930' : '#0b1d2a');
  bg.addColorStop(.78, bossPhase ? '#2a1c2c' : '#172d31');
  bg.addColorStop(1, '#101a1d');
  ctx.fillStyle = bg;
  ctx.fillRect(-30, -30, W + 60, H + 60);

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (const cloud of visuals.nebulae) {
    const drift = Math.sin(time * .12 + cloud.x) * 18;
    const glow = ctx.createRadialGradient(cloud.x + drift, cloud.y, 0, cloud.x + drift, cloud.y, cloud.r);
    glow.addColorStop(0, `rgba(${cloud.color},${cloud.alpha + (bossPhase ? .05 : 0)})`);
    glow.addColorStop(.55, `rgba(${cloud.color},${cloud.alpha * .35})`);
    glow.addColorStop(1, `rgba(${cloud.color},0)`);
    ctx.fillStyle = glow;
    ctx.fillRect(cloud.x + drift - cloud.r, cloud.y - cloud.r, cloud.r * 2, cloud.r * 2);
  }
  ctx.restore();

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const star of visuals.stars) {
    const twinkle = .72 + Math.sin(time * (1.4 + star.layer * .5) + star.phase) * .28;
    ctx.globalAlpha = star.alpha * twinkle;
    ctx.fillStyle = star.color;
    ctx.fillRect(star.x, star.y, star.size, star.size);
    if (star.size > 2 && star.layer === 2) {
      ctx.globalAlpha *= .35;
      ctx.fillRect(star.x - 4, star.y + star.size / 2 - .35, 9, .7);
      ctx.fillRect(star.x + star.size / 2 - .35, star.y - 4, .7, 9);
    }
  }
  ctx.restore();

  const moonGlow = ctx.createRadialGradient(225, 135, 4, 225, 135, 120);
  moonGlow.addColorStop(0, '#bcd8dc22'); moonGlow.addColorStop(1, '#bcd8dc00');
  ctx.fillStyle = moonGlow; ctx.beginPath(); ctx.arc(225, 135, 120, 0, TWO_PI); ctx.fill();
  ctx.fillStyle = '#78949b'; ctx.beginPath(); ctx.arc(225, 135, 34, 0, TWO_PI); ctx.fill();
  ctx.fillStyle = '#253845'; ctx.beginPath(); ctx.arc(239, 127, 34, 0, TWO_PI); ctx.fill();

  const planetGlow = ctx.createRadialGradient(1030, 120, 20, 1030, 120, 210);
  planetGlow.addColorStop(0, bossPhase ? '#b86aff33' : '#f4b87533');
  planetGlow.addColorStop(1, '#00000000');
  ctx.fillStyle = planetGlow; ctx.beginPath(); ctx.arc(1030, 120, 210, 0, TWO_PI); ctx.fill();
  const planet = ctx.createRadialGradient(990, 82, 8, 1030, 120, 126);
  planet.addColorStop(0, bossPhase >= 3 ? '#c69cdd' : '#f5cf91');
  planet.addColorStop(.45, bossPhase >= 2 ? '#7f598e' : '#ad8062');
  planet.addColorStop(1, '#26313d');
  ctx.fillStyle = planet; ctx.beginPath(); ctx.arc(1030, 120, 118, 0, TWO_PI); ctx.fill();
  ctx.save(); ctx.translate(1030, 120); ctx.rotate(-.24);
  ctx.strokeStyle = bossPhase ? '#c58aff44' : '#e8c89644'; ctx.lineWidth = 14;
  ctx.beginPath(); ctx.ellipse(0, 0, 190, 38, 0, 0, TWO_PI); ctx.stroke();
  ctx.strokeStyle = '#f1ddb744'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, 0, 166, 29, 0, 0, TWO_PI); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#07111a77'; ctx.beginPath(); ctx.arc(1068, 96, 116, 0, TWO_PI); ctx.fill();

  for (const rock of visuals.debris) {
    ctx.save(); ctx.translate(rock.x, rock.y); ctx.rotate(rock.rotation);
    ctx.globalAlpha = rock.alpha; ctx.fillStyle = '#82908d';
    polygon(ctx, [[-rock.size, -rock.size * .35], [0, -rock.size], [rock.size, -rock.size * .15], [rock.size * .55, rock.size * .7], [-rock.size * .7, rock.size * .5]]);
    ctx.fill(); ctx.restore();
  }

  const far = ctx.createLinearGradient(0, 390, 0, 600);
  far.addColorStop(0, '#14252d'); far.addColorStop(1, '#0c171b');
  ctx.fillStyle = far;
  ctx.beginPath(); ctx.moveTo(0, 490); ctx.lineTo(110, 418); ctx.lineTo(205, 468); ctx.lineTo(330, 350); ctx.lineTo(450, 470); ctx.lineTo(590, 372); ctx.lineTo(730, 480); ctx.lineTo(875, 350); ctx.lineTo(1010, 470); ctx.lineTo(1140, 380); ctx.lineTo(W, 472); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
  ctx.fillStyle = '#1c3033';
  for (let x = 0; x < W; x += 92) {
    const height = 42 + ((x * 17) % 92);
    ctx.fillRect(x, 576 - height, 23, height); ctx.fillRect(x - 10, 576 - height, 43, 7);
    ctx.fillStyle = '#47605e44'; ctx.fillRect(x + 3, 576 - height + 10, 3, height - 15); ctx.fillStyle = '#1c3033';
  }
  const floor = ctx.createLinearGradient(0, 585, 0, H);
  floor.addColorStop(0, '#223334'); floor.addColorStop(1, '#0a1316');
  ctx.fillStyle = floor; ctx.fillRect(0, 586, W, 54);
  ctx.strokeStyle = '#80a39822'; ctx.lineWidth = 1;
  for (let x = -H; x < W + H; x += 42) { ctx.beginPath(); ctx.moveTo(x, H); ctx.lineTo(x + 105, 586); ctx.stroke(); }
  ctx.strokeStyle = '#e08b5633'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 586); ctx.lineTo(W, 586); ctx.stroke();

  for (const platform of platforms) {
    const metal = ctx.createLinearGradient(0, platform.y, 0, platform.y + platform.h);
    metal.addColorStop(0, '#526a67'); metal.addColorStop(1, '#1a292e');
    ctx.fillStyle = metal; ctx.fillRect(platform.x, platform.y, platform.w, platform.h);
    ctx.fillStyle = '#d6d5b455'; ctx.fillRect(platform.x, platform.y, platform.w, 2);
    ctx.fillStyle = '#f28b5033'; ctx.fillRect(platform.x + 8, platform.y + 7, platform.w - 16, 2);
    ctx.strokeStyle = '#405457'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(platform.x + 16, platform.y + platform.h); ctx.lineTo(platform.x + 5, 586); ctx.moveTo(platform.x + platform.w - 16, platform.y + platform.h); ctx.lineTo(platform.x + platform.w - 5, 586); ctx.stroke();
  }
}

export function drawBullet(ctx, bullet, time) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const crit = bullet.kind === 'crit';
  const tailX = bullet.x - bullet.vx * (crit ? .055 : .038);
  const tailY = bullet.y - bullet.vy * (crit ? .055 : .038);
  const gradient = ctx.createLinearGradient(tailX, tailY, bullet.x, bullet.y);
  if (crit) {
    gradient.addColorStop(0, '#ffd76b00'); gradient.addColorStop(.35, '#ffd76baa'); gradient.addColorStop(1, '#fffbe0');
  } else {
    gradient.addColorStop(0, '#ff7a4200'); gradient.addColorStop(.45, '#ffb25eaa'); gradient.addColorStop(1, '#fff6cf');
  }
  ctx.strokeStyle = gradient; ctx.lineWidth = crit ? 7 : 5; ctx.lineCap = 'round';
  ctx.shadowColor = crit ? '#ffd76b' : '#ff9650'; ctx.shadowBlur = crit ? 24 : 18;
  ctx.beginPath(); ctx.moveTo(tailX, tailY); ctx.lineTo(bullet.x, bullet.y); ctx.stroke();
  ctx.shadowBlur = 0;
  if (crit) {
    ctx.translate(bullet.x, bullet.y);
    ctx.rotate(Math.atan2(bullet.vy, bullet.vx) + Math.PI / 2);
    ctx.fillStyle = '#ffe9a3'; ctx.strokeStyle = '#fff8d8'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(-11, -5, 22, 10, 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2b2416';
    ctx.beginPath(); ctx.arc(-5, 0, 3, 0, TWO_PI); ctx.fill();
    ctx.beginPath(); ctx.arc(5, 0, 3, 0, TWO_PI); ctx.fill();
    ctx.fillStyle = '#fffbe0'; ctx.fillRect(-7, -7, 14, 2);
  } else {
    ctx.fillStyle = '#fff4cf'; ctx.beginPath(); ctx.arc(bullet.x, bullet.y, 3.2 + Math.sin(time * 40) * .5, 0, TWO_PI); ctx.fill();
  }
  ctx.restore();
}

export function drawEnemyBullet(ctx, bullet, time) {
  const color = bullet.color || '#e276bd';
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(bullet.x, bullet.y);
  if (bullet.kind === 'meteor') ctx.rotate(time * 3 + (bullet.spin || 0));
  const radius = bullet.radius || 5;
  const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, radius * 2.6);
  glow.addColorStop(0, '#ffffff'); glow.addColorStop(.3, color); glow.addColorStop(1, `${color}00`);
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, radius * 2.6, 0, TWO_PI); ctx.fill();
  ctx.shadowColor = color; ctx.shadowBlur = 18;
  ctx.fillStyle = color;
  if (bullet.kind === 'meteor') {
    polygon(ctx, [[0, -radius * 1.35], [radius, -radius * .3], [radius * .7, radius], [-radius * .7, radius * 1.2], [-radius, -radius * .2]]);
    ctx.fill();
  } else {
    ctx.beginPath(); ctx.arc(0, 0, radius, 0, TWO_PI); ctx.fill();
    ctx.strokeStyle = '#ffffff99'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, 0, radius + 4 + Math.sin(time * 8 + bullet.x) * 1.5, 0, TWO_PI); ctx.stroke();
  }
  ctx.restore();
}

export function drawPlayer(ctx, p, time, state) {
  const { pointer, status, invulnerable, jetting } = state;
  if (invulnerable > 0 && Math.floor(time * 18) % 2 === 0) ctx.globalAlpha = .38;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(clamp(p.vy / 1700, -.15, .15));

  const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 64);
  aura.addColorStop(0, '#f2915744'); aura.addColorStop(1, '#f2915700');
  ctx.fillStyle = aura; ctx.beginPath(); ctx.arc(0, 0, 64, 0, TWO_PI); ctx.fill();

  if (jetting) {
    const flame = 25 + Math.sin(time * 34) * 8;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const offset of [-11, 11]) {
      const gradient = ctx.createLinearGradient(offset, 20, offset, 58 + flame);
      gradient.addColorStop(0, '#fffbd2'); gradient.addColorStop(.28, '#ffc05e'); gradient.addColorStop(.65, '#ef6d3e88'); gradient.addColorStop(1, '#ef5c3700');
      ctx.fillStyle = gradient;
      ctx.beginPath(); ctx.moveTo(offset - 6, 22); ctx.lineTo(offset + 6, 22); ctx.lineTo(offset + 2, 53 + flame); ctx.lineTo(offset - 2, 48 + flame * .7); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  ctx.lineCap = 'round';
  ctx.strokeStyle = '#101c23'; ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(-7, 8); ctx.lineTo(-13, 32); ctx.moveTo(8, 9); ctx.lineTo(13, 32); ctx.stroke();
  ctx.strokeStyle = '#b48a5e'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-20, 32); ctx.lineTo(-6, 32); ctx.moveTo(7, 32); ctx.lineTo(21, 32); ctx.stroke();
  ctx.fillStyle = '#d5a35e'; ctx.fillRect(-20, 29, 13, 5); ctx.fillRect(8, 29, 13, 5);

  const coat = ctx.createLinearGradient(-22, -28, 24, 22);
  coat.addColorStop(0, '#b45e4c'); coat.addColorStop(.55, '#7f3d3c'); coat.addColorStop(1, '#3b2b31');
  ctx.fillStyle = coat;
  polygon(ctx, [[-18, -25], [17, -24], [24, 16], [2, 12], [-18, 21], [-24, 0]]); ctx.fill();
  ctx.fillStyle = '#cf7659';
  polygon(ctx, [[-17, -23], [-3, -12], [-10, 9], [-21, -1]]); ctx.fill();
  ctx.fillStyle = '#1d2a31'; ctx.fillRect(-7, -17, 19, 29);
  ctx.strokeStyle = '#d6ae75'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-18, 5); ctx.lineTo(20, 5); ctx.stroke();
  ctx.fillStyle = '#c6a97a'; ctx.fillRect(-4, 3, 8, 8);

  const aimAngle = Math.atan2(pointer.y - p.y, pointer.x - p.x);
  const facing = Math.cos(aimAngle) >= 0 ? 1 : -1;
  ctx.save(); ctx.translate(0, -14); ctx.rotate(aimAngle);
  ctx.strokeStyle = '#9a5144'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(22, 0); ctx.stroke();
  const gun = ctx.createLinearGradient(17, -5, 49, 5);
  gun.addColorStop(0, '#e2e1cf'); gun.addColorStop(1, '#647076');
  ctx.fillStyle = gun; ctx.fillRect(17, -5, 31, 10);
  ctx.fillStyle = '#e98850'; ctx.fillRect(42, -3, 10, 3);
  ctx.fillStyle = '#2c383c'; ctx.fillRect(24, 3, 12, 10);
  ctx.restore();

  ctx.fillStyle = '#b77c62'; ctx.fillRect(-7, -31, 14, 10);
  const helmet = ctx.createRadialGradient(-5, -47, 2, 0, -40, 22);
  helmet.addColorStop(0, '#a65e52'); helmet.addColorStop(1, '#522d35');
  ctx.fillStyle = helmet; ctx.beginPath(); ctx.arc(0, -40, 18, 0, TWO_PI); ctx.fill();
  ctx.fillStyle = '#252f36'; ctx.beginPath(); ctx.roundRect(-18, -47, 36, 15, 4); ctx.fill();
  ctx.fillStyle = '#ff8a55'; ctx.shadowColor = '#ff6538'; ctx.shadowBlur = 12;
  ctx.fillRect(facing > 0 ? 0 : -15, -42, 15, 4); ctx.shadowBlur = 0;
  ctx.strokeStyle = '#d2a477'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-7, -27); ctx.lineTo(-3, -23); ctx.lineTo(6, -23); ctx.lineTo(10, -28); ctx.stroke();
  ctx.fillStyle = '#8e9185'; ctx.fillRect(-21, -46, 4, 20); ctx.fillRect(17, -46, 4, 20);
  ctx.restore();
  ctx.globalAlpha = 1;
}

export function drawDrone(ctx, enemy, time) {
  ctx.save(); ctx.translate(enemy.x, enemy.y); ctx.rotate(Math.sin(enemy.phase) * .1);
  if (enemy.hitFlash > 0) { ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 28; }
  const shell = ctx.createLinearGradient(-35, -22, 35, 22);
  shell.addColorStop(0, enemy.elite ? '#8d5a91' : '#566b73'); shell.addColorStop(1, '#1d2a32');
  ctx.fillStyle = shell; ctx.strokeStyle = enemy.elite ? '#d493cf' : '#91aaa7'; ctx.lineWidth = 2;
  polygon(ctx, [[-37, -7], [-18, -23], [19, -21], [38, 0], [18, 22], [-20, 20]]); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#18252c';
  polygon(ctx, [[-48, -15], [-19, -10], [-24, 5], [-50, 11]]); ctx.fill();
  polygon(ctx, [[48, -15], [19, -10], [24, 5], [50, 11]]); ctx.fill();
  ctx.fillStyle = enemy.elite ? '#d67ad0' : '#77b0ad'; ctx.fillRect(-42, -11, 16, 3); ctx.fillRect(26, -11, 16, 3);
  const coreColor = enemy.elite ? '#ef83d0' : '#f28b54';
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const core = ctx.createRadialGradient(-4, 0, 1, -4, 0, 19);
  core.addColorStop(0, '#ffffff'); core.addColorStop(.3, coreColor); core.addColorStop(1, `${coreColor}00`);
  ctx.fillStyle = core; ctx.beginPath(); ctx.arc(-4, 0, 19, 0, TWO_PI); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#c8d7cf55'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(-4, 0, 13 + Math.sin(time * 5 + enemy.phase) * 2, 0, TWO_PI); ctx.stroke();
  if (enemy.hp < enemy.maxHp) {
    ctx.fillStyle = '#07121a'; ctx.fillRect(-24, -37, 48, 4);
    ctx.fillStyle = '#edb16b'; ctx.fillRect(-24, -37, 48 * enemy.hp / enemy.maxHp, 4);
  }
  ctx.restore();
}

export function drawMilanoShip(ctx, x, y, scale = 1, time = 0) {
  ctx.save();
  ctx.translate(x, y + Math.sin(time * .8) * 10);
  ctx.rotate(-.06 + Math.sin(time * .5) * .03);
  ctx.scale(scale, scale);
  ctx.globalAlpha = .34;
  const wing = ctx.createLinearGradient(-60, -30, 60, 30);
  wing.addColorStop(0, '#7fb4bb'); wing.addColorStop(.5, '#d97550'); wing.addColorStop(1, '#37505c');
  ctx.fillStyle = wing; ctx.strokeStyle = '#cfe6e2'; ctx.lineWidth = 1.5;
  polygon(ctx, [[0,-34],[14,-8],[58,10],[54,22],[12,14],[8,30],[-8,30],[-12,14],[-54,22],[-58,10],[-14,-8]]); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#b7d8d6'; polygon(ctx, [[-9,-18],[0,-30],[9,-18],[6,-4],[-6,-4]]); ctx.fill();
  ctx.fillStyle = '#ffb56b'; ctx.shadowColor = '#ff9a50'; ctx.shadowBlur = 14;
  ctx.beginPath(); ctx.ellipse(-6, 34, 4, 12, 0, 0, TWO_PI); ctx.fill();
  ctx.beginPath(); ctx.ellipse(6, 34, 4, 12, 0, 0, TWO_PI); ctx.fill();
  ctx.restore();
}

export function drawCorvus(ctx, enemy, time) {
  ctx.save(); ctx.translate(enemy.x, enemy.y);
  ctx.rotate(Math.sin(enemy.phase) * .06);
  if (enemy.hitFlash > 0) { ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 24; }
  const armor = ctx.createLinearGradient(-30, -40, 30, 40);
  armor.addColorStop(0, '#4b3a63'); armor.addColorStop(.55, '#201a30'); armor.addColorStop(1, '#0d0b18');
  ctx.fillStyle = armor; ctx.strokeStyle = '#b998e6'; ctx.lineWidth = 2;
  polygon(ctx, [[0,-46],[22,-30],[28,4],[16,40],[0,48],[-16,40],[-28,4],[-22,-30]]); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#0d0b18'; polygon(ctx, [[-14,-38],[14,-38],[18,-18],[0,-8],[-18,-18]]); ctx.fill();
  ctx.fillStyle = '#d9b6ff'; ctx.fillRect(-10,-28,7,3); ctx.fillRect(4,-28,7,3);
  ctx.save(); ctx.rotate(-.35 + Math.sin(time * 1.6) * .05);
  ctx.strokeStyle = '#d6c8ea'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(30,-52); ctx.lineTo(52,46); ctx.stroke();
  ctx.fillStyle = '#e8d9ff'; polygon(ctx, [[30,-52],[38,-70],[44,-50]]); ctx.fill();
  ctx.restore();
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const core = ctx.createRadialGradient(0,8,1,0,8,16);
  core.addColorStop(0,'#ffffff'); core.addColorStop(.35,'#a56bff'); core.addColorStop(1,'#a56bff00');
  ctx.fillStyle = core; ctx.beginPath(); ctx.arc(0,8,16,0,TWO_PI); ctx.fill();
  ctx.restore();
  if (enemy.hp < enemy.maxHp) {
    ctx.fillStyle = '#07121a'; ctx.fillRect(-24,-58,48,4);
    ctx.fillStyle = '#c9a0ff'; ctx.fillRect(-24,-58,48*enemy.hp/enemy.maxHp,4);
  }
  ctx.restore();
}

export function drawBossBeam(ctx, beam, time) {
  if (!beam) return;
  const endX = beam.x + Math.cos(beam.angle) * 1500;
  const endY = beam.y + Math.sin(beam.angle) * 1500;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (beam.state === 'warmup') {
    ctx.setLineDash([12, 10]);
    ctx.lineDashOffset = -time * 60;
    ctx.strokeStyle = '#ff6d9ecc'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(beam.x, beam.y); ctx.lineTo(endX, endY); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ff8ab0'; ctx.font = '700 10px "Space Mono", monospace'; ctx.textAlign = 'left';
    ctx.fillText('GEM CHARGE', beam.x - 115, beam.y - 16);
  } else {
    const gradient = ctx.createLinearGradient(beam.x, beam.y, endX, endY);
    gradient.addColorStop(0, '#ffffff'); gradient.addColorStop(.08, '#ffda7a'); gradient.addColorStop(.35, '#d578ff'); gradient.addColorStop(.7, '#65e8ff'); gradient.addColorStop(1, '#65e8ff00');
    ctx.shadowColor = '#b776ff'; ctx.shadowBlur = 30;
    ctx.strokeStyle = gradient; ctx.lineCap = 'round';
    ctx.lineWidth = beam.width * 2.2; ctx.globalAlpha = .18; ctx.beginPath(); ctx.moveTo(beam.x, beam.y); ctx.lineTo(endX, endY); ctx.stroke();
    ctx.lineWidth = beam.width; ctx.globalAlpha = .75; ctx.beginPath(); ctx.moveTo(beam.x, beam.y); ctx.lineTo(endX, endY); ctx.stroke();
    ctx.lineWidth = beam.width * .35; ctx.globalAlpha = 1; ctx.strokeStyle = '#fff9e4'; ctx.beginPath(); ctx.moveTo(beam.x, beam.y); ctx.lineTo(endX, endY); ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const t = ((time * 180 + i * 190) % 1500) / 1500;
      ctx.fillStyle = GEM_COLORS[i % GEM_COLORS.length];
      ctx.beginPath(); ctx.arc(beam.x + (endX - beam.x) * t, beam.y + (endY - beam.y) * t, 3, 0, TWO_PI); ctx.fill();
    }
  }
  ctx.restore();
}

export function drawBoss(ctx, boss, time) {
  if (!boss) return;
  const pulse = .75 + Math.sin(time * 4) * .25;
  const phaseColor = boss.phase === 3 ? '#ff5c7a' : boss.phase === 2 ? '#c274ff' : '#f3c76d';
  ctx.save();
  ctx.translate(boss.x, boss.y);
  if (boss.dead) ctx.globalAlpha = clamp(boss.deathTimer / 1.8, 0, 1);
  const aura = ctx.createRadialGradient(0, 0, 20, 0, 0, 180);
  aura.addColorStop(0, `${phaseColor}${boss.phase === 3 ? '55' : '33'}`); aura.addColorStop(1, `${phaseColor}00`);
  ctx.fillStyle = aura; ctx.beginPath(); ctx.arc(0, 0, 180, 0, TWO_PI); ctx.fill();

  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 6; i++) {
    const angle = time * (boss.phase * .35) + i * TWO_PI / 6;
    const x = Math.cos(angle) * (112 + Math.sin(time * 2 + i) * 8);
    const y = Math.sin(angle) * (92 + Math.cos(time * 2 + i) * 6);
    ctx.fillStyle = GEM_COLORS[i];
    ctx.shadowColor = GEM_COLORS[i]; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.arc(x, y, 3.5 + pulse * 1.5, 0, TWO_PI); ctx.fill();
  }
  ctx.restore();

  if (boss.intro > 0 || boss.entering) {
    ctx.strokeStyle = `${phaseColor}88`; ctx.lineWidth = 2;
    ctx.setLineDash([8, 12]); ctx.lineDashOffset = -time * 40;
    ctx.beginPath(); ctx.arc(0, 0, 145 + Math.sin(time * 3) * 5, 0, TWO_PI); ctx.stroke(); ctx.setLineDash([]);
  }

  ctx.save();
  if (boss.hitFlash > 0) { ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 30; }
  ctx.fillStyle = '#17102c';
  polygon(ctx, [[-52, -118], [54, -118], [78, 112], [42, 142], [-48, 142], [-80, 108]]); ctx.fill();
  ctx.fillStyle = '#7d3f9e';
  polygon(ctx, [[-62, -96], [-92, -72], [-84, 112], [-45, 138], [-35, 65]]); ctx.fill();
  polygon(ctx, [[62, -96], [92, -72], [84, 112], [45, 138], [35, 65]]); ctx.fill();

  const armor = ctx.createLinearGradient(-70, -110, 70, 40);
  armor.addColorStop(0, '#ffe07a'); armor.addColorStop(.5, '#d49a35'); armor.addColorStop(1, '#4a2f1b');
  ctx.fillStyle = armor;
  polygon(ctx, [[-57, -102], [57, -102], [68, -54], [48, 34], [0, 58], [-48, 34], [-68, -54]]); ctx.fill();
  ctx.fillStyle = '#241030';
  polygon(ctx, [[-28, -88], [28, -88], [38, -35], [0, 18], [-38, -35]]); ctx.fill();
  ctx.strokeStyle = '#ffe9a0'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-58, -100); ctx.lineTo(0, -61); ctx.lineTo(58, -100); ctx.moveTo(-48, 34); ctx.lineTo(0, 58); ctx.lineTo(48, 34); ctx.stroke();
  ctx.fillStyle = '#f0bf58'; ctx.fillRect(-64, -6, 128, 12); ctx.fillStyle = '#2d1742'; ctx.fillRect(-7, -8, 14, 16);

  ctx.fillStyle = '#8a45ad'; ctx.beginPath(); ctx.arc(0, -139, 39, Math.PI * .05, Math.PI * .95); ctx.fill();
  const skin = ctx.createRadialGradient(-10, -148, 4, 0, -135, 51);
  skin.addColorStop(0, '#c98ee0'); skin.addColorStop(.6, '#7d3fa8'); skin.addColorStop(1, '#241440');
  ctx.fillStyle = skin;
  polygon(ctx, [[-36, -158], [36, -158], [42, -128], [29, -102], [0, -94], [-29, -102], [-42, -128]]); ctx.fill();
  ctx.fillStyle = '#ffd06a';
  polygon(ctx, [[-38, -158], [-22, -177], [0, -166], [22, -177], [38, -158], [29, -150], [-29, -150]]); ctx.fill();
  ctx.fillStyle = '#0d0820'; ctx.fillRect(-29, -145, 22, 6); ctx.fillRect(7, -145, 22, 6);
  ctx.fillStyle = '#fff2a0'; ctx.shadowColor = '#ffc23d'; ctx.shadowBlur = 10;
  ctx.fillRect(-25, -143, 14, 2); ctx.fillRect(11, -143, 14, 2); ctx.shadowBlur = 0;
  ctx.strokeStyle = '#6a2f8a'; ctx.lineWidth = 4;
  for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 8, -116); ctx.lineTo(i * 6, -101); ctx.stroke(); }
  ctx.fillStyle = '#150b28'; ctx.beginPath(); ctx.roundRect(-17, -116, 34, 9, 3); ctx.fill();

  ctx.fillStyle = '#8a45ad';
  ctx.beginPath(); ctx.ellipse(70, -25, 25, 55, -.35, 0, TWO_PI); ctx.fill();
  ctx.fillStyle = '#c078dc'; ctx.beginPath(); ctx.ellipse(73, -12, 14, 35, -.35, 0, TWO_PI); ctx.fill();

  const gauntletX = -102, gauntletY = -18;
  const chargeGlow = 1 + (boss.phase - 1) * .18 + Math.sin(time * (3 + boss.phase)) * .08;
  ctx.save(); ctx.translate(gauntletX, gauntletY); ctx.rotate(-.16 + Math.sin(time * 1.5) * .04);
  const metal = ctx.createLinearGradient(-36, -36, 26, 38);
  metal.addColorStop(0, '#e7c985'); metal.addColorStop(.34, '#9c7142'); metal.addColorStop(.68, '#4b3527'); metal.addColorStop(1, '#c69d58');
  ctx.fillStyle = '#392a44'; ctx.strokeStyle = '#f0d28e'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect(-36, -36, 60, 72, 14); ctx.fill(); ctx.stroke();
  ctx.fillStyle = metal; ctx.beginPath(); ctx.roundRect(-32, -32, 52, 64, 11); ctx.fill();
  ctx.strokeStyle = '#ffe9ab55'; ctx.lineWidth = 1;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-30, -18 + i * 20); ctx.lineTo(18, -18 + i * 20); ctx.stroke(); }
  ctx.fillStyle = '#f5dc9a';
  [[-27, -27], [16, -27], [-27, 27], [16, 27]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 2.2, 0, TWO_PI); ctx.fill(); });
  for (let i = 0; i < 4; i++) {
    const h = 22 - Math.abs(i - 1.5) * 2;
    ctx.fillStyle = metal; ctx.strokeStyle = '#5a402c'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(-28 + i * 13.5, 31, 10.5, h, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2c2031'; ctx.fillRect(-27 + i * 13.5, 31 + h - 4, 8, 3);
  }
  ctx.fillStyle = '#755239'; polygon(ctx, [[-24, -14], [14, -16], [18, 12], [-20, 14]]); ctx.fill();
  ctx.strokeStyle = '#f4d891'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const gemPositions = [[-22, -21], [0, -25], [20, -18], [-18, 1], [5, 2], [20, 8]];
  gemPositions.forEach(([x, y], i) => {
    const color = GEM_COLORS[i];
    const radius = 16 * chargeGlow;
    const glow = ctx.createRadialGradient(x, y, 1, x, y, radius);
    glow.addColorStop(0, '#ffffff'); glow.addColorStop(.28, color); glow.addColorStop(1, `${color}00`);
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, radius, 0, TWO_PI); ctx.fill();
    ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = 14 * chargeGlow;
    polygon(ctx, [[x, y - 8], [x + 7, y - 1], [x, y + 8], [x - 7, y - 1]]); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffffcc'; polygon(ctx, [[x, y - 6], [x + 4, y - 1], [x, y - 2], [x - 4, y - 1]]); ctx.fill();
    ctx.strokeStyle = `${color}cc`; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x, y + 8); ctx.moveTo(x - 7, y - 1); ctx.lineTo(x + 7, y - 1); ctx.stroke();
  });
  if (boss.phase >= 2) {
    ctx.strokeStyle = `${phaseColor}99`; ctx.lineWidth = 1.2;
    ctx.beginPath(); gemPositions.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
  ctx.restore();
  ctx.restore();
}

export function drawParticles(ctx, particles, time) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const particle of particles) {
    const alpha = clamp(particle.life / particle.maxLife, 0, 1);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = particle.color;
    ctx.shadowColor = particle.color; ctx.shadowBlur = particle.glow === false ? 0 : 10;
    const size = particle.size * (.5 + alpha * .5);
    if (particle.shape === 'ring') {
      ctx.strokeStyle = particle.color; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(particle.x, particle.y, size * (1 + (1 - alpha) * 3), 0, TWO_PI); ctx.stroke();
    } else if (particle.shape === 'tape') {
      ctx.fillStyle = particle.color; ctx.fillRect(particle.x - 3, particle.y - 2, 6, 4);
      ctx.fillStyle = '#24313a'; ctx.fillRect(particle.x - 2, particle.y - 1, 1.4, 2); ctx.fillRect(particle.x + 1, particle.y - 1, 1.4, 2);
    } else {
      ctx.fillRect(particle.x, particle.y, size, size);
    }
  }
  ctx.restore();
  ctx.globalAlpha = 1; ctx.shadowBlur = 0;
}

export function drawSkillFx(ctx, game, time) {
  const p = game.player;
  if (!p) return;
  if (p.shieldTimer > 0) {
    const alpha = clamp(p.shieldTimer / .5, 0, 1);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = alpha;
    const r = 42 + Math.sin(time * 10) * 3;
    const glow = ctx.createRadialGradient(p.x, p.y, 26, p.x, p.y, r + 12);
    glow.addColorStop(0, '#8fd8ff00'); glow.addColorStop(.7, '#8fd8ff33'); glow.addColorStop(1, '#8fd8ff00');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(p.x, p.y, r + 12, 0, TWO_PI); ctx.fill();
    ctx.strokeStyle = '#9de6ff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TWO_PI); ctx.stroke();
    ctx.strokeStyle = '#ffffff88'; ctx.lineWidth = 1;
    for (let i = 0; i < 6; i++) {
      const a = time * 2 + i * TWO_PI / 6;
      ctx.beginPath(); ctx.arc(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, 2.5, 0, TWO_PI); ctx.stroke();
    }
    ctx.restore();
  }
  for (const blast of game.blasts || []) {
    const alpha = clamp(blast.life / blast.maxLife, 0, 1);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#8fd8ff'; ctx.lineWidth = 3 + alpha * 4;
    ctx.shadowColor = '#8fd8ff'; ctx.shadowBlur = 18;
    ctx.beginPath(); ctx.arc(blast.x, blast.y, blast.radius, 0, TWO_PI); ctx.stroke();
    ctx.strokeStyle = '#ffffffaa'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(blast.x, blast.y, blast.radius * .78, 0, TWO_PI); ctx.stroke();
    ctx.restore();
  }
}

export function drawScreenFx(ctx, time, bossPhase = 0) {
  const vignette = ctx.createRadialGradient(W / 2, H / 2, 170, W / 2, H / 2, 760);
  vignette.addColorStop(.48, '#00000000');
  vignette.addColorStop(1, bossPhase >= 3 ? '#16051dbb' : '#02070baa');
  ctx.fillStyle = vignette; ctx.fillRect(0, 0, W, H);
  const topGlow = ctx.createLinearGradient(0, 0, 0, 90);
  topGlow.addColorStop(0, bossPhase ? '#b96cff18' : '#8ec5d312'); topGlow.addColorStop(1, '#00000000');
  ctx.fillStyle = topGlow; ctx.fillRect(0, 0, W, 90);
  ctx.fillStyle = '#ffffff05';
  for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1);
  if (bossPhase >= 3) {
    ctx.strokeStyle = `rgba(255,90,130,${.08 + Math.sin(time * 4) * .03})`;
    ctx.lineWidth = 10; ctx.strokeRect(5, 5, W - 10, H - 10);
  }
}

export function bossGauntlet(boss) {
  return { x: boss.x - 102, y: boss.y - 18 };
}
