// 视觉特效（爆炸、闪电、陨石、飘字……）
import { rand, TAU, rgba, easeOutCubic, clamp, mulberry32 } from '../util.js';
import { drawEnemy } from './sprites.js';

// ---------- 地面贴花与金币贴图（只生成一次） ----------
const _decalCache = new Map();
function decalSprite(kind) {
  if (_decalCache.has(kind)) return _decalCache.get(kind);
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const rnd = mulberry32(kind.length * 977 + 13);
  const R = (a, b) => a + rnd() * (b - a);
  g.translate(64, 64);
  if (kind === 'scorch') {
    for (let i = 0; i < 22; i++) {
      const a = R(0, TAU), d = R(0, 34), r = R(10, 28);
      const gr = g.createRadialGradient(Math.cos(a) * d, Math.sin(a) * d, 0, Math.cos(a) * d, Math.sin(a) * d, r);
      gr.addColorStop(0, 'rgba(25,15,10,0.35)');
      gr.addColorStop(1, 'rgba(25,15,10,0)');
      g.fillStyle = gr;
      g.fillRect(-64, -64, 128, 128);
    }
    for (let i = 0; i < 14; i++) {
      g.fillStyle = `rgba(20,12,8,${R(0.3, 0.6)})`;
      const a = R(0, TAU), d = R(30, 58);
      g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, R(1.5, 4), 0, TAU); g.fill();
    }
  } else if (kind === 'frost') {
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 60);
    gr.addColorStop(0, 'rgba(230,250,255,0.55)');
    gr.addColorStop(0.7, 'rgba(170,225,255,0.3)');
    gr.addColorStop(1, 'rgba(170,225,255,0)');
    g.fillStyle = gr; g.fillRect(-64, -64, 128, 128);
    g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 1.5;
    for (let i = 0; i < 9; i++) {
      const a = R(0, TAU), l = R(25, 55);
      g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * l, Math.sin(a) * l); g.stroke();
      g.beginPath(); g.moveTo(Math.cos(a) * l * 0.6, Math.sin(a) * l * 0.6); g.lineTo(Math.cos(a + 0.4) * l * 0.75, Math.sin(a + 0.4) * l * 0.75); g.stroke();
    }
  } else if (kind === 'slime') {
    for (let i = 0; i < 7; i++) {
      g.fillStyle = `rgba(110,210,80,${R(0.35, 0.55)})`;
      g.beginPath(); g.ellipse(R(-26, 26), R(-26, 26), R(10, 26), R(8, 20), R(0, 3), 0, TAU); g.fill();
    }
    g.fillStyle = 'rgba(230,255,200,0.5)';
    g.beginPath(); g.ellipse(-8, -10, 8, 4, -0.4, 0, TAU); g.fill();
  } else if (kind === 'crack') {
    g.strokeStyle = 'rgba(30,20,12,0.7)'; g.lineCap = 'round';
    for (let i = 0; i < 10; i++) {
      let a = R(0, TAU), x = 0, y = 0;
      g.lineWidth = R(1.5, 3.5);
      g.beginPath(); g.moveTo(0, 0);
      for (let k = 0; k < 4; k++) { a += R(-0.5, 0.5); x += Math.cos(a) * R(8, 16); y += Math.sin(a) * R(8, 16); g.lineTo(x, y); }
      g.stroke();
    }
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 30);
    gr.addColorStop(0, 'rgba(30,20,12,0.45)'); gr.addColorStop(1, 'rgba(30,20,12,0)');
    g.fillStyle = gr; g.fillRect(-64, -64, 128, 128);
  }
  _decalCache.set(kind, c);
  return c;
}
let _coin = null;
function coinSprite() {
  if (_coin) return _coin;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(12, 11, 2, 16, 16, 15);
  gr.addColorStop(0, '#fff6c0'); gr.addColorStop(0.5, '#ffd24a'); gr.addColorStop(1, '#b07810');
  g.fillStyle = gr; g.beginPath(); g.arc(16, 16, 14, 0, TAU); g.fill();
  g.strokeStyle = '#8a5a08'; g.lineWidth = 2; g.stroke();
  g.strokeStyle = 'rgba(140,90,10,0.8)'; g.lineWidth = 1.6;
  g.beginPath(); g.arc(16, 16, 9, 0, TAU); g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.8)'; g.beginPath(); g.ellipse(11, 10, 4, 2.5, -0.6, 0, TAU); g.fill();
  _coin = c;
  return c;
}

