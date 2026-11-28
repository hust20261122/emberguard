// 技能图标：程序化绘制（替代 emoji，风格统一）
import { TAU } from '../util.js';

function glowDot(ctx, x, y, r, c0, c1) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, c0);
  g.addColorStop(1, c1);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}
function lin(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
}
function star(ctx, x, y, r, inner = 0.45, n = 5) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * TAU - Math.PI / 2;
    const rr = i % 2 ? r * inner : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
}
function arrow(ctx, x0, y0, x1, y1, w, color, head = 9) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 - Math.cos(a) * head * 0.6, y1 - Math.sin(a) * head * 0.6); ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x1 - Math.cos(a - 0.45) * head, y1 - Math.sin(a - 0.45) * head);
  ctx.lineTo(x1 - Math.cos(a + 0.45) * head, y1 - Math.sin(a + 0.45) * head);
  ctx.closePath(); ctx.fill();
  // 尾羽
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = w * 0.7;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x0 + Math.cos(a) * 6, y0 + Math.sin(a) * 6);
    ctx.lineTo(x0 + Math.cos(a + s * 2.6) * 7, y0 + Math.sin(a + s * 2.6) * 7);
    ctx.stroke();
  }
}
function snowflake(ctx, x, y, r, color, lw = 3) {
  ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + Math.PI / 6;
    const ex = x + Math.cos(a) * r, ey = y + Math.sin(a) * r;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex, ey); ctx.stroke();
    for (const s of [-1, 1]) {
      const mx = x + Math.cos(a) * r * 0.6, my = y + Math.sin(a) * r * 0.6;
      ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + Math.cos(a + s * 0.8) * r * 0.32, my + Math.sin(a + s * 0.8) * r * 0.32); ctx.stroke();
    }
  }
}

