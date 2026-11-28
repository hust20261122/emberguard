// 程序化矢量美术：敌人、防御塔、英雄、召唤物、核心
import { TAU, hexToRgb, rgba, shade, clamp } from '../util.js';

// ---------- 颜色工具 ----------
function mix(hex, hex2, t) {
  if (t <= 0) return hex;
  const a = hexToRgb(hex), b = hexToRgb(hex2);
  return `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)})`;
}
let FL = 0; // 当前受击闪白强度
let TINT = null; // 冰冻色调
const C = (hex) => {
  let c = hex;
  if (TINT) c = mix(hex, TINT, 0.55);
  if (FL > 0) c = FL >= 1 ? '#ffffff' : mix(TINT ? '#bfefff' : hex, '#ffffff', FL);
  return c;
};

function ellipse(ctx, x, y, rx, ry, fill, stroke, lw = 1.5) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}
function circle(ctx, x, y, r, fill, stroke, lw) { ellipse(ctx, x, y, r, r, fill, stroke, lw); }
function radial(ctx, x, y, r, c0, c1, ox = -0.35, oy = -0.4) {
  const g = ctx.createRadialGradient(x + r * ox, y + r * oy, r * 0.1, x, y, r);
  g.addColorStop(0, c0);
  g.addColorStop(1, c1);
  return g;
}
export function shadow(ctx, x, y, rx, a = 0.32) {
  ctx.fillStyle = `rgba(0,0,0,${a})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, rx * 0.42, 0, 0, TAU);
  ctx.fill();
}
// 预渲染的光晕贴图（避免每帧创建渐变，手机上更省电）
const _glowCache = new Map();
export function glowSprite(color) {
  let c = _glowCache.get(color);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, rgba(color, 1));
    gr.addColorStop(0.4, rgba(color, 0.45));
    gr.addColorStop(1, rgba(color, 0));
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    _glowCache.set(color, c);
  }
  return c;
}
export function glow(ctx, x, y, r, color, a = 0.6) {
  if (a <= 0 || r <= 0) return;
  const pa = ctx.globalAlpha;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = pa * Math.min(1, a);
  ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = pa;
  ctx.globalCompositeOperation = 'source-over';
}
function eyes(ctx, x, y, gap, r, color, pupil = true) {
  circle(ctx, x - gap, y, r, color);
  circle(ctx, x + gap, y, r, color);
  if (pupil) {
    circle(ctx, x - gap + r * 0.25, y, r * 0.45, '#1a0d10');
    circle(ctx, x + gap + r * 0.25, y, r * 0.45, '#1a0d10');
  }
}
function glowEyes(ctx, x, y, gap, r, color) {
  ctx.globalCompositeOperation = 'lighter';
  circle(ctx, x - gap, y, r * 2.2, rgba(color, 0.25));
  circle(ctx, x + gap, y, r * 2.2, rgba(color, 0.25));
  ctx.globalCompositeOperation = 'source-over';
  circle(ctx, x - gap, y, r, color);
  circle(ctx, x + gap, y, r, color);
}

// ======================= 敌人 =======================
const ENEMY_DRAW = {
  imp(ctx, e, t, r) {
    const bob = Math.abs(Math.sin(t * 9)) * 2.5;
    const step = Math.sin(t * 9);
    ellipse(ctx, -5, -2 + step * 1.5, 4, 3, C('#3a1020'));
    ellipse(ctx, 5, -2 - step * 1.5, 4, 3, C('#3a1020'));
    // 尾巴
    ctx.strokeStyle = C('#8a2030'); ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-r * 0.7, -r * 0.6 - bob); ctx.quadraticCurveTo(-r * 1.6, -r * 0.9 - bob, -r * 1.4, -r * 1.6 - bob + Math.sin(t * 5) * 3); ctx.stroke();
    const y = -r - bob;
    ellipse(ctx, 0, y, r, r * 1.02, radial(ctx, 0, y, r, C('#ff7a8a'), C('#9a1f3a')));
    // 角
    ctx.fillStyle = C('#2a0a14');
    ctx.beginPath(); ctx.moveTo(-r * 0.6, y - r * 0.6); ctx.lineTo(-r * 0.9, y - r * 1.4); ctx.lineTo(-r * 0.25, y - r * 0.85); ctx.fill();
    ctx.beginPath(); ctx.moveTo(r * 0.6, y - r * 0.6); ctx.lineTo(r * 0.9, y - r * 1.4); ctx.lineTo(r * 0.25, y - r * 0.85); ctx.fill();
    eyes(ctx, r * 0.25, y - r * 0.15, r * 0.36, r * 0.27, C('#ffe14a'));
    ctx.strokeStyle = '#2a0a14'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(r * 0.25, y + r * 0.25, r * 0.3, 0.2, Math.PI - 0.2); ctx.stroke();
  },
  wolf(ctx, e, t, r) {
    const run = t * 14;
    ctx.strokeStyle = C('#1f2640'); ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const lx = (i < 2 ? r * 0.7 : -r * 0.7) + (i % 2 ? 3 : -3);
      const ph = Math.sin(run + i * 1.6) * 5;
      ctx.beginPath(); ctx.moveTo(lx, -r * 0.6); ctx.lineTo(lx + ph, -1); ctx.stroke();
    }
    // 尾巴
    ctx.strokeStyle = C('#3a4670'); ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-r * 1.2, -r * 1.0); ctx.quadraticCurveTo(-r * 2.0, -r * 1.1 + Math.sin(run) * 3, -r * 2.1, -r * 1.7); ctx.stroke();
    const y = -r * 1.05 + Math.sin(run * 2) * 1.2;
    ellipse(ctx, 0, y, r * 1.4, r * 0.72, radial(ctx, 0, y, r * 1.4, C('#7c8cc8'), C('#2a3358')));
    // 头
    const hx = r * 1.25, hy = y - r * 0.45;
    ellipse(ctx, hx, hy, r * 0.62, r * 0.55, C('#4a5a8a'));
    ellipse(ctx, hx + r * 0.55, hy + r * 0.15, r * 0.42, r * 0.26, C('#3a4670'));
    ctx.fillStyle = C('#2a3358');
    ctx.beginPath(); ctx.moveTo(hx - r * 0.35, hy - r * 0.3); ctx.lineTo(hx - r * 0.2, hy - r * 1.0); ctx.lineTo(hx + r * 0.05, hy - r * 0.4); ctx.fill();
    ctx.beginPath(); ctx.moveTo(hx + r * 0.05, hy - r * 0.35); ctx.lineTo(hx + r * 0.25, hy - r * 0.95); ctx.lineTo(hx + r * 0.4, hy - r * 0.3); ctx.fill();
    glowEyes(ctx, hx + r * 0.2, hy - r * 0.05, r * 0.16, r * 0.11, '#7ff3ff');
  },
  brute(ctx, e, t, r) {
    const step = Math.sin(t * 5);
    ellipse(ctx, -r * 0.4, -3 + step * 2, r * 0.32, r * 0.2, C('#3a4a2a'));
    ellipse(ctx, r * 0.4, -3 - step * 2, r * 0.32, r * 0.2, C('#3a4a2a'));
    const y = -r * 1.0 - Math.abs(step) * 1.5;
    // 棍棒
    const swing = e.atkAnim > 0 ? Math.sin((e.atkAnim / 0.25) * Math.PI) * 1.2 : 0;
    ctx.save(); ctx.translate(r * 0.85, y); ctx.rotate(-0.5 + swing);
    ctx.fillStyle = C('#6b4a2a'); ctx.fillRect(-3, -r * 1.3, 6, r * 1.3);
    ellipse(ctx, 0, -r * 1.35, r * 0.32, r * 0.4, C('#7d5a36'));
    ctx.fillStyle = C('#cfc6b0');
    for (let i = 0; i < 4; i++) { ctx.fillRect(-r * 0.4 + i * r * 0.22, -r * 1.55 + (i % 2) * 6, 3, 3); }
    ctx.restore();
    ellipse(ctx, 0, y, r * 1.0, r * 0.92, radial(ctx, 0, y, r, C('#a8c47a'), C('#4a6a32')));
    ellipse(ctx, 0, y + r * 0.35, r * 0.7, r * 0.4, C('#7a5a36'));
    ellipse(ctx, -r * 0.9, y + 2, r * 0.32, r * 0.42, C('#7a9a5a'));
    const hy = y - r * 0.75;
    ellipse(ctx, r * 0.05, hy, r * 0.5, r * 0.42, C('#8aa860'));
    glowEyes(ctx, r * 0.15, hy - 2, r * 0.18, r * 0.09, '#ff4a2a');
    ctx.fillStyle = C('#fff6e0');
    ctx.beginPath(); ctx.moveTo(-r * 0.12, hy + r * 0.2); ctx.lineTo(-r * 0.08, hy - r * 0.08); ctx.lineTo(-r * 0.0, hy + r * 0.2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(r * 0.3, hy + r * 0.2); ctx.lineTo(r * 0.34, hy - r * 0.08); ctx.lineTo(r * 0.42, hy + r * 0.2); ctx.fill();
  },
  shell(ctx, e, t, r) {
    const run = t * 10;
    ctx.strokeStyle = C('#1c2a2c'); ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const lx = -r * 0.6 + i * r * 0.6;
      const ph = Math.sin(run + i * 2) * 3;
      ctx.beginPath(); ctx.moveTo(lx, -r * 0.5); ctx.lineTo(lx + ph - 4, 0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(lx, -r * 0.5); ctx.lineTo(lx - ph + 4, -1); ctx.stroke();
    }
    const y = -r * 0.85;
    // 头
    ellipse(ctx, r * 1.0, y + 2, r * 0.42, r * 0.36, C('#22363a'));
    ctx.strokeStyle = C('#cfe8e0'); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(r * 1.3, y); ctx.quadraticCurveTo(r * 1.7, y - 2, r * 1.6, y + 6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(r * 1.3, y + 5); ctx.quadraticCurveTo(r * 1.7, y + 8, r * 1.5, y + 12); ctx.stroke();
    glowEyes(ctx, r * 1.12, y - 1, r * 0.14, r * 0.08, '#ffb04a');
    // 甲壳
    ellipse(ctx, 0, y, r * 1.15, r * 0.85, radial(ctx, 0, y, r * 1.15, C('#8fe0d8'), C('#1f4a50')));
    ctx.strokeStyle = C('#163438'); ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(0, y - r * 0.85); ctx.lineTo(0, y + r * 0.85); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, y, r * 0.75, r * 0.55, 0, 0, TAU); ctx.stroke();
    ctx.globalAlpha = 0.5;
    ellipse(ctx, -r * 0.35, y - r * 0.4, r * 0.35, r * 0.18, '#ffffff');
    ctx.globalAlpha = 1;
  },
  wraith(ctx, e, t, r) {
    const fy = -r * 1.5 - Math.sin(t * 3) * 4;
    glow(ctx, 0, fy, r * 2.2, '#9b7bd8', 0.35);
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = radial(ctx, 0, fy, r * 1.4, C('#e8dcff'), C('#5a3a9a'));
    ctx.beginPath();
    ctx.moveTo(-r, fy);
    ctx.arc(0, fy, r, Math.PI, 0);
    const w = Math.sin(t * 6) * 3;
    ctx.quadraticCurveTo(r * 0.9, fy + r * 1.1, r * 0.5 + w, fy + r * 1.6);
    ctx.quadraticCurveTo(r * 0.2, fy + r * 1.0, -r * 0.1 - w, fy + r * 1.7);
    ctx.quadraticCurveTo(-r * 0.4, fy + r * 1.1, -r * 0.8 + w, fy + r * 1.5);
    ctx.quadraticCurveTo(-r * 1.05, fy + r * 0.8, -r, fy);
    ctx.fill();
    ctx.globalAlpha = 1;
    ellipse(ctx, -r * 0.05, fy - r * 0.05, r * 0.22, r * 0.3, '#1a0a2a');
    ellipse(ctx, r * 0.45, fy - r * 0.05, r * 0.22, r * 0.3, '#1a0a2a');
    glowEyes(ctx, r * 0.2, fy - r * 0.05, r * 0.25, r * 0.08, '#f0e0ff');
  },
  bat(ctx, e, t, r) {
    const flap = Math.sin(t * 20);
    const y = 0;
    ctx.fillStyle = C('#4a2a6a');
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * r * 0.3, y);
      ctx.quadraticCurveTo(s * r * 1.3, y - r * (0.6 + flap * 0.9), s * r * 2.1, y - r * (0.2 + flap * 0.6));
      ctx.quadraticCurveTo(s * r * 1.5, y + r * 0.1, s * r * 1.2, y + r * 0.4);
      ctx.quadraticCurveTo(s * r * 0.8, y + r * 0.2, s * r * 0.3, y + r * 0.3);
      ctx.fill();
    }
    ellipse(ctx, 0, y, r * 0.6, r * 0.7, radial(ctx, 0, y, r * 0.7, C('#a070d0'), C('#3a1a5a')));
    ctx.fillStyle = C('#3a1a5a');
    ctx.beginPath(); ctx.moveTo(-r * 0.4, y - r * 0.4); ctx.lineTo(-r * 0.3, y - r * 1.0); ctx.lineTo(-r * 0.05, y - r * 0.5); ctx.fill();
    ctx.beginPath(); ctx.moveTo(r * 0.4, y - r * 0.4); ctx.lineTo(r * 0.3, y - r * 1.0); ctx.lineTo(r * 0.05, y - r * 0.5); ctx.fill();
    glowEyes(ctx, 0, y - r * 0.1, r * 0.22, r * 0.1, '#ff3a5a');
  },
  shaman(ctx, e, t, r) {
    const bob = Math.sin(t * 4) * 1.5;
    const y = -r * 1.1 + bob;
    // 法杖
    ctx.strokeStyle = C('#5a3a1a'); ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(r * 0.9, -2); ctx.lineTo(r * 1.0, y - r * 1.3); ctx.stroke();
    const pulse = 0.6 + Math.sin(t * 5) * 0.3;
    glow(ctx, r * 1.0, y - r * 1.45, r * 1.1, '#5dff8a', pulse * 0.7);
    circle(ctx, r * 1.0, y - r * 1.45, r * 0.3, C('#b8ffcc'));
    // 长袍
    ctx.fillStyle = radial(ctx, 0, y, r * 1.3, C('#5ac27a'), C('#1e4a2a'));
    ctx.beginPath();
    ctx.moveTo(-r * 0.9, 0); ctx.quadraticCurveTo(-r * 0.8, y - r * 0.2, -r * 0.45, y - r * 0.6);
    ctx.quadraticCurveTo(0, y - r * 1.4, r * 0.45, y - r * 0.6);
    ctx.quadraticCurveTo(r * 0.8, y - r * 0.2, r * 0.9, 0);
    ctx.closePath(); ctx.fill();
    ellipse(ctx, 0.5, y - r * 0.5, r * 0.4, r * 0.34, '#0e1a10');
    glowEyes(ctx, r * 0.1, y - r * 0.5, r * 0.15, r * 0.08, '#8affb0');
    ctx.fillStyle = C('#d8c070');
    ctx.fillRect(-r * 0.7, y + r * 0.35, r * 1.4, 2.5);
  },
  slime(ctx, e, t, r) {
    const sq = Math.sin(t * 6);
    const rx = r * (1 + sq * 0.12), ry = r * (0.85 - sq * 0.12);
    const y = -ry;
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = radial(ctx, 0, y, r * 1.1, C('#c8ff9a'), C('#2f8a2a'));
    ctx.beginPath();
    ctx.moveTo(-rx, 0);
    ctx.quadraticCurveTo(-rx * 1.05, y - ry * 0.9, 0, y - ry);
    ctx.quadraticCurveTo(rx * 1.05, y - ry * 0.9, rx, 0);
    ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
    ellipse(ctx, -rx * 0.1, y * 0.6, rx * 0.35, ry * 0.3, rgba('#1f5a1a', 0.5));
    ellipse(ctx, -rx * 0.35, y - ry * 0.45, rx * 0.25, ry * 0.15, 'rgba(255,255,255,0.6)');
    eyes(ctx, rx * 0.25, y * 0.9, r * 0.28, r * 0.17, C('#ffffff'));
  },
  shield(ctx, e, t, r) {
    const step = Math.sin(t * 6);
    ellipse(ctx, -r * 0.35, -2 + step * 1.5, r * 0.28, r * 0.18, C('#2a3448'));
    ellipse(ctx, r * 0.35, -2 - step * 1.5, r * 0.28, r * 0.18, C('#2a3448'));
    const y = -r * 1.05;
    ellipse(ctx, -r * 0.1, y, r * 0.85, r * 0.9, radial(ctx, 0, y, r, C('#a8c0e0'), C('#34486a')));
    // 头盔
    const hy = y - r * 0.85;
    ellipse(ctx, -r * 0.05, hy, r * 0.48, r * 0.46, radial(ctx, 0, hy, r * 0.5, C('#d8e4f4'), C('#4a5e80')));
    ctx.fillStyle = '#0e1420'; ctx.fillRect(r * 0.0, hy - 2, r * 0.42, 4);
    glowEyes(ctx, r * 0.22, hy, r * 0.1, r * 0.06, '#7ff3ff');
    // 塔盾
    ctx.save(); ctx.translate(r * 0.75, y + 2);
    ctx.fillStyle = radial(ctx, 0, 0, r * 1.1, C('#c8d8ec'), C('#3e5478'));
    ctx.beginPath();
    ctx.moveTo(-r * 0.35, -r * 0.95); ctx.lineTo(r * 0.35, -r * 0.95); ctx.lineTo(r * 0.38, r * 0.55);
    ctx.quadraticCurveTo(0, r * 1.15, -r * 0.38, r * 0.55); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = C('#e8c860'); ctx.lineWidth = 2; ctx.stroke();
    circle(ctx, 0, -r * 0.1, r * 0.18, C('#e8c860'));
    ctx.restore();
  },
  stalker(ctx, e, t, r) {
    const y = -r * 1.15;
    for (let k = 2; k >= 0; k--) {
      ctx.globalAlpha = k === 0 ? 0.95 : 0.18;
      const ox = -k * 7;
      ctx.fillStyle = k === 0 ? radial(ctx, ox, y, r * 1.2, C('#e08cff'), C('#3a1050')) : '#c86bff';
      ctx.beginPath();
      ctx.moveTo(ox - r * 0.55, 0);
      ctx.quadraticCurveTo(ox - r * 0.7, y, ox - r * 0.2, y - r * 0.9);
      ctx.quadraticCurveTo(ox + r * 0.3, y - r * 1.3, ox + r * 0.5, y - r * 0.6);
      ctx.quadraticCurveTo(ox + r * 0.75, y, ox + r * 0.55, 0);
      ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
    glowEyes(ctx, r * 0.18, y - r * 0.55, r * 0.14, r * 0.07, '#ffffff');
    ctx.strokeStyle = C('#e8e8f8'); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(r * 0.5, y + r * 0.2); ctx.lineTo(r * 1.3, y - r * 0.2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-r * 0.4, y + r * 0.3); ctx.lineTo(-r * 1.1, y + r * 0.1); ctx.stroke();
  },
  wyvern(ctx, e, t, r) {
    const flap = Math.sin(t * 8);
    ctx.fillStyle = C('#a84a1f');
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * r * 0.2, -r * 0.2);
      ctx.quadraticCurveTo(s * r * 1.2, -r * (1.1 + flap * 0.8), s * r * 2.2, -r * (0.5 + flap * 0.7));
      ctx.lineTo(s * r * 1.6, r * 0.1);
      ctx.lineTo(s * r * 1.2, -r * 0.05);
      ctx.lineTo(s * r * 0.8, r * 0.3);
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = C('#c8642a'); ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-r * 0.6, r * 0.1); ctx.quadraticCurveTo(-r * 1.4, r * 0.5, -r * 1.6, r * 0.1 + Math.sin(t * 4) * 4); ctx.stroke();
    ellipse(ctx, 0, 0, r * 0.8, r * 0.5, radial(ctx, 0, 0, r * 0.8, C('#ffb26a'), C('#8a3a14')));
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(r * 0.5, -r * 0.1); ctx.quadraticCurveTo(r * 0.9, -r * 0.6, r * 1.05, -r * 0.7); ctx.stroke();
    ellipse(ctx, r * 1.15, -r * 0.75, r * 0.38, r * 0.26, C('#e0783a'));
    glowEyes(ctx, r * 1.28, -r * 0.82, r * 0.08, r * 0.06, '#fff27a');
  },
  // ----- 首领 -----
  chief(ctx, e, t, r) {
    if (e.raged) glow(ctx, 0, -r, r * 2.2, '#ff3b3b', 0.4 + Math.sin(t * 10) * 0.15);
    ENEMY_DRAW.brute(ctx, e, t, r);
    const hy = -r * 1.0 - r * 0.75 - 4;
    ctx.fillStyle = C('#e8c050');
    ctx.beginPath();
    ctx.moveTo(-r * 0.4, hy - r * 0.25); ctx.lineTo(-r * 0.35, hy - r * 0.65); ctx.lineTo(-r * 0.15, hy - r * 0.4);
    ctx.lineTo(r * 0.05, hy - r * 0.75); ctx.lineTo(r * 0.25, hy - r * 0.4); ctx.lineTo(r * 0.45, hy - r * 0.65); ctx.lineTo(r * 0.5, hy - r * 0.25);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = C('#a02020');
    ctx.beginPath(); ctx.moveTo(-r * 0.8, -r * 1.5); ctx.quadraticCurveTo(-r * 1.4, -r * 0.6, -r * 1.1, -r * 0.1 + Math.sin(t * 3) * 3); ctx.lineTo(-r * 0.5, -r * 0.6); ctx.fill();
  },
  colossus(ctx, e, t, r) {
    const step = Math.sin(t * 3);
    const y = -r * 1.0 - Math.abs(step) * 2;
    const rock = (x, yy, rr, c) => {
      ctx.fillStyle = radial(ctx, x, yy, rr, C(shade(c, 0.25)), C(shade(c, -0.35)));
      ctx.beginPath();
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU + 0.3;
        const k = 0.82 + ((i * 37) % 10) / 50;
        ctx.lineTo(x + Math.cos(a) * rr * k, yy + Math.sin(a) * rr * k);
      }
      ctx.closePath(); ctx.fill();
    };
    rock(-r * 0.5, -r * 0.2 + step * 2, r * 0.38, '#7a7268');
    rock(r * 0.5, -r * 0.2 - step * 2, r * 0.38, '#7a7268');
    rock(-r * 1.0, y + r * 0.1, r * 0.45, '#8d8478');
    rock(0, y, r * 0.95, '#9a9184');
    rock(r * 1.0, y + r * 0.1 - (e.atkAnim > 0 ? 8 : 0), r * 0.48, '#8d8478');
    rock(0, y - r * 0.95, r * 0.45, '#a59c8e');
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(255,140,40,${0.7 + Math.sin(t * 4) * 0.25})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-r * 0.4, y - r * 0.3); ctx.lineTo(-r * 0.1, y + r * 0.1); ctx.lineTo(r * 0.3, y - r * 0.15); ctx.lineTo(r * 0.5, y + r * 0.4); ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    glowEyes(ctx, r * 0.1, y - r * 1.0, r * 0.16, r * 0.08, '#ffb040');
    ctx.fillStyle = '#5a8a3a';
    ellipse(ctx, -r * 0.35, y - r * 0.65, r * 0.3, r * 0.1, C('#5a8a3a'));
  },
  warlock(ctx, e, t, r) {
    const fy = -r * 1.2 - Math.sin(t * 2) * 4;
    for (let i = 0; i < 3; i++) {
      const a = t * 1.8 + (i * TAU) / 3;
      const ox = Math.cos(a) * r * 1.4, oy = fy - r * 0.6 + Math.sin(a) * r * 0.5;
      glow(ctx, ox, oy, r * 0.5, '#a970ff', 0.6);
      circle(ctx, ox, oy, r * 0.14, '#e8d8ff');
    }
    ctx.fillStyle = radial(ctx, 0, fy, r * 1.6, C('#8a5ad8'), C('#1e0a3a'));
    ctx.beginPath();
    ctx.moveTo(-r * 1.0, 0); ctx.quadraticCurveTo(-r * 1.0, fy, -r * 0.55, fy - r * 0.8);
    ctx.quadraticCurveTo(0, fy - r * 1.8, r * 0.55, fy - r * 0.8);
    ctx.quadraticCurveTo(r * 1.0, fy, r * 1.0, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = C('#e8c050'); ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(0, fy - r * 0.6); ctx.lineTo(0, -2); ctx.stroke();
    ellipse(ctx, 0, fy - r * 0.75, r * 0.42, r * 0.36, '#0a0414');
    glowEyes(ctx, r * 0.1, fy - r * 0.75, r * 0.16, r * 0.08, '#ff6bf0');
    if (e.shieldT > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(180,120,255,${0.5 + Math.sin(t * 20) * 0.2})`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, fy, r * 1.5, r * 1.7, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = 'rgba(160,100,255,0.12)'; ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
  },
  dragon(ctx, e, t, r) {
    const flap = Math.sin(t * 4);
    glow(ctx, 0, 0, r * 2.5, '#c86bff', 0.25);
    ctx.fillStyle = C('#3a1a5a');
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * r * 0.3, -r * 0.3);
      ctx.quadraticCurveTo(s * r * 1.4, -r * (1.4 + flap * 0.7), s * r * 2.6, -r * (0.8 + flap * 0.8));
      ctx.lineTo(s * r * 2.2, -r * 0.1);
      ctx.lineTo(s * r * 1.7, -r * 0.3);
      ctx.lineTo(s * r * 1.4, r * 0.25);
      ctx.lineTo(s * r * 1.0, r * 0.05);
      ctx.lineTo(s * r * 0.6, r * 0.4);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = rgba('#ff6bf0', 0.5); ctx.lineWidth = 1.5; ctx.stroke();
    }
    ctx.strokeStyle = C('#4a2470'); ctx.lineWidth = 10; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-r * 0.7, r * 0.2); ctx.quadraticCurveTo(-r * 1.5, r * 0.8, -r * 1.9, r * 0.3 + Math.sin(t * 3) * 6); ctx.stroke();
    ellipse(ctx, 0, 0, r * 0.95, r * 0.6, radial(ctx, 0, 0, r, C('#8a4ad8'), C('#1e0a3a')));
    ctx.lineWidth = 12;
    ctx.beginPath(); ctx.moveTo(r * 0.6, -r * 0.2); ctx.quadraticCurveTo(r * 1.0, -r * 0.8, r * 1.2, -r * 0.85); ctx.stroke();
    ellipse(ctx, r * 1.3, -r * 0.9, r * 0.45, r * 0.3, C('#5a2a8a'));
    ctx.fillStyle = C('#e8d8ff');
    ctx.beginPath(); ctx.moveTo(r * 1.1, -r * 1.1); ctx.lineTo(r * 0.9, -r * 1.5); ctx.lineTo(r * 1.25, -r * 1.15); ctx.fill();
    glowEyes(ctx, r * 1.45, -r * 0.97, r * 0.1, r * 0.07, '#ff6bf0');
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(255,107,240,${0.5 + Math.sin(t * 6) * 0.3})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-r * 0.5, 0); ctx.lineTo(r * 0.5, -r * 0.1); ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
  },
};
ENEMY_DRAW.slimelet = ENEMY_DRAW.slime;

