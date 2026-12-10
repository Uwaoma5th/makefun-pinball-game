// Nova Flipper — the canvas renderer. The table is a fixed 760x1080 logical
// area, scaled to the window with letterboxing; no rule here depends on pixels.

import { BALL_RADIUS, FIELD, FLIPPER, PALETTE, PLUNGER } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_READY = 'ready';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas, random, walls) {
  const ctx = canvas.getContext('2d');
  const stars = [];
  for (let i = 0; i < 80; i += 1) {
    stars.push({ x: random.range(0, FIELD.width), y: random.range(0, FIELD.height), r: random.range(0.6, 1.8), tw: random.range(0, Math.PI * 2) });
  }
  let view = { scale: 1, ox: 0, oy: 0, w: 0, h: 0 };

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    view = { scale, ox: (canvas.width - FIELD.width * scale) / 2, oy: (canvas.height - FIELD.height * scale) / 2, w, h };
  }

  function drawWalls(walls) {
    ctx.save();
    ctx.strokeStyle = PALETTE.wall;
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.shadowColor = PALETTE.tableEdge;
    ctx.shadowBlur = 12;
    for (const w of walls) {
      if (w.gate) continue;
      ctx.beginPath();
      ctx.moveTo(w.x1, w.y1);
      ctx.lineTo(w.x2, w.y2);
      ctx.stroke();
    }
    ctx.restore();
    // The one-way gate: a faint dashed line, so the player can see it.
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 7]);
    const gate = walls.find((w) => w.gate);
    if (gate) {
      ctx.beginPath();
      ctx.moveTo(gate.x1, gate.y1);
      ctx.lineTo(gate.x2, gate.y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBumpers(state) {
    for (const b of state.bumpers) {
      const glow = b.flash > 0 ? 26 : 10;
      ctx.save();
      ctx.shadowColor = PALETTE.bumper;
      ctx.shadowBlur = glow;
      const g = ctx.createRadialGradient(b.x - 7, b.y - 8, 2, b.x, b.y, b.r);
      if (b.flash > 0) {
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.45, PALETTE.bumperLit);
        g.addColorStop(1, PALETTE.bumper);
      } else {
        g.addColorStop(0, '#f5d0fe');
        g.addColorStop(0.5, '#d946ef');
        g.addColorStop(1, '#86198f');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r - 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawSlings(state) {
    const tris = [
      { pts: [[100, 810], [180, 870], [88, 868]], flash: state.slingFlash[0] },
      { pts: [[660, 810], [580, 870], [672, 868]], flash: state.slingFlash[1] },
    ];
    for (const t of tris) {
      ctx.save();
      ctx.shadowColor = PALETTE.sling;
      ctx.shadowBlur = t.flash > 0 ? 22 : 8;
      ctx.fillStyle = t.flash > 0 ? '#a7f3d0' : '#065f46';
      ctx.beginPath();
      ctx.moveTo(t.pts[0][0], t.pts[0][1]);
      ctx.lineTo(t.pts[1][0], t.pts[1][1]);
      ctx.lineTo(t.pts[2][0], t.pts[2][1]);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = PALETTE.sling;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(t.pts[0][0], t.pts[0][1]);
      ctx.lineTo(t.pts[1][0], t.pts[1][1]);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawTargets(state) {
    state.targets.forEach((up, i) => {
      const box = [
        { x: 40, y: 510, w: 14, h: 42 },
        { x: 40, y: 566, w: 14, h: 42 },
        { x: 40, y: 622, w: 14, h: 42 },
      ][i];
      ctx.save();
      if (up) {
        ctx.shadowColor = PALETTE.target;
        ctx.shadowBlur = 12;
        ctx.fillStyle = PALETTE.target;
      } else {
        ctx.fillStyle = '#3f3f46';
      }
      roundRect(ctx, box.x, box.y, box.w, box.h, 4);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawRollovers(state) {
    const spots = [
      { x: 230, y: 250, label: 'A' },
      { x: 380, y: 240, label: 'B' },
      { x: 530, y: 250, label: 'C' },
    ];
    spots.forEach((s, i) => {
      const lit = state.lanes[i];
      ctx.save();
      ctx.shadowColor = PALETTE.lane;
      ctx.shadowBlur = lit ? 20 : 4;
      ctx.fillStyle = lit ? PALETTE.laneLit : '#292524';
      ctx.beginPath();
      ctx.arc(s.x, s.y, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.fillStyle = lit ? '#713f12' : PALETTE.muted;
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(s.label, s.x, s.y + 1);
      ctx.restore();
    });
  }

  function drawFlipper(side, flipper) {
    const pivot = side === 'left' ? FLIPPER.leftPivot : FLIPPER.rightPivot;
    const tipX = pivot.x + FLIPPER.length * Math.cos(flipper.angle);
    const tipY = pivot.y + FLIPPER.length * Math.sin(flipper.angle);
    ctx.save();
    ctx.shadowColor = PALETTE.flipper;
    ctx.shadowBlur = 10;
    ctx.strokeStyle = PALETTE.flipper;
    ctx.lineWidth = 20;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pivot.x, pivot.y);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = PALETTE.flipperEdge;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(pivot.x, pivot.y);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.arc(pivot.x, pivot.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawBall(state) {
    for (let i = 0; i < state.trail.length; i += 1) {
      const p = state.trail[i];
      const a = (i / state.trail.length) * 0.16;
      ctx.save();
      ctx.fillStyle = `rgba(226, 232, 240, ${a})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, BALL_RADIUS * (0.5 + (i / state.trail.length) * 0.5), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    const b = state.ball;
    ctx.save();
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 14;
    const g = ctx.createRadialGradient(b.x - 4, b.y - 5, 1, b.x, b.y, BALL_RADIUS);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.55, PALETTE.ball);
    g.addColorStop(1, PALETTE.ballEdge);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.x, b.y, BALL_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPlunger(state, screen) {
    // The spring at the bottom of the lane, compressing as power builds.
    const baseY = 1000;
    const springTop = baseY - 14 - state.plungerPower * 26;
    ctx.save();
    ctx.strokeStyle = PALETTE.plunger;
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let y = baseY; y >= springTop; y -= 6) {
      ctx.moveTo(PLUNGER.restX - 8, y);
      ctx.lineTo(PLUNGER.restX + 8, y - 3);
    }
    ctx.stroke();
    ctx.restore();
    if (screen === SCREEN_READY) {
      // Power meter beside the lane.
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      roundRect(ctx, 728, 830, 12, 150, 6);
      ctx.fill();
      const h = 150 * state.plungerPower;
      ctx.fillStyle = state.plungerPower > 0.75 ? '#f87171' : state.plungerPower > 0.4 ? '#facc15' : '#34d399';
      roundRect(ctx, 728, 830 + 150 - h, 12, h, 6);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawHud(state, best) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText('NOVA FLIPPER', FIELD.width / 2, 26);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(state.score.toLocaleString('en-US'), FIELD.width / 2, 62);
    ctx.textAlign = 'left';
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillStyle = state.multiplier > 1 ? PALETTE.lane : PALETTE.muted;
    ctx.fillText(`x${state.multiplier}`, 24, 60);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`BEST ${Math.max(best, state.score).toLocaleString('en-US')}`, FIELD.width - 24, 60);
    // Balls remaining, as small dots under the score.
    ctx.fillStyle = PALETTE.ball;
    for (let i = 0; i < state.balls; i += 1) {
      ctx.beginPath();
      ctx.arc(FIELD.width / 2 - (state.balls - 1) * 11 + i * 22, 82, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPopups(state) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 24px system-ui, sans-serif';
    for (const p of state.popups) {
      const y = p.y - (1 - p.life) * 46;
      ctx.globalAlpha = Math.min(1, p.life * 1.6);
      ctx.fillStyle = '#fef08a';
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 10;
      ctx.fillText(p.text, p.x, y);
    }
    ctx.restore();
  }

  function drawTableBase(state) {
    // Backdrop stars.
    ctx.save();
    for (const s of stars) {
      const a = 0.25 + 0.2 * Math.sin(state.time * 1.5 + s.tw);
      ctx.globalAlpha = Math.max(0.05, a);
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // Table face: the area inside the arc and walls (same ellipse as the physics).
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(40, 270);
    ctx.ellipse(380, 270, 340, 150, 0, Math.PI, Math.PI * 2, false);
    ctx.lineTo(720, 1000);
    ctx.lineTo(660, 1000);
    ctx.lineTo(660, 870);
    ctx.lineTo(560, 950);
    ctx.lineTo(490, 985);
    ctx.lineTo(270, 985);
    ctx.lineTo(180, 950);
    ctx.lineTo(40, 860);
    ctx.closePath();
    ctx.fillStyle = PALETTE.table;
    ctx.fill();
    ctx.restore();
    // Faint playfield dots for depth.
    ctx.save();
    ctx.fillStyle = 'rgba(148, 163, 184, 0.08)';
    for (let y = 320; y < 900; y += 56) {
      for (let x = 90; x < 660; x += 56) {
        ctx.beginPath();
        ctx.arc(x, y, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    // "RAMP" label in the left orbit channel.
    ctx.save();
    ctx.fillStyle = 'rgba(139, 147, 163, 0.8)';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.save();
    ctx.translate(75, 400);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('RAMP', 0, 0);
    ctx.restore();
    ctx.restore();
  }

  function overlay(title, lines) {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 6, 14, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.shadowColor = PALETTE.tableEdge;
    ctx.shadowBlur = 24;
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText(title, FIELD.width / 2, 470);
    ctx.restore();
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '17px system-ui, sans-serif';
    lines.forEach((line, i) => ctx.fillText(line, FIELD.width / 2, 520 + i * 30));
    ctx.restore();
  }

  function draw(state, screen, best, muted) {
    resize();
    ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
    // Backdrop.
    const bg = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    bg.addColorStop(0, '#0b1026');
    bg.addColorStop(1, PALETTE.backdrop);
    ctx.fillStyle = bg;
    ctx.fillRect(-view.ox / view.scale, -view.oy / view.scale, FIELD.width + (2 * view.ox) / view.scale, FIELD.height + (2 * view.oy) / view.scale);

    drawTableBase(state);
    drawRollovers(state);
    drawTargets(state);
    drawBumpers(state);
    drawSlings(state);
    drawWalls(walls);
    drawPlunger(state, screen);
    drawFlipper('left', state.flippers.left);
    drawFlipper('right', state.flippers.right);
    if (screen !== SCREEN_TITLE) drawBall(state);
    drawHud(state, best);
    drawPopups(state);

    if (state.ballSaver && screen === SCREEN_PLAY) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.sling;
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillText('BALL SAVER', FIELD.width / 2, 1040);
      ctx.restore();
    }
    if (muted) {
      ctx.save();
      ctx.textAlign = 'left';
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '13px system-ui, sans-serif';
      ctx.fillText('MUTED (M)', 24, 1060);
      ctx.restore();
    }
    if (screen === SCREEN_READY) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.text;
      ctx.font = 'bold 19px system-ui, sans-serif';
      ctx.fillText(state.charging ? 'RELEASE TO LAUNCH!' : 'HOLD SPACE — RELEASE TO LAUNCH', FIELD.width / 2, 700);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText('Z / ← left flipper    X / → right flipper    P pause    M mute', FIELD.width / 2, 730);
      ctx.restore();
    }
    if (screen === SCREEN_TITLE) {
      overlay('NOVA FLIPPER', [
        'A neon pinball table — bumpers, slings, rollovers,',
        'drop targets and a ramp. Three balls. Chase the score.',
        '',
        'Press Space or tap to start',
        `Best: ${Math.max(best, state.score).toLocaleString('en-US')}`,
      ]);
    }
    if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['Press P or Space to keep playing']);
    }
    if (screen === SCREEN_OVER) {
      overlay('GAME OVER', [
        `Score: ${state.score.toLocaleString('en-US')}`,
        `Best: ${Math.max(best, state.score).toLocaleString('en-US')}`,
        '',
        'Press Enter to play again',
      ]);
    }
  }

  return { draw };
}