const DRAW = {
  // ---------- 烬 ----------
  whirl(ctx) {
    glowDot(ctx, 50, 50, 44, 'rgba(255,170,60,0.45)', 'rgba(255,90,20,0)');
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const a0 = (i / 3) * TAU;
      ctx.strokeStyle = lin(ctx, 10, 10, 90, 90, [[0, '#fff3b0'], [0.5, '#ffb347'], [1, '#e8461a']]);
      ctx.lineWidth = 9 - i;
      ctx.beginPath();
      for (let k = 0; k <= 24; k++) {
        const t = k / 24;
        const a = a0 + t * 3.4;
        const r = 8 + t * 30;
        const x = 50 + Math.cos(a) * r, y = 50 + Math.sin(a) * r;
        k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
    glowDot(ctx, 50, 50, 12, '#ffffff', 'rgba(255,200,100,0)');
  },
  dash(ctx) {
    glowDot(ctx, 50, 50, 44, 'rgba(255,140,50,0.35)', 'rgba(255,90,20,0)');
    for (let i = 0; i < 4; i++) {
      ctx.strokeStyle = `rgba(255,${200 - i * 30},${120 - i * 25},${0.85 - i * 0.15})`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(14 + i * 4, 62 + i * 8); ctx.lineTo(44 + i * 4, 32 + i * 8); ctx.stroke();
    }
    ctx.fillStyle = lin(ctx, 20, 80, 85, 15, [[0, 'rgba(232,70,26,0)'], [0.35, '#ff7a2a'], [0.8, '#ffd27a'], [1, '#ffffff']]);
    ctx.beginPath();
    ctx.moveTo(18, 84); ctx.quadraticCurveTo(46, 58, 70, 30); ctx.lineTo(86, 14); ctx.lineTo(80, 40); ctx.lineTo(72, 34);
    ctx.quadraticCurveTo(52, 66, 18, 84); ctx.fill();
    ctx.fillStyle = '#fff6d8';
    ctx.beginPath(); ctx.moveTo(86, 14); ctx.lineTo(62, 22); ctx.lineTo(78, 38); ctx.closePath(); ctx.fill();
  },
  fury(ctx) {
    glowDot(ctx, 50, 45, 44, 'rgba(255,120,40,0.5)', 'rgba(255,60,20,0)');
    ctx.save(); ctx.translate(50, 52); ctx.rotate(-0.35);
    ctx.fillStyle = lin(ctx, 0, -42, 0, 20, [[0, '#ffffff'], [0.5, '#ffcf6a'], [1, '#e8561a']]);
    ctx.beginPath(); ctx.moveTo(-5, 18); ctx.lineTo(-5, -30); ctx.lineTo(0, -42); ctx.lineTo(5, -30); ctx.lineTo(5, 18); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8c050'; ctx.fillRect(-14, 16, 28, 6);
    ctx.fillStyle = '#5a2a14'; ctx.fillRect(-3, 22, 6, 14);
    ctx.restore();
    ctx.fillStyle = '#fff3a0';
    star(ctx, 76, 24, 11, 0.35, 4); ctx.fill();
    star(ctx, 24, 70, 7, 0.35, 4); ctx.fill();
  },
  inferno(ctx) {
    glowDot(ctx, 50, 50, 46, 'rgba(255,90,30,0.45)', 'rgba(255,40,10,0)');
    ctx.fillStyle = lin(ctx, 80, 10, 20, 80, [[0, 'rgba(255,200,90,0)'], [1, 'rgba(255,120,40,0.9)']]);
    ctx.beginPath(); ctx.moveTo(84, 8); ctx.lineTo(60, 52); ctx.lineTo(44, 40); ctx.closePath(); ctx.fill();
    glowDot(ctx, 44, 58, 20, '#fffbe0', '#ff5a1f');
    ctx.fillStyle = '#ff7a2a';
    for (let i = 0; i < 5; i++) {
      const x = 16 + i * 17;
      ctx.beginPath(); ctx.moveTo(x - 7, 92); ctx.quadraticCurveTo(x - 4, 78, x, 72 - (i % 2) * 6); ctx.quadraticCurveTo(x + 4, 80, x + 7, 92); ctx.fill();
    }
  },
  // ---------- 青羽 ----------
  pierce(ctx) {
    glowDot(ctx, 50, 50, 44, 'rgba(120,255,190,0.35)', 'rgba(80,220,140,0)');
    ctx.strokeStyle = 'rgba(200,255,230,0.5)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(50, 50, 16 + i * 10, 2.3, 3.6); ctx.stroke(); }
    arrow(ctx, 14, 84, 88, 14, 5, '#eafff4', 16);
    ctx.strokeStyle = 'rgba(140,255,200,0.6)'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(18, 80); ctx.lineTo(70, 30); ctx.stroke();
    arrow(ctx, 14, 84, 88, 14, 4, '#ffffff', 16);
  },
  hawk(ctx) {
    glowDot(ctx, 50, 50, 44, 'rgba(180,230,255,0.4)', 'rgba(150,200,255,0)');
    ctx.fillStyle = lin(ctx, 0, 20, 0, 70, [[0, '#ffffff'], [1, '#9fd4ff']]);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(50, 50);
      ctx.quadraticCurveTo(50 + s * 22, 22, 50 + s * 44, 26);
      ctx.quadraticCurveTo(50 + s * 34, 40, 50 + s * 38, 44);
      ctx.quadraticCurveTo(50 + s * 26, 46, 50 + s * 30, 56);
      ctx.quadraticCurveTo(50 + s * 16, 54, 50, 60);
      ctx.fill();
    }
    ctx.fillStyle = '#eef8ff';
    ctx.beginPath(); ctx.ellipse(50, 56, 9, 15, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(42, 70); ctx.lineTo(50, 84); ctx.lineTo(58, 70); ctx.fill();
    ctx.beginPath(); ctx.arc(50, 40, 7, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e8b030'; ctx.beginPath(); ctx.moveTo(50, 44); ctx.lineTo(46, 50); ctx.lineTo(54, 50); ctx.fill();
    ctx.fillStyle = '#1a2a3a'; ctx.beginPath(); ctx.arc(47, 39, 1.6, 0, TAU); ctx.arc(53, 39, 1.6, 0, TAU); ctx.fill();
  },
  multishot(ctx) {
    glowDot(ctx, 50, 50, 44, 'rgba(120,255,190,0.3)', 'rgba(80,220,140,0)');
    arrow(ctx, 24, 86, 30, 16, 4, '#d8ffe8', 12);
    arrow(ctx, 50, 88, 50, 12, 4.5, '#ffffff', 13);
    arrow(ctx, 76, 86, 70, 16, 4, '#d8ffe8', 12);
    ctx.strokeStyle = 'rgba(255,90,90,0.9)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(50, 22, 9, 0, TAU); ctx.stroke();
  },
  starfall(ctx) {
    glowDot(ctx, 50, 50, 46, 'rgba(160,255,220,0.35)', 'rgba(80,200,160,0)');
    ctx.strokeStyle = 'rgba(200,255,235,0.8)'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    for (const [x, y, l] of [[30, 30, 22], [56, 18, 26], [78, 36, 20], [42, 56, 18]]) {
      ctx.beginPath(); ctx.moveTo(x - l * 0.4, y - l); ctx.lineTo(x, y); ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    star(ctx, 30, 30, 8); ctx.fill();
    star(ctx, 56, 18, 6); ctx.fill();
    ctx.fillStyle = '#c8ffe4';
    star(ctx, 78, 36, 7); ctx.fill();
    star(ctx, 42, 56, 6); ctx.fill();
    ctx.fillStyle = '#9fffd0';
    star(ctx, 62, 72, 12); ctx.fill();
  },
  // ---------- 霜语 ----------
  nova(ctx) {
    glowDot(ctx, 50, 50, 46, 'rgba(160,230,255,0.55)', 'rgba(100,190,255,0)');
    ctx.strokeStyle = 'rgba(220,248,255,0.7)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(50, 50, 38, 0, TAU); ctx.stroke();
    snowflake(ctx, 50, 50, 28, '#ffffff', 4);
    glowDot(ctx, 50, 50, 9, '#ffffff', 'rgba(200,240,255,0)');
  },
  prison(ctx) {
    glowDot(ctx, 50, 50, 44, 'rgba(150,220,255,0.4)', 'rgba(100,190,255,0)');
    ctx.fillStyle = lin(ctx, 20, 20, 80, 85, [[0, '#f4fdff'], [0.5, '#a8e4ff'], [1, '#4a9ad8']]);
    ctx.beginPath(); ctx.moveTo(50, 12); ctx.lineTo(84, 30); ctx.lineTo(84, 70); ctx.lineTo(50, 88); ctx.lineTo(16, 70); ctx.lineTo(16, 30); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(16, 30); ctx.lineTo(50, 48); ctx.lineTo(84, 30); ctx.moveTo(50, 48); ctx.lineTo(50, 88); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.moveTo(24, 36); ctx.lineTo(42, 46); ctx.lineTo(42, 60); ctx.lineTo(24, 50); ctx.closePath(); ctx.fill();
  },
  chill(ctx) {
    glowDot(ctx, 50, 50, 46, 'rgba(150,230,255,0.35)', 'rgba(100,190,255,0)');
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = `rgba(190,240,255,${0.85 - i * 0.22})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 5]);
      ctx.beginPath(); ctx.arc(50, 50, 18 + i * 12, i, i + TAU); ctx.stroke();
    }
    ctx.setLineDash([]);
    snowflake(ctx, 50, 50, 13, '#ffffff', 3);
  },
  blizzard(ctx) {
    glowDot(ctx, 50, 45, 46, 'rgba(200,240,255,0.4)', 'rgba(150,210,255,0)');
    ctx.fillStyle = lin(ctx, 0, 14, 0, 56, [[0, '#ffffff'], [1, '#a8c8e0']]);
    ctx.beginPath();
    ctx.arc(34, 40, 15, Math.PI * 0.5, Math.PI * 1.5);
    ctx.arc(50, 28, 17, Math.PI, Math.PI * 1.9);
    ctx.arc(68, 38, 15, Math.PI * 1.4, Math.PI * 0.5);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#d8f4ff'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (const [x, y] of [[30, 64], [46, 70], [62, 64], [38, 84], [56, 86], [74, 80]]) {
      ctx.beginPath(); ctx.moveTo(x + 4, y - 8); ctx.lineTo(x - 2, y + 2); ctx.stroke();
    }
  },
  // ---------- 磐岩 ----------
  quake(ctx) {
    glowDot(ctx, 50, 62, 44, 'rgba(255,200,120,0.35)', 'rgba(200,140,60,0)');
    ctx.fillStyle = '#6a5038';
    ctx.beginPath(); ctx.ellipse(50, 70, 40, 14, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#1e140c'; ctx.lineWidth = 3;
    for (const a of [0.2, 1.2, 2.4, 3.3, 4.4, 5.6]) {
      ctx.beginPath(); ctx.moveTo(50, 70); ctx.lineTo(50 + Math.cos(a) * 20, 70 + Math.sin(a) * 7); ctx.lineTo(50 + Math.cos(a + 0.2) * 36, 70 + Math.sin(a + 0.2) * 12); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,230,170,0.9)'; ctx.lineWidth = 3;
    for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.ellipse(50, 66, 24 + i * 14, 9 + i * 5, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke(); }
    ctx.fillStyle = '#a89070';
    for (const [x, y, r] of [[30, 34, 6], [66, 26, 7], [50, 18, 5], [78, 46, 4]]) { ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.fill(); }
  },
  taunt(ctx) {
    glowDot(ctx, 40, 50, 44, 'rgba(255,210,120,0.4)', 'rgba(255,160,60,0)');
    ctx.strokeStyle = '#ffd27a'; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      ctx.lineWidth = 6 - i * 1.3;
      ctx.globalAlpha = 1 - i * 0.25;
      ctx.beginPath(); ctx.arc(30, 50, 22 + i * 15, -0.8, 0.8); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff3d0';
    ctx.beginPath(); ctx.moveTo(18, 36); ctx.lineTo(36, 44); ctx.lineTo(36, 56); ctx.lineTo(18, 64); ctx.closePath(); ctx.fill();
    ctx.fillRect(8, 42, 12, 16);
    ctx.fillStyle = '#ff5a3a';
    ctx.fillRect(84, 22, 6, 30);
    ctx.beginPath(); ctx.arc(87, 62, 4, 0, TAU); ctx.fill();
  },
  stoneskin(ctx) {
    glowDot(ctx, 50, 50, 44, 'rgba(140,255,160,0.3)', 'rgba(80,200,100,0)');
    ctx.fillStyle = lin(ctx, 20, 10, 80, 90, [[0, '#d8c8a8'], [1, '#6a5a44']]);
    ctx.beginPath();
    ctx.moveTo(50, 10); ctx.lineTo(84, 22); ctx.lineTo(80, 56); ctx.quadraticCurveTo(72, 80, 50, 92); ctx.quadraticCurveTo(28, 80, 20, 56); ctx.lineTo(16, 22); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#3a2e22'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(30, 30); ctx.lineTo(44, 44); ctx.lineTo(38, 60); ctx.moveTo(64, 26); ctx.lineTo(58, 46); ctx.lineTo(70, 62); ctx.stroke();
    ctx.strokeStyle = '#8affa0'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(50, 32); ctx.lineTo(50, 74); ctx.moveTo(38, 46); ctx.lineTo(50, 34); ctx.lineTo(62, 46); ctx.stroke();
  },
  golem(ctx) {
    glowDot(ctx, 50, 50, 46, 'rgba(255,170,80,0.35)', 'rgba(255,120,40,0)');
    ctx.fillStyle = lin(ctx, 20, 14, 80, 90, [[0, '#c8bca8'], [1, '#5a5044']]);
    ctx.beginPath();
    ctx.moveTo(24, 30); ctx.lineTo(40, 14); ctx.lineTo(66, 16); ctx.lineTo(80, 34); ctx.lineTo(82, 64); ctx.lineTo(66, 86); ctx.lineTo(34, 86); ctx.lineTo(18, 64); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3a3028'; ctx.fillRect(26, 40, 48, 14);
    glowDot(ctx, 38, 47, 7, '#fff3c0', 'rgba(255,170,60,0)');
    glowDot(ctx, 62, 47, 7, '#fff3c0', 'rgba(255,170,60,0)');
    ctx.strokeStyle = 'rgba(255,150,50,0.9)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(36, 66); ctx.lineTo(44, 72); ctx.lineTo(56, 70); ctx.lineTo(64, 76); ctx.stroke();
    ctx.fillStyle = '#5a8a3a'; ctx.beginPath(); ctx.ellipse(40, 18, 12, 4, -0.3, 0, TAU); ctx.fill();
  },
};

export function renderSkillIcon(id, size = 96) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.scale(size / 100, size / 100);
  (DRAW[id] || DRAW.nova)(ctx);
  return c;
}
export const HAS_ICON = (id) => !!DRAW[id];
