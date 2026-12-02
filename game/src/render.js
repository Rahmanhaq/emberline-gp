// Canvas drawing: the track, the cars, the particles and every screen — the
// title with its car pick, the race HUD, and the results table. The camera
// follows the player; the HUD is drawn in screen space, off the road.

import { CARS, FIELD, FONT, KMH_PER_PX, PALETTE, RACE, TRACK } from './config.js';
import { SCREEN_COUNTDOWN, SCREEN_FINISH, SCREEN_PLAY, SCREEN_TITLE, positionOf, totalProgress } from './world.js';

export const ZOOM = 0.85;

/** Buttons the title and results screens draw (screen coords, 1280x720). */
export const BUTTONS = {
  start: { x: 490, y: 600, w: 300, h: 56 },
  again: { x: 330, y: 600, w: 280, h: 56 },
  changeCar: { x: 670, y: 600, w: 280, h: 56 },
};

function carCardRect(i) {
  return { x: 60 + i * 300, y: 300, w: 280, h: 260 };
}

export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '—';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function cameraFor(world) {
  const player = world.cars[0];
  const vw = FIELD.width / ZOOM;
  const vh = FIELD.height / ZOOM;
  let cx = player.x + player.vx * 0.22;
  let cy = player.y + player.vy * 0.22;
  cx = Math.max(vw / 2 - 100, Math.min(2600 - vw / 2 + 100, cx));
  cy = Math.max(vh / 2 - 100, Math.min(1750 - vh / 2 + 100, cy));
  return { x: cx - vw / 2, y: cy - vh / 2, zoom: ZOOM };
}