const ES = 1.3; // 敌人显示放大（手机上更清晰）
const easeBack = (k) => 1 + 2.70158 * Math.pow(k - 1, 3) + 1.70158 * Math.pow(k - 1, 2);
// dying: 0..1 死亡消散进度（由特效层调用）
export function drawEnemy(ctx, e, t, dying = 0) {
  let S = e.boss ? 1.1 : ES;
  if (!dying && e.age !== undefined && e.age < 0.28) S *= Math.max(0.05, easeBack(e.age / 0.28));
  const r = e.r * S;
  const fly = e.flying ? 30 + Math.sin(e.anim * 2.5) * 4 : 0;
  const pa = ctx.globalAlpha;
  if (dying) ctx.globalAlpha = pa * (1 - dying);
  shadow(ctx, e.x, e.y, r * (e.flying ? 0.9 : 1.1), e.flying ? 0.2 : 0.3);
  // 状态光圈
  if (!dying && e.slowT > 0 && e.freezeT <= 0) {
    ctx.strokeStyle = 'rgba(140,220,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(e.x, e.y, r * 1.1, r * 0.45, 0, 0, TAU); ctx.stroke();
  }
  ctx.save();
  ctx.translate(e.x, e.y - fly);
  let sx = S, sy = S;
  if (dying) { sx *= 1 + dying * 0.45; sy *= 1 - dying * 0.55; }
  else if (e.hitFlash > 0) { const k = e.hitFlash / 0.08; sx *= 1 + 0.1 * k; sy *= 1 - 0.08 * k; }
  ctx.scale(e.facing < 0 ? -sx : sx, sy);
  FL = dying ? 1 - dying * 0.4 : e.hitFlash > 0 ? (e.hitFlash / 0.08) * 0.75 : 0;
  TINT = !dying && e.freezeT > 0 ? '#bfefff' : null;
  const anim = dying || e.isDisabled() ? 0 : e.anim;
  (ENEMY_DRAW[e.type] || ENEMY_DRAW.imp)(ctx, e, anim, e.r);
  FL = 0; TINT = null;
  ctx.restore();
  ctx.globalAlpha = pa;
  if (dying) return;
  if (e.freezeT > 0) {
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = '#d8f6ff';
    ctx.beginPath();
    ctx.moveTo(e.x - r * 1.1, e.y - fly);
    ctx.lineTo(e.x - r * 0.9, e.y - fly - r * 2.2);
    ctx.lineTo(e.x + r * 0.2, e.y - fly - r * 2.6);
    ctx.lineTo(e.x + r * 1.1, e.y - fly - r * 1.9);
    ctx.lineTo(e.x + r * 1.1, e.y - fly);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (e.stunT > 0) {
    const sy2 = e.y - fly - r * 2.4 - (e.boss ? r * 0.5 : 0);
    for (let i = 0; i < 3; i++) {
      const a = t * 6 + (i * TAU) / 3;
      drawStar(ctx, e.x + Math.cos(a) * r * 0.7, sy2 + Math.sin(a) * 3, 3.5, '#ffe14a');
    }
  }
  if (e.poison) {
    ctx.fillStyle = 'rgba(140,255,90,0.7)';
    const k = (t * 1.5 + e.id) % 1;
    circle(ctx, e.x + Math.sin(e.id) * r * 0.5, e.y - fly - r * (1 + k * 1.5), 2.5 * (1 - k));
  }
  if (e.burnT > 0) glow(ctx, e.x, e.y - fly - r * 0.6, r * 1.3, '#ff7a1f', 0.35 + Math.sin(t * 20) * 0.1);
  // 血条（带受伤残影）
  if (e.hp < e.maxHp && !e.boss) {
    const w = Math.max(22, r * 2), bx = e.x - w / 2, by = e.y - fly - r * 2.35 - (e.flying ? 4 : 0);
    ctx.fillStyle = 'rgba(10,5,10,0.75)';
    ctx.fillRect(bx - 1, by - 1, w + 2, 5);
    const k = clamp(e.hp / e.maxHp, 0, 1);
    const kt = clamp((e.hpTrail ?? e.hp) / e.maxHp, 0, 1);
    if (kt > k) { ctx.fillStyle = 'rgba(255,240,220,0.85)'; ctx.fillRect(bx + w * k, by, w * (kt - k), 3); }
    ctx.fillStyle = k > 0.5 ? '#6be35a' : k > 0.25 ? '#ffc94a' : '#ff5a4a';
    ctx.fillRect(bx, by, w * k, 3);
    if (e.armor > 6 || e.mr > 0.4) {
      ctx.fillStyle = e.armor > 6 ? '#c8d0dc' : '#c89bff';
      ctx.fillRect(bx, by + 3.2, w * k, 1);
    }
  }
}

function drawStar(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU - Math.PI / 2;
    const rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath(); ctx.fill();
}

// ======================= 防御塔 =======================
function stoneBase(ctx, w, lvl, accent) {
  // 圆柱底座
  const h = 10;
  ctx.fillStyle = '#4a4440';
  ctx.beginPath(); ctx.ellipse(0, 0, w, w * 0.5, 0, 0, Math.PI); ctx.lineTo(-w, -h); ctx.ellipse(0, -h, w, w * 0.5, 0, Math.PI, 0, true); ctx.closePath(); ctx.fill();
  ctx.fillStyle = radial(ctx, 0, -h, w, '#b8ad9e', '#6e655a', -0.2, -0.5);
  ctx.beginPath(); ctx.ellipse(0, -h, w, w * 0.5, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI;
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * w, Math.sin(a) * w * 0.5 - h); ctx.lineTo(Math.cos(a) * w, Math.sin(a) * w * 0.5); ctx.stroke();
  }
  if (lvl >= 3) {
    ctx.strokeStyle = accent || '#e8c050'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, -h, w - 1, w * 0.5 - 1, 0, 0, TAU); ctx.stroke();
  }
}