export class FX {
  constructor(game) {
    this.g = game;
    this.list = [];
    this.texts = [];
    this.decals = [];
    this.coins = [];
  }

  corpse(e) { if (!this.g.headless) this.add({ type: 'corpse', e, dur: 0.3 }); }
  bossDeath(e) {
    this.add({ type: 'bossdeath', e, dur: 1.4, next: 0, onImpact: () => {
      this.explosion(e.x, e.y - 20, 170, '#ffcf6a');
      this.ring(e.x, e.y, 220, '#fff3c4', 0.8, 10);
      this.g.particles.burst(e.x, e.y - 20, 50, { color: ['#fff3c4', '#ffd24a', e.def.color], speed: 340, life: 1.2, size: 5, additive: true, drag: 2 });
      this.g.shake(18);
      this.g.sfx('boom');
    } });
  }
  coin(x, y, delay = 0) {
    const tg = this.g.goldTarget;
    if (!tg || this.g.headless) return false;
    if (this.coins.length > 60) return false;
    this.coins.push({ x0: x, y0: y, cx: x + rand(-70, 70), cy: y - rand(60, 130), tx: tg.x + rand(-6, 6), ty: tg.y, t: -delay, dur: rand(0.55, 0.75) });
    return true;
  }
  decal(x, y, kind, r, dur = 8) {
    if (this.g.headless) return;
    if (this.decals.length > 45) this.decals.shift();
    this.decals.push({ x, y, kind, r, t: 0, dur, rot: rand(-0.6, 0.6), flip: Math.random() < 0.5 ? -1 : 1 });
  }