function drawTrack(ctx, world) {
  const { track } = world;
  const pts = track.points;
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
  };
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Asphalt.
  path();
  ctx.strokeStyle = PALETTE.asphalt;
  ctx.lineWidth = TRACK.halfWidth * 2;
  ctx.stroke();
  // Edge lines.
  path();
  ctx.strokeStyle = PALETTE.asphaltEdge;
  ctx.lineWidth = TRACK.halfWidth * 2 - 6;
  ctx.stroke();
  // Centre dashes.
  ctx.setLineDash([26, 34]);
  path();
  ctx.strokeStyle = 'rgba(232, 228, 216, 0.5)';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.setLineDash([]);
  // Red/white curbs on the tight corners, on both edges.
  for (let i = 0; i < track.count; i += 6) {
    if (track.curvature[i] < 0.0035) continue;
    const p = pts[i];
    const a = track.angle[i];
    const nx = -Math.sin(a);
    const ny = Math.cos(a);
    const red = Math.floor(i / 6) % 2 === 0;
    ctx.fillStyle = red ? PALETTE.curbRed : PALETTE.curbWhite;
    for (const side of [-1, 1]) {
      const ex = p[0] + nx * TRACK.halfWidth * side;
      const ey = p[1] + ny * TRACK.halfWidth * side;
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(a);
      ctx.fillRect(-8, -7, 16, 14);
      ctx.restore();
    }
  }
  // Start/finish: a checkered band across the track at sample 0.
  const p0 = pts[0];
  const a0 = track.angle[0];
  ctx.save();
  ctx.translate(p0[0], p0[1]);
  ctx.rotate(a0);
  const cols = 8;
  const rows = 2;
  const cw = (TRACK.halfWidth * 2) / cols;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      ctx.fillStyle = (r + c) % 2 === 0 ? PALETTE.startWhite : PALETTE.startBlack;
      ctx.fillRect(-TRACK.halfWidth + c * cw, -14 + r * 14, cw, 14);
    }
  }
  ctx.restore();
  // Boost pads: cyan chevrons on the asphalt.
  for (const pad of track.boostPads) {
    for (let k = pad.from; k <= pad.to; k += 8) {
      const idx = ((k % track.count) + track.count) % track.count;
      const p = pts[idx];
      const a = track.angle[idx];
      ctx.save();
      ctx.translate(p[0], p[1]);
      ctx.rotate(a);
      ctx.fillStyle = 'rgba(55, 230, 255, 0.85)';
      ctx.beginPath();
      ctx.moveTo(-6, -40);
      ctx.lineTo(10, 0);
      ctx.lineTo(-6, 40);
      ctx.lineTo(2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
}

function drawDecor(ctx, world) {
  for (const tree of world.decor.trees) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath();
    ctx.ellipse(tree.x + 4, tree.y + 5, tree.r, tree.r * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = tree.shade > 0.5 ? '#3a6b32' : '#2f5c2a';
    ctx.beginPath();
    ctx.arc(tree.x, tree.y, tree.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.beginPath();
    ctx.arc(tree.x - tree.r * 0.3, tree.y - tree.r * 0.3, tree.r * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const tyre of world.decor.tyres) {
    ctx.fillStyle = '#1b1c20';
    ctx.beginPath();
    ctx.arc(tyre.x, tyre.y, tyre.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a3d44';
    ctx.beginPath();
    ctx.arc(tyre.x, tyre.y, tyre.r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const stand of world.decor.stands) {
    ctx.save();
    ctx.translate(stand.x, stand.y);
    ctx.rotate(stand.angle);
    ctx.fillStyle = '#20242e';
    ctx.fillRect(-70, -26, 140, 52);
    ctx.fillStyle = '#ff5a2a';
    ctx.fillRect(-70, -26, 140, 10);
    ctx.fillStyle = '#c8ccd6';
    for (let r = 0; r < 3; r += 1) ctx.fillRect(-64 + r * 4, -12 + r * 12, 128 - r * 8, 6);
    ctx.restore();
  }
}

function drawCarShape(ctx, car, isPlayer) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(2, 4, 26, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#101114';
  ctx.fillRect(10, -15, 12, 7);
  ctx.fillRect(10, 8, 12, 7);
  ctx.fillRect(-20, -15, 12, 7);
  ctx.fillRect(-20, 8, 12, 7);
  // Body.
  ctx.fillStyle = car.spec.color;
  roundRect(ctx, -24, -12, 48, 24, 8);
  ctx.fill();
  ctx.fillStyle = car.spec.dark;
  roundRect(ctx, -24, -12, 48, 24, 8);
  ctx.globalAlpha = 0.35;
  ctx.fillRect(-24, 6, 48, 6);
  ctx.globalAlpha = 1;
  // Cockpit + windshield.
  ctx.fillStyle = '#14161d';
  roundRect(ctx, -6, -8, 16, 16, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(180, 220, 255, 0.75)';
  ctx.fillRect(8, -7, 4, 14);
  // Rear wing.
  ctx.fillStyle = car.spec.dark;
  ctx.fillRect(-26, -14, 5, 28);
  // Headlights.
  ctx.fillStyle = '#fff6c8';
  ctx.fillRect(22, -9, 3, 4);
  ctx.fillRect(22, 5, 3, 4);
  // Number on the roof.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px ' + FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.slot + 1), 2, 0);
  ctx.restore();
  if (isPlayer) {
    ctx.save();
    ctx.translate(car.x, car.y - 34);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(-7, -4);
    ctx.lineTo(7, -4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawParticles(ctx, world) {
  for (const mark of world.skidMarks) {
    ctx.save();
    ctx.translate(mark.x, mark.y);
    ctx.rotate(mark.angle);
    ctx.fillStyle = `rgba(10, 10, 12, ${0.45 * mark.life})`;
    ctx.fillRect(-14, -11, 28, 4);
    ctx.fillRect(-14, 7, 28, 4);
    ctx.restore();
  }
  for (const p of world.particles) {
    const a = Math.max(0, p.life / p.max);
    if (p.kind === 'spark') {
      ctx.fillStyle = `rgba(255, 190, 60, ${a})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'smoke') {
      ctx.fillStyle = `rgba(200, 200, 210, ${a * 0.5})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 7 + (1 - a) * 8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = `rgba(190, 170, 130, ${a * 0.55})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5 + (1 - a) * 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (const f of world.boostFlashes) {
    ctx.fillStyle = `rgba(55, 230, 255, ${f.life / f.max * 0.5})`;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 46 * (1 - f.life / f.max) + 12, 0, Math.PI * 2);
    ctx.fill();
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.hudPanel;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
}

function drawHud(ctx, world, ui) {
  const player = world.cars[0];
  const pos = positionOf(world, player);
  const kmh = Math.round(player.speed * KMH_PER_PX);
  ctx.textBaseline = 'alphabetic';
  // Top-left: lap + position.
  panel(ctx, 16, 14, 250, 84);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 30px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText(`LAP ${Math.min(player.lap, RACE.laps)}/${RACE.laps}`, 32, 48);
  ctx.font = 'bold 22px ' + FONT;
  ctx.fillStyle = pos === 1 ? PALETTE.gold : PALETTE.hudText;
  ctx.fillText(`P${pos}/4`, 32, 78);
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = '15px ' + FONT;
  ctx.fillText(player.spec.name, 150, 78);
  // Top-centre: race time + best lap.
  panel(ctx, 490, 14, 300, 84);
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = '13px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText('TIME', 640, 38);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 26px ' + FONT;
  ctx.fillText(formatTime(world.raceTime), 640, 68);
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = '13px ' + FONT;
  ctx.fillText(`BEST ${formatTime(player.bestLap || ui.bestLap)}`, 640, 88);
  // Minimap top-right: the loop with the four cars on it.
  const mapX = 1010;
  const mapY = 14;
  const mapW = 254;
  const mapH = 150;
  panel(ctx, mapX, mapY, mapW, mapH);
  const sx = mapW / 2600;
  const sy = mapH / 1750;
  const s = Math.min(sx, sy) * 0.92;
  const ox = mapX + (mapW - 2600 * s) / 2;
  const oy = mapY + (mapH - 1750 * s) / 2;
  ctx.beginPath();
  world.track.points.forEach((p, i) => {
    if (i === 0) ctx.moveTo(ox + p[0] * s, oy + p[1] * s);
    else ctx.lineTo(ox + p[0] * s, oy + p[1] * s);
  });
  ctx.closePath();
  ctx.strokeStyle = '#5a5f6b';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.strokeStyle = PALETTE.hudText;
  ctx.lineWidth = 2;
  ctx.stroke();
  for (const car of world.cars) {
    ctx.fillStyle = car.spec.color;
    ctx.beginPath();
    ctx.arc(ox + car.x * s, oy + car.y * s, car.isPlayer ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (car.isPlayer) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  // Bottom-right: speed.
  panel(ctx, 1060, 600, 204, 104);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 52px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText(String(kmh), 1076, 656);
  ctx.font = '15px ' + FONT;
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.textAlign = 'right';
  ctx.fillText('km/h', 1248, 656);
  ctx.fillStyle = '#3a3e48';
  ctx.fillRect(1076, 672, 172, 8);
  ctx.fillStyle = player.boost > 0 ? PALETTE.boost : PALETTE.accent;
  ctx.fillRect(1076, 672, 172 * Math.min(1, player.speed / player.spec.topSpeed), 8);
  if (player.boost > 0) {
    ctx.fillStyle = PALETTE.boost;
    ctx.font = 'bold 16px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('BOOST', 1162, 700);
  }
  // Bottom-left: keys.
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(244, 241, 230, 0.65)';
  ctx.font = '14px ' + FONT;
  ctx.fillText('WASD / arrows drive · Space drift · P pause · M mute', 18, 700);
  // Centre message.
  if (world.message && world.raceTime - world.messageAt < 1.6) {
    const alpha = Math.min(1, (1.6 - (world.raceTime - world.messageAt)) / 0.5);
    ctx.globalAlpha = alpha;
    ctx.font = 'bold 54px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillStyle = world.message === 'GO!' ? '#7dff5e' : PALETTE.gold;
    ctx.fillText(world.message, 640, 250);
    ctx.globalAlpha = 1;
  }
  // Countdown.
  if (world.screen === SCREEN_COUNTDOWN) {
    const n = Math.ceil(world.countdown);
    ctx.font = 'bold 120px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(String(Math.max(1, n)), 640, 380);
    ctx.font = 'bold 24px ' + FONT;
    ctx.fillStyle = PALETTE.hudText;
    ctx.fillText('GET READY', 640, 430);
  }
  // Off-track hint.
  if (player.offTrack && world.screen === SCREEN_PLAY) {
    ctx.font = 'bold 18px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText('OFF TRACK — SLOW!', 640, 130);
  }
}

function drawTitle(ctx, world, ui) {
  ctx.fillStyle = 'rgba(12, 10, 24, 0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 76px ' + FONT;
  ctx.fillText('EMBERLINE GP', 640, 130);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 26px ' + FONT;
  ctx.fillText('Sunset Loop  ·  3 laps  ·  4 cars  ·  one sunset, one winner', 640, 172);
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = '17px ' + FONT;
  ctx.fillText('Pick your car — each one drives differently. Brake early, drift the hairpins, ride the boost pads.', 640, 205);
  ctx.fillText('Arrows / WASD to drive · hold the mouse to steer toward it · Space to drift · P pause · M mute', 640, 232);
  if (ui.bestLap) {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 18px ' + FONT;
    ctx.fillText(`Your best lap on Sunset Loop: ${formatTime(ui.bestLap)}`, 640, 262);
  }
  for (let i = 0; i < CARS.length; i += 1) {
    const car = CARS[i];
    const r = carCardRect(i);
    const selected = ui.selected === i;
    ctx.fillStyle = selected ? 'rgba(255, 210, 62, 0.16)' : PALETTE.hudPanel;
    roundRect(ctx, r.x, r.y, r.w, r.h, 12);
    ctx.fill();
    ctx.strokeStyle = selected ? PALETTE.gold : 'rgba(255,255,255,0.18)';
    ctx.lineWidth = selected ? 3 : 1;
    roundRect(ctx, r.x, r.y, r.w, r.h, 12);
    ctx.stroke();
    // Car seen from above.
    ctx.save();
    ctx.translate(r.x + r.w / 2, r.y + 62);
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = car.color;
    roundRect(ctx, -22, -11, 44, 22, 7);
    ctx.fill();
    ctx.fillStyle = '#14161d';
    roundRect(ctx, -5, -7, 14, 14, 4);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 24px ' + FONT;
    ctx.fillText(car.name, r.x + r.w / 2, r.y + 132);
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = '16px ' + FONT;
    ctx.fillText(car.model, r.x + r.w / 2, r.y + 158);
    ctx.font = '14px ' + FONT;
    const words = car.blurb.split(' ');
    let line = '';
    let lineY = r.y + 184;
    for (const word of words) {
      if (ctx.measureText(line + word).width > r.w - 32) {
        ctx.fillText(line.trim(), r.x + r.w / 2, lineY);
        line = '';
        lineY += 18;
      }
      line += word + ' ';
    }
    ctx.fillText(line.trim(), r.x + r.w / 2, lineY);
    // Stat bars: top speed / acceleration / handling.
    const stats = [
      ['SPD', car.topSpeed / 665],
      ['ACC', car.accel / 500],
      ['HDL', car.turn / 2.95],
    ];
    stats.forEach(([label, value], si) => {
      const by = r.y + 218 + si * 13;
      ctx.textAlign = 'left';
      ctx.fillStyle = PALETTE.hudMuted;
      ctx.font = 'bold 11px ' + FONT;
      ctx.fillText(label, r.x + 24, by + 8);
      ctx.fillStyle = '#3a3e48';
      ctx.fillRect(r.x + 62, by, 180, 8);
      ctx.fillStyle = car.color;
      ctx.fillRect(r.x + 62, by, 180 * value, 8);
    });
    ctx.textAlign = 'center';
  }
  // Start button.
  const b = BUTTONS.start;
  ctx.fillStyle = PALETTE.accent;
  roundRect(ctx, b.x, b.y, b.w, b.h, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText('START RACE', 640, b.y + 37);
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = '15px ' + FONT;
  ctx.fillText('or press Space', 640, b.y + 80);
}

function drawResults(ctx, world) {
  ctx.fillStyle = 'rgba(12, 10, 24, 0.78)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const player = world.cars[0];
  const pos = positionOf(world, player);
  ctx.textAlign = 'center';
  ctx.fillStyle = pos === 1 ? PALETTE.gold : PALETTE.hudText;
  ctx.font = 'bold 56px ' + FONT;
  ctx.fillText(pos === 1 ? 'YOU WIN!' : `P${pos} — RACE COMPLETE`, 640, 110);
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = '19px ' + FONT;
  ctx.fillText(`Sunset Loop · 3 laps · your best lap ${formatTime(player.bestLap)}`, 640, 146);
  const rows = world.results;
  const tableX = 290;
  const tableY = 190;
  const rowH = 62;
  ctx.textAlign = 'left';
  rows.forEach((row, i) => {
    const y = tableY + i * rowH;
    ctx.fillStyle = row.isPlayer ? 'rgba(255, 210, 62, 0.14)' : PALETTE.hudPanel;
    roundRect(ctx, tableX, y, 700, 52, 10);
    ctx.fill();
    ctx.fillStyle = row.position === 1 ? PALETTE.gold : PALETTE.hudText;
    ctx.font = 'bold 26px ' + FONT;
    ctx.fillText(`P${row.position}`, tableX + 20, y + 35);
    ctx.fillStyle = row.color;
    ctx.beginPath();
    ctx.arc(tableX + 100, y + 26, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 22px ' + FONT;
    ctx.fillText(row.name + (row.isPlayer ? '  (YOU)' : ''), tableX + 124, y + 34);
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = '16px ' + FONT;
    ctx.fillText(row.model, tableX + 330, y + 34);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 20px ' + FONT;
    ctx.fillText(row.time === null ? '—' : formatTime(row.time), tableX + 680, y + 34);
    ctx.textAlign = 'left';
  });
  const again = BUTTONS.again;
  const change = BUTTONS.changeCar;
  ctx.fillStyle = PALETTE.accent;
  roundRect(ctx, again.x, again.y, again.w, again.h, 12);
  ctx.fill();
  ctx.fillStyle = '#20242e';
  roundRect(ctx, change.x, change.y, change.w, change.h, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText('RACE AGAIN', again.x + again.w / 2, again.y + 36);
  ctx.fillStyle = PALETTE.hudText;
  ctx.fillText('CHANGE CAR', change.x + change.w / 2, change.y + 36);
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = '15px ' + FONT;
  ctx.fillText('Space — race again · C — change car', 640, change.y + 80);
}

/** Draw one frame. `ui` carries the title selection, best lap and pause flag. */
export function render(ctx, world, ui) {
  ctx.clearRect(0, 0, FIELD.width, FIELD.height);
  if (world.screen === SCREEN_TITLE) {
    // The whole loop behind the title, cars on the grid.
    ctx.save();
    ctx.translate(-300, -480);
    ctx.scale(0.62, 0.62);
    ctx.fillStyle = PALETTE.grassA;
    ctx.fillRect(0, 0, 2600, 1750);
    drawTrack(ctx, world);
    drawDecor(ctx, world);
    for (const car of world.cars) drawCarShape(ctx, car, car.isPlayer);
    ctx.restore();
    drawTitle(ctx, world, ui);
    return;
  }
  const cam = cameraFor(world);
  ctx.save();
  ctx.translate(-cam.x * cam.zoom, -cam.y * cam.zoom);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.fillStyle = PALETTE.grassA;
  ctx.fillRect(cam.x - 20, cam.y - 20, FIELD.width / cam.zoom + 40, FIELD.height / cam.zoom + 40);
  drawTrack(ctx, world);
  drawDecor(ctx, world);
  drawParticles(ctx, world);
  const sorted = [...world.cars].sort((a, b) => a.y - b.y);
  for (const car of sorted) drawCarShape(ctx, car, car.isPlayer);
  ctx.restore();
  // The results screen carries its own table; the race HUD stays off it.
  if (world.screen !== SCREEN_FINISH) drawHud(ctx, world, ui);
  if (world.screen === SCREEN_FINISH) drawResults(ctx, world);
  if (ui.paused && world.screen === SCREEN_PLAY) {
    ctx.fillStyle = 'rgba(12, 10, 24, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 54px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', 640, 350);
    ctx.font = '20px ' + FONT;
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.fillText('Press P to resume', 640, 392);
  }
}

export { carCardRect, totalProgress };