function prism(ctx, x, yTop, yBot, wTop, wBot, cLight, cDark) {
  // 塔身（梯形 + 左右明暗）
  ctx.fillStyle = cDark;
  ctx.beginPath(); ctx.moveTo(x - wBot, yBot); ctx.lineTo(x - wTop, yTop); ctx.lineTo(x, yTop); ctx.lineTo(x, yBot); ctx.closePath(); ctx.fill();
  ctx.fillStyle = cLight;
  ctx.beginPath(); ctx.moveTo(x, yBot); ctx.lineTo(x, yTop); ctx.lineTo(x + wTop, yTop); ctx.lineTo(x + wBot, yBot); ctx.closePath(); ctx.fill();
}

function bricks(ctx, yTop, yBot, wTop, wBot, color) {
  ctx.strokeStyle = color; ctx.lineWidth = 1;
  const rows = Math.floor((yBot - yTop) / 8);
  for (let i = 1; i < rows; i++) {
    const y = yTop + i * 8;
    const k = (y - yTop) / (yBot - yTop);
    const w = wTop + (wBot - wTop) * k;
    ctx.beginPath(); ctx.moveTo(-w, y); ctx.lineTo(w, y); ctx.stroke();
    const off = i % 2 ? 0 : w / 3;
    for (let x = -w + off; x < w; x += (w * 2) / 3) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 8); ctx.stroke(); }
  }
}

