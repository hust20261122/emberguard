// 轻量粒子系统
import { rand, TAU } from '../util.js';

const MAX = 700;

export class Particles {
  constructor() {
    this.list = [];
    this.lowFx = false;
  }

  burst(x, y, n, o = {}) {
    if (this.lowFx) n = Math.ceil(n / 2);
    const colors = Array.isArray(o.color) ? o.color : [o.color || '#ffffff'];
    for (let i = 0; i < n; i++) {
      if (this.list.length >= MAX) this.list.shift();
      const a = o.angle !== undefined ? o.angle + rand(-(o.spread ?? TAU) / 2, (o.spread ?? TAU) / 2) : rand(0, TAU);
      const sp = (o.speed ?? 80) * rand(0.35, 1);
      const life = (o.life ?? 0.6) * rand(0.6, 1.1);
      this.list.push({
        x: x + rand(-(o.jitter || 0), o.jitter || 0),
        y: y + rand(-(o.jitter || 0), o.jitter || 0),
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp + (o.vy || 0),
        life, max: life,
        size: (o.size ?? 3) * rand(0.6, 1.3),
        color: colors[(Math.random() * colors.length) | 0],
        g: o.gravity ?? 0,
        drag: o.drag ?? 1.8,
        add: !!o.additive,
        shape: o.shape || 'circle',
        rot: rand(0, TAU),
        vr: rand(-6, 6),
      });
    }
  }

  update(dt) {
    const L = this.list;
    let w = 0;
    for (let i = 0; i < L.length; i++) {
      const p = L[i];
      p.life -= dt;
      if (p.life <= 0) continue;
      const dr = Math.max(0, 1 - p.drag * dt);
      p.vx *= dr;
      p.vy = p.vy * dr + p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      L[w++] = p;
    }
    L.length = w;
  }

  draw(ctx, additive) {
    ctx.globalCompositeOperation = additive ? 'lighter' : 'source-over';
    for (const p of this.list) {
      if (p.add !== additive) continue;
      const k = p.life / p.max;
      ctx.globalAlpha = Math.min(1, k * 1.6);
      ctx.fillStyle = p.color;
      if (p.shape === 'smoke') {
        const s = p.size * (1 + (1 - k) * 2);
        ctx.globalAlpha = k * 0.35;
        ctx.beginPath();
        ctx.arc(p.x, p.y, s, 0, TAU);
        ctx.fill();
      } else if (p.shape === 'square') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        ctx.restore();
      } else if (p.shape === 'spark') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size * 0.5;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.05, p.y - p.vy * 0.05);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.4 + k * 0.6), 0, TAU);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
}