  drawDecals(ctx) {
    for (const d of this.decals) {
      const k = d.t / d.dur;
      ctx.globalAlpha = Math.min(1, (1 - k) * 3, d.t * 8) * 0.9;
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.rot);
      ctx.scale(d.flip, 0.62);
      ctx.drawImage(decalSprite(d.kind), -d.r, -d.r, d.r * 2, d.r * 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  drawCoins(ctx) {
    const img = coinSprite();
    for (const c of this.coins) {
      if (c.t < 0) continue;
      const k = easeOutCubic(Math.min(1, c.t / c.dur));
      const u = 1 - k;
      const x = u * u * c.x0 + 2 * u * k * c.cx + k * k * c.tx;
      const y = u * u * c.y0 + 2 * u * k * c.cy + k * k * c.ty;
      const sz = 15 * (1 - k * 0.3);
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(Math.cos(c.t * 14) * 0.8 + 0.2 * Math.sign(Math.cos(c.t * 14) || 1), 1);
      ctx.drawImage(img, -sz / 2, -sz / 2, sz, sz);
      ctx.restore();
    }
  }

  add(o) { o.t = 0; this.list.push(o); return o; }

  ring(x, y, r, color, dur = 0.5, width = 4) { this.add({ type: 'ring', x, y, r, color, dur, width }); }
  nova(x, y, r, color, dur = 0.5) {
    this.add({ type: 'nova', x, y, r, color, dur });
    this.g.particles.burst(x, y, 18, { color: ['#ffffff', color], speed: r * 1.6, life: 0.5, size: 3, additive: true, drag: 3 });
  }
  explosion(x, y, r, color, small = false) {
    this.add({ type: 'explosion', x, y, r, color, dur: small ? 0.35 : 0.5 });
    this.decal(x, y + 4, 'scorch', r * (small ? 0.55 : 0.9), small ? 4 : 9);
    const P = this.g.particles;
    P.burst(x, y, small ? 6 : 14, { color: ['#fff3c4', color, '#ff5a1f'], speed: r * 2.6, life: 0.45, size: small ? 3 : 4, additive: true, drag: 3 });
    P.burst(x, y, small ? 3 : 8, { color: ['#5a4a3a', '#3a3028', '#777'], speed: r * 1.2, life: 0.9, size: small ? 6 : 10, shape: 'smoke', vy: -20 });
    if (!small) P.burst(x, y, 8, { color: ['#6b5a44', '#4a3c2c'], speed: r * 2.4, life: 0.7, size: 3, gravity: 500, shape: 'square', vy: -150 });
  }
  bolt(points, color = '#bfe4ff', dur = 0.22) {
    // 生成折线闪电
    const segs = [];
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i], b = points[i + 1];
      const n = Math.max(3, Math.floor(Math.hypot(b.x - a.x, b.y - a.y) / 16));
      const pts = [a];
      for (let k = 1; k < n; k++) {
        const t = k / n;
        pts.push({ x: a.x + (b.x - a.x) * t + rand(-9, 9), y: a.y + (b.y - a.y) * t + rand(-9, 9) });
      }
      pts.push(b);
      segs.push(pts);
    }
    this.add({ type: 'bolt', segs, color, dur });
  }
  meteor(x, y, delay, onImpact, color = '#ff7a1f') { this.add({ type: 'meteor', x, y, dur: delay, onImpact, color }); }
  fallingArrow(x, y, onImpact) { this.add({ type: 'farrow', x, y, dur: 0.28, onImpact, ox: rand(-30, -10) }); }
  pierce(x1, y1, x2, y2, color) { this.add({ type: 'pierce', x1, y1, x2, y2, color, dur: 0.4 }); }
  quake(x, y, r) {
    this.decal(x, y, 'crack', r * 0.8, 7);
    this.add({ type: 'quake', x, y, r, dur: 0.7, cracks: Array.from({ length: 9 }, () => ({ a: rand(0, TAU), l: rand(0.5, 1) })) });
    this.g.particles.burst(x, y, 20, { color: ['#8d7a5e', '#6b5a44', '#b89c74'], speed: r * 1.8, life: 0.8, size: 4, gravity: 600, vy: -200, shape: 'square' });
    this.g.particles.burst(x, y, 10, { color: ['#a89a88'], speed: r, life: 1, size: 12, shape: 'smoke' });
  }
  slash(x, y, dir, color, crit) { this.add({ type: 'slash', x, y, dir, color, dur: 0.2, big: crit }); }
  streak(x1, y1, x2, y2, color) { this.add({ type: 'streak', x1, y1, x2, y2, color, dur: 0.18 }); }
  breath(x1, y1, x2, y2) {
    this.add({ type: 'breath', x1, y1, x2, y2, dur: 0.6 });
    const n = 24;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      this.g.particles.burst(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 1, { color: ['#c86bff', '#ff4fd8', '#6a1fb0'], speed: 50, life: 0.7, size: 7, additive: true });
    }
  }
  levelUp(h) { this.add({ type: 'levelup', target: h, dur: 1.0, color: '#ffe37a' }); }
  coreHit(x, y) { this.add({ type: 'ring', x, y, r: 90, color: '#ff4040', dur: 0.5, width: 8 }); }
  spotPulse(x, y) { this.add({ type: 'ring', x, y, r: 44, color: '#ffffff', dur: 0.35, width: 3 }); }

  text(x, y, str, color = '#fff', size = 16, opts = {}) {
    if (this.texts.length > 70) this.texts.shift();
    this.texts.push({ x: x + rand(-6, 6), y, str, color, size, t: 0, dur: opts.dur || 0.9, vy: opts.vy ?? -48, pop: opts.pop ?? 1 });
  }

  update(dt) {
    for (const d of this.decals) d.t += dt;
    if (this.decals.length && this.decals[0].t >= this.decals[0].dur) this.decals = this.decals.filter((d) => d.t < d.dur);
    if (this.coins.length) {
      let arrived = 0;
      this.coins = this.coins.filter((c) => {
        c.t += dt;
        if (c.t >= c.dur) { arrived++; return false; }
        return true;
      });
      if (arrived) { this.g.emit('coinArrive', arrived); this.g.sfx('coin'); }
    }
    const keep = [];
    for (const f of this.list) {
      f.t += dt;
      if (f.type === 'bossdeath' && f.t < f.dur) {
        f.next -= dt;
        if (f.next <= 0) {
          f.next = 0.13;
          const e = f.e;
          const x = e.x + rand(-e.r * 1.3, e.r * 1.3), y = e.y - (e.flying ? 30 : 10) + rand(-e.r * 1.3, e.r * 0.6);
          this.add({ type: 'explosion', x, y, r: rand(40, 70), color: rand(0, 1) < 0.5 ? '#ffb347' : e.def.color, dur: 0.4 });
          this.g.particles.burst(x, y, 8, { color: ['#fff3c4', '#ffb347'], speed: 160, life: 0.5, size: 3, additive: true });
          this.g.shake(5);
          this.g.sfx('cannon');
        }
      }
      if (f.t >= f.dur) {
        if (f.onImpact) f.onImpact();
        continue;
      }
      keep.push(f);
    }
    this.list = keep;
    const kt = [];
    for (const t of this.texts) {
      t.t += dt;
      t.y += t.vy * dt;
      t.vy *= 1 - dt * 1.5;
      if (t.t < t.dur) kt.push(t);
    }
    this.texts = kt;
  }

  draw(ctx, time) {
    for (const f of this.list) {
      const k = f.t / f.dur;
      switch (f.type) {
        case 'corpse': {
          drawEnemy(ctx, f.e, 0, easeOutCubic(k));
          break;
        }
        case 'bossdeath': {
          const e = f.e, ox = e.x, oy = e.y;
          e.x += rand(-4, 4) * (1 - k); e.y += rand(-3, 3) * (1 - k);
          drawEnemy(ctx, e, 0, k * k * 0.9);
          e.x = ox; e.y = oy;
          break;
        }
        case 'ring': {
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = rgba(f.color, (1 - k) * 0.9);
          ctx.lineWidth = f.width * (1 - k * 0.6);
          ctx.beginPath();
          ctx.ellipse(f.x, f.y, f.r * easeOutCubic(k) + 4, (f.r * easeOutCubic(k) + 4) * 0.72, 0, 0, TAU);
          ctx.stroke();
          ctx.globalCompositeOperation = 'source-over';
          break;
        }
        case 'nova': {
          ctx.globalCompositeOperation = 'lighter';
          const r = f.r * easeOutCubic(k);
          const gr = ctx.createRadialGradient(f.x, f.y, r * 0.3, f.x, f.y, r + 1);
          gr.addColorStop(0, rgba(f.color, 0));
          gr.addColorStop(0.8, rgba(f.color, 0.35 * (1 - k)));
          gr.addColorStop(1, rgba('#ffffff', 0.7 * (1 - k)));
          ctx.fillStyle = gr;
          ctx.beginPath();
          ctx.ellipse(f.x, f.y, r + 1, (r + 1) * 0.72, 0, 0, TAU);
          ctx.fill();
          ctx.globalCompositeOperation = 'source-over';
          break;
        }
        case 'explosion': {
          ctx.globalCompositeOperation = 'lighter';
          const r = f.r * (0.4 + easeOutCubic(k) * 0.8);
          const gr = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r);
          gr.addColorStop(0, `rgba(255,250,220,${0.95 * (1 - k)})`);
          gr.addColorStop(0.35, rgba(f.color, 0.8 * (1 - k)));
          gr.addColorStop(1, rgba(f.color, 0));
          ctx.fillStyle = gr;
          ctx.beginPath();
          ctx.arc(f.x, f.y, r, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = `rgba(255,240,200,${0.6 * (1 - k)})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(f.x, f.y, r * 1.1, r * 0.8, 0, 0, TAU);
          ctx.stroke();
          ctx.globalCompositeOperation = 'source-over';
          break;
        }
        case 'bolt': {
          ctx.globalCompositeOperation = 'lighter';
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          for (const [w, a, c] of [[9, 0.25, f.color], [4, 0.7, f.color], [1.6, 1, '#ffffff']]) {
            ctx.strokeStyle = rgba(c, a * (1 - k));
            ctx.lineWidth = w;
            for (const pts of f.segs) {
              ctx.beginPath();
              ctx.moveTo(pts[0].x, pts[0].y);
              for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
              ctx.stroke();
            }
          }
          ctx.globalCompositeOperation = 'source-over';
          break;
        }
        case 'meteor': {
          // 地面预警圈 + 下落火球
          ctx.strokeStyle = `rgba(255,80,40,${0.3 + k * 0.5})`;
          ctx.lineWidth = 3;
          ctx.setLineDash([10, 8]);
          ctx.beginPath();
          ctx.ellipse(f.x, f.y, 120 * (1.1 - k * 0.2), 86 * (1.1 - k * 0.2), 0, 0, TAU);
          ctx.stroke();
          ctx.setLineDash([]);
          const hx = f.x - 220 * (1 - k), hy = f.y - 520 * (1 - k);
          ctx.globalCompositeOperation = 'lighter';
          const gr = ctx.createRadialGradient(hx, hy, 0, hx, hy, 40);
          gr.addColorStop(0, 'rgba(255,255,220,1)');
          gr.addColorStop(0.4, rgba(f.color, 0.9));
          gr.addColorStop(1, rgba(f.color, 0));
          ctx.fillStyle = gr;
          ctx.beginPath();
          ctx.arc(hx, hy, 40, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = rgba(f.color, 0.5);
          ctx.lineWidth = 18;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(hx, hy);
          ctx.lineTo(hx - 60, hy - 140);
          ctx.stroke();
          ctx.globalCompositeOperation = 'source-over';
          if (Math.random() < 0.8) this.g.particles.burst(hx, hy, 1, { color: ['#ffcf6a', '#ff5a1f'], speed: 30, life: 0.5, size: 6, additive: true });
          break;
        }
        case 'farrow': {
          const hx = f.x + f.ox * (1 - k), hy = f.y - 260 * (1 - k);
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = `rgba(190,255,225,${0.9})`;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(hx, hy);
          ctx.lineTo(hx - f.ox * 0.3, hy - 34);
          ctx.stroke();
          ctx.globalCompositeOperation = 'source-over';
          break;
        }
        case 'pierce': {
          ctx.globalCompositeOperation = 'lighter';
          ctx.lineCap = 'round';
          const ex = f.x1 + (f.x2 - f.x1) * Math.min(1, k * 3), ey = f.y1 + (f.y2 - f.y1) * Math.min(1, k * 3);
          for (const [w, a] of [[16, 0.2], [7, 0.55], [2.5, 1]]) {
            ctx.strokeStyle = rgba(f.color, a * (1 - k));
            ctx.lineWidth = w;
            ctx.beginPath();
            ctx.moveTo(f.x1, f.y1);
            ctx.lineTo(ex, ey);
            ctx.stroke();
          }
          ctx.globalCompositeOperation = 'source-over';
          break;
        }
        case 'quake': {
          ctx.strokeStyle = `rgba(60,40,25,${0.7 * (1 - k)})`;
          ctx.lineWidth = 3;
          for (const c of f.cracks) {
            const l = f.r * c.l * Math.min(1, k * 4);
            ctx.beginPath();
            ctx.moveTo(f.x, f.y);
            ctx.lineTo(f.x + Math.cos(c.a) * l * 0.5 + 6, f.y + Math.sin(c.a) * l * 0.36);
            ctx.lineTo(f.x + Math.cos(c.a) * l, f.y + Math.sin(c.a) * l * 0.72);
            ctx.stroke();
          }
          ctx.strokeStyle = `rgba(255,220,160,${0.6 * (1 - k)})`;
          ctx.lineWidth = 6 * (1 - k);
          ctx.beginPath();
          ctx.ellipse(f.x, f.y, f.r * easeOutCubic(k), f.r * 0.72 * easeOutCubic(k), 0, 0, TAU);
          ctx.stroke();
          break;
        }
        case 'slash': {
          ctx.globalCompositeOperation = 'lighter';
          const r = f.big ? 34 : 24;
          ctx.strokeStyle = rgba(f.color, 1 - k);
          ctx.lineWidth = (f.big ? 7 : 4) * (1 - k);
          ctx.lineCap = 'round';
          ctx.beginPath();
          const a0 = f.dir > 0 ? -2.2 : -0.9;
          ctx.arc(f.x - f.dir * 6, f.y - 10, r, a0 + k * 1.5 * f.dir, a0 + 1.6 * f.dir + k * 1.5 * f.dir, f.dir < 0);
          ctx.stroke();
          ctx.globalCompositeOperation = 'source-over';
          break;
        }
        case 'streak': {
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = rgba(f.color, 1 - k);
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(f.x1, f.y1);
          ctx.lineTo(f.x2, f.y2);
          ctx.stroke();
          ctx.globalCompositeOperation = 'source-over';
          break;
        }
        case 'breath': {
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = `rgba(200,90,255,${0.5 * (1 - k)})`;
          ctx.lineWidth = 26 * (1 - k * 0.5);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(f.x1, f.y1);
          ctx.lineTo(f.x2, f.y2);
          ctx.stroke();
          ctx.globalCompositeOperation = 'source-over';
          break;
        }
        case 'levelup': {
          const h = f.target;
          ctx.globalCompositeOperation = 'lighter';
          const a = Math.sin(k * Math.PI);
          const gr = ctx.createLinearGradient(h.x, h.y - 120, h.x, h.y);
          gr.addColorStop(0, 'rgba(255,230,120,0)');
          gr.addColorStop(1, `rgba(255,230,120,${0.55 * a})`);
          ctx.fillStyle = gr;
          ctx.fillRect(h.x - 22, h.y - 120, 44, 120);
          ctx.strokeStyle = `rgba(255,230,120,${a})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(h.x, h.y, 26 + k * 20, (26 + k * 20) * 0.6, 0, 0, TAU);
          ctx.stroke();
          ctx.globalCompositeOperation = 'source-over';
          if (Math.random() < 0.5) this.g.particles.burst(h.x + rand(-18, 18), h.y, 1, { color: ['#fff3a0', '#ffd24a'], speed: 10, vy: -90, life: 0.8, size: 3, additive: true, drag: 0 });
          break;
        }
      }
    }
  }

  drawTexts(ctx) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const t of this.texts) {
      const k = t.t / t.dur;
      const s = t.size * (k < 0.15 ? 0.6 + (k / 0.15) * 0.5 * t.pop + 0.4 : 1);
      ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
      ctx.font = `900 ${Math.round(s)}px system-ui, -apple-system, "PingFang SC", sans-serif`;
      ctx.lineWidth = Math.max(3, s / 5);
      ctx.strokeStyle = 'rgba(20,10,5,0.85)';
      ctx.strokeText(t.str, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.str, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }
}