const TOWER_DRAW = {
  arrow(ctx, tw, t) {
    const L = tw.level, br = tw.branch, bl = tw.blevel;
    stoneBase(ctx, 28, L + bl, br === 'b' ? '#7fd0ff' : '#e8c050');
    const H = br === 'b' ? 72 : 44 + L * 6;
    const wood = L === 1 && !br;
    const cL = wood ? '#b8864e' : br === 'a' ? '#c89a62' : br === 'b' ? '#a8b4c4' : '#c8b89c';
    const cD = wood ? '#7a5430' : br === 'a' ? '#8a6238' : br === 'b' ? '#6a7688' : '#8a7c66';
    prism(ctx, 0, -10 - H, -10, 17, 21, cL, cD);
    if (!wood) bricks(ctx, -10 - H, -10, 17, 21, 'rgba(0,0,0,0.18)');
    else {
      ctx.strokeStyle = 'rgba(60,30,10,0.5)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-19, -14); ctx.lineTo(16, -6 - H); ctx.moveTo(19, -14); ctx.lineTo(-16, -6 - H); ctx.stroke();
    }
    const top = -10 - H;
    // 平台 + 城垛
    ellipse(ctx, 0, top, 22, 11, wood ? '#9a6e40' : '#b0a28a');
    ctx.fillStyle = wood ? '#6a4626' : '#857864';
    for (let i = 0; i < 7; i++) {
      const a = Math.PI + (i / 6) * Math.PI;
      ctx.fillRect(Math.cos(a) * 20 - 3, top + Math.sin(a) * 10 - 6, 6, 7);
    }
    // 旗帜
    if (L >= 2 || br) {
      ctx.strokeStyle = '#4a3a2a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-16, top); ctx.lineTo(-16, top - 30); ctx.stroke();
      ctx.fillStyle = br === 'b' ? '#3a8ad8' : br === 'a' ? '#d84a3a' : '#3aa85a';
      const w = Math.sin(t * 4) * 3;
      ctx.beginPath(); ctx.moveTo(-16, top - 30); ctx.quadraticCurveTo(-6, top - 28 + w, 0, top - 24 + w); ctx.lineTo(-16, top - 18); ctx.fill();
    }
    // 弩
    ctx.save();
    ctx.translate(0, top - 6);
    ctx.scale(1, 0.75);
    ctx.rotate(tw.angle);
    const rec = tw.recoil * 4;
    const n = br === 'a' ? 3 : 1;
    for (let i = 0; i < n; i++) {
      const oy = (i - (n - 1) / 2) * 7;
      ctx.fillStyle = '#5a3a1a';
      ctx.fillRect(-10 - rec, oy - 2, 24, 4);
      ctx.strokeStyle = br === 'b' ? '#c8d8e8' : '#3a2a1a'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(8 - rec, oy, 10, -1.2, 1.2); ctx.stroke();
      ctx.strokeStyle = 'rgba(240,230,200,0.8)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(8 - rec + Math.cos(-1.2) * 10, oy + Math.sin(-1.2) * 10); ctx.lineTo(-4 - rec * 2, oy); ctx.lineTo(8 - rec + Math.cos(1.2) * 10, oy + Math.sin(1.2) * 10); ctx.stroke();
    }
    if (br === 'b') {
      ctx.fillStyle = '#2a3440'; ctx.fillRect(-6, -9, 16, 4);
      circle(ctx, 11, -7, 2.5, '#9fe8ff');
    }
    ctx.restore();
    if (br === 'b' && Math.sin(t * 2) > 0.95) glow(ctx, 8, top - 12, 10, '#bff4ff', 0.9);
  },
  cannon(ctx, tw, t) {
    const L = tw.level, br = tw.branch;
    stoneBase(ctx, 30, L + tw.blevel, br === 'b' ? '#ff6a3a' : '#e8c050');
    const H = 22 + L * 3;
    // 炮台
    ctx.fillStyle = '#5a5660';
    ctx.beginPath(); ctx.ellipse(0, -10, 25, 13, 0, 0, Math.PI); ctx.lineTo(-25, -10 - H); ctx.ellipse(0, -10 - H, 25, 13, 0, Math.PI, 0, true); ctx.closePath(); ctx.fill();
    ctx.fillStyle = radial(ctx, 0, -10 - H, 25, '#a8a4b0', '#5a5660', -0.2, -0.5);
    ellipse(ctx, 0, -10 - H, 25, 13, ctx.fillStyle);
    ctx.strokeStyle = L >= 3 || br ? '#d8b048' : '#3a3640'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(0, -10 - H * 0.45, 25, 13, 0, 0, Math.PI); ctx.stroke();
    const top = -10 - H;
    if (br === 'b') {
      // 火箭巢
      ctx.save(); ctx.translate(0, top - 4); ctx.scale(1, 0.8); ctx.rotate(tw.angle);
      ctx.fillStyle = '#3a3a44'; ctx.fillRect(-12, -14, 22, 28);
      for (let i = 0; i < (tw.blevel === 2 ? 6 : 4); i++) {
        const cx = -6 + (i % 2) * 10, cy = -8 + Math.floor(i / 2) * (tw.blevel === 2 ? 8 : 12);
        circle(ctx, cx + 10, cy, 4, '#1a1a20');
        circle(ctx, cx + 10, cy, 2.2, tw.cd > 0.6 ? '#ff5a3a' : '#552');
      }
      ctx.restore();
      return;
    }
    if (br === 'a') {
      // 震地巨炮：朝天迫击炮
      ellipse(ctx, 0, top - 2, 20, 10, '#2a2830');
      const rec = tw.recoil * 6;
      ctx.fillStyle = radial(ctx, 0, top - 16 + rec, 18, '#6a6878', '#24222a');
      ctx.beginPath(); ctx.ellipse(0, top - 18 + rec, 17, 9, 0, 0, TAU); ctx.fill();
      ctx.fillRect(-17, top - 18 + rec, 34, 14);
      ellipse(ctx, 0, top - 18 + rec, 12, 6, '#0a0a0e');
      ctx.fillStyle = '#d8b048';
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; ctx.fillRect(Math.cos(a) * 18 - 2, top - 8 + Math.sin(a) * 9 - 2, 4, 4); }
      if (tw.recoil > 0.5) glow(ctx, 0, top - 22, 26, '#ffb347', tw.recoil * 0.6);
      return;
    }
    ctx.save();
    ctx.translate(0, top - 6);
    ctx.scale(1, 0.72);
    ctx.rotate(tw.angle);
    const rec = tw.recoil * 7;
    const bl = 24 + L * 3, bw = 7 + L;
    ctx.fillStyle = '#2a2830';
    ctx.fillRect(-6 - rec, -bw, bl, bw * 2);
    ctx.fillStyle = '#4a4854';
    ctx.fillRect(-6 - rec, -bw, bl, bw * 0.7);
    circle(ctx, bl - 6 - rec, 0, bw + 1.5, '#3a3840');
    circle(ctx, bl - 6 - rec, 0, bw - 2, '#0a0a0e');
    if (L >= 2) { ctx.fillStyle = '#d8b048'; ctx.fillRect(bl * 0.4 - rec, -bw - 1, 4, bw * 2 + 2); }
    ctx.restore();
    circle(ctx, 0, top - 6, 10, '#4a4854');
    if (tw.recoil > 0.6) glow(ctx, Math.cos(tw.angle) * 30, top - 6 + Math.sin(tw.angle) * 20, 18, '#ffb347', 0.7);
  },
  arcane(ctx, tw, t) {
    const L = tw.level, br = tw.branch;
    const accent = br === 'a' ? '#7fd0ff' : br === 'b' ? '#ff6bf0' : '#b48aff';
    stoneBase(ctx, 26, L + tw.blevel, accent);
    const H = 52 + L * 7 + (br ? 8 : 0);
    const cL = br === 'b' ? '#3a2a4a' : '#8a78b8', cD = br === 'b' ? '#1e1428' : '#4a3a78';
    prism(ctx, 0, -10 - H, -10, 9, 18, cL, cD);
    // 符文
    ctx.globalCompositeOperation = 'lighter';
    const pulse = 0.5 + Math.sin(t * 3) * 0.3;
    ctx.strokeStyle = rgba(accent, pulse);
    ctx.lineWidth = 1.5;
    for (let i = 0; i < L + 1; i++) {
      const y = -20 - i * 12;
      ctx.beginPath(); ctx.moveTo(-4, y); ctx.lineTo(0, y - 5); ctx.lineTo(4, y); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    const top = -10 - H;
    // 尖顶托架
    ctx.fillStyle = br === 'b' ? '#2a1a3a' : '#5a4a8a';
    ctx.beginPath(); ctx.moveTo(-12, top + 4); ctx.lineTo(-4, top - 6); ctx.lineTo(4, top - 6); ctx.lineTo(12, top + 4); ctx.closePath(); ctx.fill();
    const fy = top - 22 + Math.sin(t * 2.2) * 4;
    if (br === 'a') {
      // 特斯拉线圈
      for (let i = 0; i < 3; i++) ellipse(ctx, 0, top - 8 - i * 8, 13 - i * 2, 5 - i * 0.8, null, '#c8d8f0', 2.5);
      glow(ctx, 0, top - 34, 24, '#9fd4ff', 0.7);
      circle(ctx, 0, top - 34, 8, '#e8f4ff');
      if (Math.random() < 0.3) {
        ctx.strokeStyle = 'rgba(200,230,255,0.9)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(0, top - 34);
        let x = 0, y = top - 34; const a = Math.random() * TAU;
        for (let k = 0; k < 4; k++) { x += Math.cos(a) * 6 + (Math.random() - 0.5) * 6; y += Math.sin(a) * 6 + (Math.random() - 0.5) * 6; ctx.lineTo(x, y); }
        ctx.stroke();
      }
      return;
    }
    const cr = 9 + L * 1.5 + (br ? 3 : 0);
    const col = br === 'b' ? '#ff6bf0' : '#c8a8ff';
    glow(ctx, 0, fy, cr * 3, col, 0.55 + Math.sin(t * 3) * 0.15);
    ctx.save(); ctx.translate(0, fy);
    if (L >= 3 || br) ctx.scale(Math.cos(t * 1.5), 1);
    ctx.fillStyle = br === 'b' ? '#1a0a24' : radial(ctx, 0, 0, cr, '#ffffff', col);
    ctx.beginPath(); ctx.moveTo(0, -cr * 1.4); ctx.lineTo(cr * 0.8, 0); ctx.lineTo(0, cr * 1.2); ctx.lineTo(-cr * 0.8, 0); ctx.closePath(); ctx.fill();
    if (br === 'b') { ctx.strokeStyle = '#ff6bf0'; ctx.lineWidth = 2; ctx.stroke(); circle(ctx, 0, 0, cr * 0.35, '#ff9bf4'); }
    ctx.restore();
    if (L >= 2 || br) {
      for (let i = 0; i < L; i++) {
        const a = t * 2 + (i * TAU) / L;
        circle(ctx, Math.cos(a) * cr * 2, fy + Math.sin(a) * cr * 0.7, 2.2, col);
      }
    }
  },
  frost(ctx, tw, t) {
    const L = tw.level, br = tw.branch;
    if (br === 'b') return TOWER_DRAW.venom(ctx, tw, t);
    stoneBase(ctx, 26, L + tw.blevel, '#bff4ff');
    ellipse(ctx, 0, -11, 22, 10, '#f4fbff');
    const crystal = (x, y, w, h, a) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      ctx.fillStyle = radial(ctx, 0, -h * 0.5, h, 'rgba(240,252,255,0.95)', 'rgba(90,180,230,0.9)', 0.3, -0.3);
      ctx.beginPath(); ctx.moveTo(-w, 0); ctx.lineTo(-w, -h * 0.75); ctx.lineTo(0, -h); ctx.lineTo(w, -h * 0.75); ctx.lineTo(w, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, -h); ctx.lineTo(0, 0); ctx.stroke();
      ctx.restore();
    };
    const s = br === 'a' ? 1.3 : 0.9 + L * 0.12;
    crystal(-12, -12, 6 * s, 30 * s, -0.35);
    crystal(12, -12, 6 * s, 28 * s, 0.35);
    crystal(0, -14, 8 * s, 46 * s, 0);
    if (L >= 2 || br) { crystal(-6, -10, 4 * s, 22 * s, -0.7); crystal(7, -10, 4 * s, 20 * s, 0.75); }
    const top = -14 - 46 * s;
    const fy = top - 14 + Math.sin(t * 2) * 3;
    glow(ctx, 0, fy, br === 'a' ? 34 : 22, '#9fe8ff', 0.6 + (tw.flash > 0 ? 0.4 : 0));
    ctx.save(); ctx.translate(0, fy); ctx.rotate(t * 0.8);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    const sr = br === 'a' ? 12 : 7 + L;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * sr, Math.sin(a) * sr); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * sr * 0.6, Math.sin(a) * sr * 0.6); ctx.lineTo(Math.cos(a + 0.5) * sr * 0.85, Math.sin(a + 0.5) * sr * 0.85); ctx.stroke();
    }
    ctx.restore();
  },
  venom(ctx, tw, t) {
    stoneBase(ctx, 26, 3 + tw.blevel, '#9dff5a');
    // 藤蔓
    ctx.strokeStyle = '#2f6a22'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const a = -0.5 + i * 0.5;
      ctx.beginPath(); ctx.moveTo(Math.sin(a) * 14, -10);
      ctx.bezierCurveTo(Math.sin(a) * 28, -30, -Math.sin(a) * 20, -48, Math.sin(a) * 8, -62);
      ctx.stroke();
    }
    ctx.strokeStyle = '#4a9a32'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -10); ctx.bezierCurveTo(16, -30, -16, -46, 0, -64); ctx.stroke();
    // 毒囊
    const pulse = 1 + Math.sin(t * 4) * 0.08;
    const py = -74;
    glow(ctx, 0, py, 30, '#9dff5a', 0.5);
    ellipse(ctx, 0, py, 15 * pulse, 17 * pulse, radial(ctx, 0, py, 17, '#e8ffb0', '#3f9f2a'));
    ellipse(ctx, -4, py - 5, 4, 3, 'rgba(255,255,255,0.6)');
    ctx.fillStyle = '#2f6a22';
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.4;
      ctx.beginPath(); ctx.ellipse(Math.cos(a) * 15, py + 12 + Math.sin(a) * 4, 7, 3, a, 0, TAU); ctx.fill();
    }
    const k = (t * 0.8) % 1;
    circle(ctx, 4, py - 16 - k * 16, 3 * (1 - k), 'rgba(170,255,110,0.8)');
  },
  shrine(ctx, tw, t) {
    const L = tw.level, br = tw.branch;
    stoneBase(ctx, 28, L + tw.blevel, '#ffe37a');
    // 阶梯祭坛
    ellipse(ctx, 0, -14, 22, 11, '#8a7a5a');
    ctx.fillStyle = '#6a5a3e'; ctx.fillRect(-16, -26, 32, 12);
    ellipse(ctx, 0, -26, 16, 8, '#b8a070');
    ctx.fillStyle = '#5a4a32'; ctx.fillRect(-10, -36, 20, 10);
    ellipse(ctx, 0, -36, 10, 5, '#d8c090');
    if (br === 'a') {
      // 金蟾 + 金币
      const y = -44 + Math.sin(t * 2) * 1.5;
      glow(ctx, 0, y - 6, 34, '#ffd84a', 0.5);
      ellipse(ctx, 0, y, 16, 11, radial(ctx, 0, y, 16, '#fff0a0', '#b88a1a'));
      ellipse(ctx, 0, y - 10, 11, 8, radial(ctx, 0, y - 10, 11, '#fff0a0', '#c8961e'));
      circle(ctx, -5, y - 15, 3, '#c8961e'); circle(ctx, 5, y - 15, 3, '#c8961e');
      circle(ctx, -5, y - 15, 1.5, '#e83a2a'); circle(ctx, 5, y - 15, 1.5, '#e83a2a');
      ellipse(ctx, 0, y - 6, 4, 2.5, '#ffe060', '#8a6a10', 1);
      for (let i = 0; i < 3; i++) {
        const a = t * 1.5 + (i * TAU) / 3;
        const cx = Math.cos(a) * 24, cy = y - 18 + Math.sin(a) * 8;
        ctx.save(); ctx.translate(cx, cy); ctx.scale(Math.cos(t * 4 + i), 1);
        circle(ctx, 0, 0, 5, '#ffd84a', '#a8800a', 1.2);
        ctx.restore();
      }
      return;
    }
    if (br === 'b') {
      // 战鼓 + 旗
      for (const s of [-1, 1]) {
        ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(s * 20, -14); ctx.lineTo(s * 20, -76); ctx.stroke();
        ctx.fillStyle = '#c83a2a';
        const w = Math.sin(t * 4 + s) * 3;
        ctx.beginPath(); ctx.moveTo(s * 20, -76); ctx.lineTo(s * 20 + s * 18, -72 + w); ctx.lineTo(s * 20 + s * 14, -62 + w); ctx.lineTo(s * 20 + s * 18, -52 + w); ctx.lineTo(s * 20, -54); ctx.fill();
      }
      const beat = Math.max(0, Math.sin(t * 6)) ** 8;
      const y = -50;
      ctx.fillStyle = '#8a3a1a';
      ctx.fillRect(-15, y - 8, 30, 18);
      ellipse(ctx, 0, y + 10, 15, 6, '#6a2a10');
      ellipse(ctx, 0, y - 8, 15, 6, radial(ctx, 0, y - 8, 15, '#f8ecd0', '#c8b088'));
      ctx.strokeStyle = '#e8c050'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-15, y - 2); ctx.lineTo(15, y + 4); ctx.moveTo(15, y - 2); ctx.lineTo(-15, y + 4); ctx.stroke();
      if (beat > 0.1) {
        ctx.strokeStyle = `rgba(255,220,120,${beat * 0.8})`; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(0, y - 8, 15 + beat * 14, 6 + beat * 6, 0, 0, TAU); ctx.stroke();
      }
      return;
    }
    const y = -54 + Math.sin(t * 1.8) * 3;
    const col = '#ffcf4a';
    glow(ctx, 0, y, 26 + L * 4, col, 0.55);
    // 旋转符文环
    ctx.save(); ctx.translate(0, y + 4); ctx.scale(1, 0.4);
    ctx.rotate(t * 0.9);
    ctx.strokeStyle = rgba(col, 0.8); ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, 18 + L * 3, 0, TAU); ctx.stroke();
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; circle(ctx, Math.cos(a) * (18 + L * 3), Math.sin(a) * (18 + L * 3), 3, '#fff3c0'); }
    ctx.restore();
    // 火焰
    const fl = 1 + Math.sin(t * 9) * 0.08;
    ctx.fillStyle = radial(ctx, 0, y, 12, '#ffffff', '#ffb02a', 0, 0.2);
    ctx.beginPath(); ctx.moveTo(-7, y + 6); ctx.quadraticCurveTo(-8, y - 6 * fl, 0, y - 16 * fl); ctx.quadraticCurveTo(8, y - 6 * fl, 7, y + 6); ctx.closePath(); ctx.fill();
  },
};

export function drawTower(ctx, tw, t, selected) {
  shadow(ctx, tw.x, tw.y + 4, 36, 0.3);
  ctx.save();
  ctx.translate(tw.x, tw.y);
  ctx.scale(1.14, 1.14);
  if (tw.recoil > 0 && tw.buildT >= 1) ctx.scale(1 + 0.05 * tw.recoil, 1 - 0.07 * tw.recoil);
  const b = tw.buildT;
  if (b < 1) {
    // 建造动画：从地面升起
    const k = b < 0.6 ? b / 0.6 : 1;
    ctx.scale(0.6 + 0.4 * k, k);
    ctx.globalAlpha = 0.5 + 0.5 * b;
  }
  TOWER_DRAW[tw.kind](ctx, tw, tw.anim);
  ctx.restore();
  ctx.globalAlpha = 1;
  if (tw.flash > 0) glow(ctx, tw.x, tw.y - 40, 50, '#ffe37a', tw.flash);
  if (tw.stunT > 0) {
    // 被瘫痪：石化灰色 + 电火花
    ctx.fillStyle = 'rgba(60,60,70,0.35)';
    ctx.beginPath(); ctx.ellipse(tw.x, tw.y - 30, 30, 46, 0, 0, TAU); ctx.fill();
    for (let i = 0; i < 3; i++) {
      const a = t * 5 + (i * TAU) / 3;
      drawStar(ctx, tw.x + Math.cos(a) * 18, tw.y - 90 + Math.sin(a) * 4, 4, '#cfcfd8');
    }
  }
}

// 用于 UI 图标的离屏渲染
export function renderTowerIcon(kind, level = 1, branch = null, blevel = 0, size = 96) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  const s = size / 110;
  ctx.scale(s, s);
  const tw = { x: 55, y: 96, kind, level, branch, blevel, angle: -0.6, recoil: 0, anim: 1.2, buildT: 1, stunT: 0, cd: 1, flash: 0 };
  if (kind === 'arrow' && branch === 'b') tw.y = 104;
  if (kind === 'arcane') tw.y = 104;
  ctx.save(); ctx.translate(tw.x, tw.y);
  if ((kind === 'arcane' && (level >= 3 || branch)) || (kind === 'arrow' && branch === 'b') || (kind === 'frost' && branch === 'a')) ctx.scale(0.82, 0.82);
  TOWER_DRAW[kind](ctx, tw, 1.2);
  ctx.restore();
  return c;
}

// ======================= 英雄 =======================
const HERO_DRAW = {
  ember(ctx, h, t) {
    const walk = h.walking ? Math.sin(t * 12) : 0;
    ellipse(ctx, -5, -2 + walk * 2, 4.5, 3, '#2a1410');
    ellipse(ctx, 5, -2 - walk * 2, 4.5, 3, '#2a1410');
    // 披风
    ctx.fillStyle = C('#d8481a');
    const cw = Math.sin(t * 5) * 3 + (h.walking ? -4 : 0);
    ctx.beginPath(); ctx.moveTo(-8, -28); ctx.quadraticCurveTo(-18 + cw, -14, -14 + cw, -2); ctx.lineTo(-2, -8); ctx.closePath(); ctx.fill();
    // 身体
    ellipse(ctx, 0, -17, 10, 12, radial(ctx, 0, -17, 12, C('#e86a3a'), C('#7a1f10')));
    ctx.fillStyle = C('#3a1a12'); ctx.fillRect(-9, -14, 18, 3);
    circle(ctx, 0, -13, 2, '#ffd24a');
    // 头
    circle(ctx, 1, -33, 7.5, C('#f4c8a0'));
    ctx.fillStyle = C('#8a1f10');
    ctx.beginPath(); ctx.moveTo(-8, -34); ctx.lineTo(-6, -44); ctx.lineTo(-2, -39); ctx.lineTo(1, -46); ctx.lineTo(4, -39); ctx.lineTo(8, -43); ctx.lineTo(8, -33); ctx.quadraticCurveTo(0, -38, -8, -34); ctx.fill();
    circle(ctx, 4, -33, 1.4, '#2a1410');
    ctx.strokeStyle = '#ff8a3d'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-7, -30); ctx.quadraticCurveTo(-14, -28 + Math.sin(t * 6) * 2, -18, -31); ctx.stroke();
    // 剑
    let a = -0.9;
    if (h.whirlT > 0) a = t * 25;
    else if (h.atkAnim > 0) a = -0.9 + Math.sin((1 - h.atkAnim / 0.25) * Math.PI) * 2.4;
    ctx.save(); ctx.translate(8, -18); ctx.rotate(a);
    glow(ctx, 0, -18, 18, '#ff8a3d', 0.5);
    ctx.fillStyle = radial(ctx, 0, -16, 16, '#fff8e0', '#ff7a2a', 0, 0);
    ctx.beginPath(); ctx.moveTo(-2.5, -2); ctx.lineTo(-2.5, -26); ctx.lineTo(0, -32); ctx.lineTo(2.5, -26); ctx.lineTo(2.5, -2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8c050'; ctx.fillRect(-6, -3, 12, 3);
    ctx.fillStyle = '#3a1a12'; ctx.fillRect(-1.5, 0, 3, 6);
    ctx.restore();
    if (h.whirlT > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(255,140,60,${0.5 + Math.sin(t * 30) * 0.2})`;
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.ellipse(0, -14, 44, 20, 0, 0, TAU); ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
    }
  },
  azure(ctx, h, t) {
    const walk = h.walking ? Math.sin(t * 12) : 0;
    ellipse(ctx, -4, -2 + walk * 2, 4, 2.6, '#1a2a1a');
    ellipse(ctx, 4, -2 - walk * 2, 4, 2.6, '#1a2a1a');
    // 箭袋
    ctx.fillStyle = '#6a4a2a'; ctx.save(); ctx.translate(-7, -22); ctx.rotate(-0.4); ctx.fillRect(-3, -10, 6, 16);
    ctx.fillStyle = '#e8e0c8'; for (let i = 0; i < 3; i++) ctx.fillRect(-2 + i * 1.6, -14, 1.2, 5); ctx.restore();
    // 斗篷
    ctx.fillStyle = radial(ctx, 0, -18, 14, C('#6ae09a'), C('#1f6a3a'));
    ctx.beginPath(); ctx.moveTo(-10, -4); ctx.quadraticCurveTo(-12, -22, -6, -30); ctx.lineTo(6, -30); ctx.quadraticCurveTo(12, -22, 10, -4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = C('#3a2a1a'); ctx.fillRect(-9, -14, 18, 2.5);
    // 兜帽与脸
    ctx.fillStyle = C('#2f8a52');
    ctx.beginPath(); ctx.arc(0, -33, 8.5, Math.PI * 0.9, Math.PI * 2.1); ctx.quadraticCurveTo(10, -26, 6, -24); ctx.lineTo(-6, -24); ctx.quadraticCurveTo(-10, -26, -8.5, -31); ctx.fill();
    ellipse(ctx, 2, -31, 5, 5.5, C('#f4d0a8'));
    circle(ctx, 4, -31.5, 1.2, '#1a2a1a');
    // 弓
    const draw = h.atkAnim > 0 ? Math.sin((h.atkAnim / 0.25) * Math.PI) : 0;
    ctx.save(); ctx.translate(10, -20);
    ctx.strokeStyle = '#8a5a2a'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(-4, 0, 14, -1.2, 1.2); ctx.stroke();
    ctx.strokeStyle = 'rgba(240,240,220,0.9)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-4 + Math.cos(-1.2) * 14, Math.sin(-1.2) * 14); ctx.lineTo(-4 - draw * 7, 0); ctx.lineTo(-4 + Math.cos(1.2) * 14, Math.sin(1.2) * 14); ctx.stroke();
    if (draw > 0.2) { ctx.strokeStyle = '#e8e0c8'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-4 - draw * 7, 0); ctx.lineTo(14, 0); ctx.stroke(); }
    ctx.restore();
  },
  frost(ctx, h, t) {
    const hover = Math.sin(t * 2.5) * 2;
    glow(ctx, 0, -6, 20, '#9fe8ff', 0.3);
    const y = hover;
    // 长裙
    ctx.fillStyle = radial(ctx, 0, -14 + y, 18, C('#bff0ff'), C('#2a6aa8'));
    ctx.beginPath(); ctx.moveTo(-13, -2 + y); ctx.quadraticCurveTo(-8, -18 + y, -6, -28 + y); ctx.lineTo(6, -28 + y); ctx.quadraticCurveTo(8, -18 + y, 13, -2 + y);
    ctx.quadraticCurveTo(0, 2 + y, -13, -2 + y); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-11, -4 + y); ctx.quadraticCurveTo(0, -1 + y, 11, -4 + y); ctx.stroke();
    // 头发 + 脸
    ctx.fillStyle = C('#eaf6ff');
    ctx.beginPath(); ctx.moveTo(-8, -26 + y); ctx.quadraticCurveTo(-10, -40 + y, 0, -42 + y); ctx.quadraticCurveTo(10, -40 + y, 8, -26 + y); ctx.quadraticCurveTo(10, -18 + y, 6, -14 + y); ctx.lineTo(-7, -14 + y); ctx.quadraticCurveTo(-11, -20 + y, -8, -26 + y); ctx.fill();
    ellipse(ctx, 1.5, -32 + y, 5, 5.5, C('#fbe6dc'));
    circle(ctx, 3.5, -32 + y, 1.2, '#3a7ab8');
    // 冰冠
    ctx.fillStyle = '#bff4ff';
    ctx.beginPath(); ctx.moveTo(-5, -38 + y); ctx.lineTo(-3, -45 + y); ctx.lineTo(0, -40 + y); ctx.lineTo(2, -47 + y); ctx.lineTo(4, -40 + y); ctx.lineTo(6, -44 + y); ctx.lineTo(6, -38 + y); ctx.fill();
    // 法杖
    const cast = h.atkAnim > 0 || h.castAnim > 0;
    ctx.strokeStyle = '#d8e8f8'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(12, -4 + y); ctx.lineTo(14, -42 + y); ctx.stroke();
    const cy = -48 + y + Math.sin(t * 3) * 1.5;
    glow(ctx, 14, cy, cast ? 26 : 16, '#9fe8ff', cast ? 0.9 : 0.6);
    ctx.save(); ctx.translate(14, cy); ctx.rotate(t);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(4, 0); ctx.lineTo(0, 6); ctx.lineTo(-4, 0); ctx.closePath(); ctx.fill();
    ctx.restore();
  },
  earth(ctx, h, t) {
    const walk = h.walking ? Math.sin(t * 9) : 0;
    ellipse(ctx, -7, -3 + walk * 2, 6, 4, '#3a2a1a');
    ellipse(ctx, 7, -3 - walk * 2, 6, 4, '#3a2a1a');
    // 身体（岩甲）
    ellipse(ctx, 0, -20, 15, 15, radial(ctx, 0, -20, 15, C('#d8b88a'), C('#6a4a2a')));
    ctx.fillStyle = C('#8a7a6a');
    ctx.beginPath(); ctx.moveTo(-17, -30); ctx.lineTo(-10, -36); ctx.lineTo(-4, -28); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(17, -30); ctx.lineTo(10, -36); ctx.lineTo(4, -28); ctx.closePath(); ctx.fill();
    ellipse(ctx, -14, -26, 7, 6, C('#9a8a78'));
    ellipse(ctx, 14, -26, 7, 6, C('#9a8a78'));
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(120,255,140,${0.5 + Math.sin(t * 3) * 0.2})`; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-4, -26); ctx.lineTo(0, -18); ctx.lineTo(-3, -12); ctx.moveTo(4, -24); ctx.lineTo(2, -16); ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    // 头
    ellipse(ctx, 1, -38, 8, 7, C('#a89878'));
    glowEyes(ctx, 3, -39, 3, 1.3, '#8affa0');
    ctx.fillStyle = C('#5a8a3a');
    ellipse(ctx, -2, -44, 6, 2.5, C('#5a8a3a'));
    // 锤子
    let a = -0.6;
    if (h.atkAnim > 0) a = -0.6 + Math.sin((1 - h.atkAnim / 0.25) * Math.PI) * 2.0;
    ctx.save(); ctx.translate(14, -24); ctx.rotate(a);
    ctx.fillStyle = '#5a3a1a'; ctx.fillRect(-2, -28, 4, 30);
    ctx.fillStyle = radial(ctx, 0, -30, 12, '#c8c0b0', '#5a5450');
    ctx.fillRect(-10, -38, 20, 12);
    ctx.fillStyle = '#e8c050'; ctx.fillRect(-10, -33, 20, 2);
    ctx.restore();
  },
};

export function drawHero(ctx, h, t, selected) {
  if (h.dead) return;
  // 选择光环
  const col = h.def.color;
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba(col, 0.55 + Math.sin(t * 4) * 0.2);
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(h.x, h.y, 22, 10, 0, 0, TAU); ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';
  shadow(ctx, h.x, h.y, 16, 0.35);
  ctx.save();
  ctx.translate(h.x, h.y);
  if (h.facing < 0) ctx.scale(-1, 1);
  const s = h.def.id === 'earth' ? 1.35 : 1.25;
  ctx.scale(s, s);
  FL = h.hitFlash > 0 ? 0.6 : 0;
  HERO_DRAW[h.def.id](ctx, h, h.anim);
  FL = 0;
  ctx.restore();
  // 血条
  const w = 38, bx = h.x - w / 2, by = h.y - 72;
  ctx.fillStyle = 'rgba(10,5,10,0.8)';
  ctx.fillRect(bx - 1.5, by - 1.5, w + 3, 7);
  const k = clamp(h.hp / h.st.maxHp, 0, 1);
  const gr = ctx.createLinearGradient(bx, by, bx, by + 4);
  gr.addColorStop(0, '#8aff7a'); gr.addColorStop(1, '#2fa82a');
  ctx.fillStyle = gr;
  ctx.fillRect(bx, by, w * k, 4);
  ctx.fillStyle = '#ffe37a';
  ctx.font = '900 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = 3;
  ctx.strokeText(h.level, bx - 8, by + 2);
  ctx.fillText(h.level, bx - 8, by + 2);
}

export function renderHeroPortrait(id, size = 128) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  const s = size / 60;
  ctx.scale(s, s);
  ctx.translate(30, id === 'frost' ? 56 : 52);
  ctx.scale(1.1, 1.1);
  const fake = { walking: false, atkAnim: 0, castAnim: 0, whirlT: 0, anim: 0.8 };
  HERO_DRAW[id](ctx, fake, 0.8);
  return c;
}

export function renderEnemyIcon(type, size = 64) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  const def = { r: 14 };
  const s = size / 64;
  ctx.scale(s, s);
  const fake = { atkAnim: 0, raged: false, shieldT: 0, anim: 0.3, isDisabled: () => false };
  const flyers = { bat: 1, wyvern: 1, dragon: 1 };
  const big = { chief: 1, colossus: 1, warlock: 1, dragon: 1, brute: 1, wyvern: 1 };
  const r = big[type] ? 15 : type === 'slimelet' ? 10 : 14;
  ctx.translate(32, flyers[type] ? 38 : 54);
  if (big[type]) ctx.scale(0.85, 0.85);
  (ENEMY_DRAW[type] || ENEMY_DRAW.imp)(ctx, fake, 0.3, r);
  return c;
}

// ======================= 召唤物 =======================
export function drawAlly(ctx, a, t) {
  if (a.kind === 'golem') {
    shadow(ctx, a.x, a.y, 24, 0.35);
    ctx.save(); ctx.translate(a.x, a.y);
    if (a.facing < 0) ctx.scale(-1, 1);
    FL = a.hitFlash > 0 ? 0.6 : 0;
    const fake = { atkAnim: a.atkAnim, anim: a.anim };
    ctx.scale(0.7, 0.7);
    ENEMY_DRAW.colossus(ctx, fake, a.anim, 30);
    FL = 0;
    ctx.restore();
    // 剩余时间 & 血量
    const w = 34, bx = a.x - w / 2, by = a.y - 60;
    ctx.fillStyle = 'rgba(10,5,10,0.75)'; ctx.fillRect(bx - 1, by - 1, w + 2, 6);
    ctx.fillStyle = '#c9a26b'; ctx.fillRect(bx, by, w * clamp(a.hp / a.maxHp, 0, 1), 3);
    ctx.fillStyle = '#9fe8ff'; ctx.fillRect(bx, by + 3.5, w * (1 - a.t / a.dur), 1.2);
  } else {
    shadow(ctx, a.x, a.y + 40, 8, 0.15);
    ctx.save(); ctx.translate(a.x, a.y);
    if (a.facing < 0) ctx.scale(-1, 1);
    const flap = Math.sin(a.anim * 16);
    glow(ctx, 0, 0, 18, '#bfe9ff', 0.3);
    ctx.fillStyle = '#f4fbff';
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(s * 10, -8 - flap * 8, s * 18, -2 - flap * 6);
      ctx.quadraticCurveTo(s * 10, 2, 0, 3); ctx.fill();
    }
    ellipse(ctx, 0, 0, 7, 4, '#d8eef8');
    circle(ctx, 6, -2, 3.5, '#ffffff');
    ctx.fillStyle = '#e8b030'; ctx.beginPath(); ctx.moveTo(9, -2); ctx.lineTo(12, -1); ctx.lineTo(9, 0); ctx.fill();
    ctx.restore();
  }
}

// ======================= 核心 & 传送门 =======================
export function drawCore(ctx, x, y, t, frac) {
  shadow(ctx, x, y + 6, 46, 0.35);
  // 底座
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = '#4a4038';
  ctx.beginPath(); ctx.ellipse(0, 4, 44, 18, 0, 0, Math.PI); ctx.lineTo(-44, -8); ctx.ellipse(0, -8, 44, 18, 0, Math.PI, 0, true); ctx.closePath(); ctx.fill();
  ellipse(ctx, 0, -8, 44, 18, radial(ctx, 0, -8, 44, '#c8b8a0', '#6a5a48'));
  ellipse(ctx, 0, -10, 30, 12, '#3a3028');
  const col = frac > 0.5 ? '#ffb347' : frac > 0.25 ? '#ff7a3d' : '#ff3b3b';
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba(col, 0.6 + Math.sin(t * 3) * 0.2);
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + t * 0.3;
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * 34, -8 + Math.sin(a) * 14); ctx.lineTo(Math.cos(a) * 40, -8 + Math.sin(a) * 16); ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
  // 悬浮晶核
  const fy = -52 + Math.sin(t * 1.6) * 5;
  glow(ctx, 0, fy, 70, col, 0.45 + Math.sin(t * 2) * 0.1);
  glow(ctx, 0, -10, 40, col, 0.35);
  ctx.save(); ctx.translate(0, fy); ctx.scale(Math.cos(t * 0.8) * 0.3 + 0.85, 1);
  const g = ctx.createLinearGradient(-16, -30, 16, 30);
  g.addColorStop(0, '#fffbe0'); g.addColorStop(0.5, col); g.addColorStop(1, shade(col, -0.5));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(0, -32); ctx.lineTo(16, -6); ctx.lineTo(10, 24); ctx.lineTo(0, 32); ctx.lineTo(-10, 24); ctx.lineTo(-16, -6); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(0, -32); ctx.lineTo(0, 32); ctx.moveTo(-16, -6); ctx.lineTo(16, -6); ctx.stroke();
  if (frac < 0.5) {
    ctx.strokeStyle = 'rgba(40,0,0,0.8)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-6, -18); ctx.lineTo(2, -6); ctx.lineTo(-3, 4); ctx.lineTo(5, 14); ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}

export function drawPortal(ctx, x, y, t, active) {
  ctx.save(); ctx.translate(x, y);
  const pulse = active ? 1 + Math.sin(t * 6) * 0.08 : 1;
  ctx.scale(pulse, pulse * 0.55);
  glow(ctx, 0, 0, 64, '#8a3bff', active ? 0.6 : 0.35);
  for (let i = 0; i < 4; i++) {
    ctx.strokeStyle = `rgba(${160 + i * 20},${60 + i * 25},255,${0.55 - i * 0.1})`;
    ctx.lineWidth = 5 - i;
    ctx.beginPath();
    ctx.arc(0, 0, 44 - i * 9, t * (1.5 + i * 0.5) + i, t * (1.5 + i * 0.5) + i + Math.PI * 1.4);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(20,0,40,0.75)';
  ctx.beginPath(); ctx.arc(0, 0, 16, 0, TAU); ctx.fill();
  ctx.restore();
}
