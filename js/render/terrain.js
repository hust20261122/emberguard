// 预渲染关卡地形（静态层）
import { WORLD_W, WORLD_H } from '../data/maps.js';
import { mulberry32, TAU, rgba, shade } from '../util.js';

export function renderTerrain(map, pxScale) {
  const W = Math.round(WORLD_W * pxScale), H = Math.round(WORLD_H * pxScale);
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.scale(pxScale, pxScale);
  const th = map.theme;
  const rnd = mulberry32(map.def.seed * 31 + 7);
  const R = (a, b) => a + rnd() * (b - a);

  // 底色渐变
  const bg = ctx.createLinearGradient(0, 0, WORLD_W, WORLD_H);
  bg.addColorStop(0, shade(th.ground, 0.06));
  bg.addColorStop(1, shade(th.ground, -0.12));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // 柔和色块
  for (let i = 0; i < 220; i++) {
    const x = R(-50, WORLD_W + 50), y = R(-50, WORLD_H + 50), r = R(30, 140);
    const col = th.grounds[Math.floor(rnd() * th.grounds.length)];
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(col, R(0.25, 0.5)));
    g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // 地表细节
  detailLayer(ctx, th, R, rnd);

  // 水池 / 熔岩池
  for (const p of map.def.pools || []) drawPool(ctx, th, p, R);

  // 道路
  drawPaths(ctx, map, th, R);

  // 建塔位
  for (const s of map.spots) drawSpotBase(ctx, s.x, s.y, th);

  // 装饰物（避开道路与塔位）
  const decos = [];
  const tries = 900;
  const avoid = (x, y, m) => {
    for (const p of map.paths) if (p.distTo(x, y) < 48 + m) return true;
    for (const s of map.spots) if ((s.x - x) ** 2 + (s.y - y) ** 2 < (52 + m) ** 2) return true;
    if ((map.core.x - x) ** 2 + (map.core.y - y) ** 2 < (95 + m) ** 2) return true;
    for (const p of map.def.pools || []) if (((x - p.x) / (p.rx + 14)) ** 2 + ((y - p.y) / (p.ry + 14)) ** 2 < 1) return true;
    return false;
  };
  for (let i = 0; i < tries; i++) {
    const x = R(-20, WORLD_W + 20), y = R(-10, WORLD_H + 20);
    const kind = pickDeco(th.deco, rnd);
    const m = kind.size;
    if (avoid(x, y, m * 0.5)) continue;
    if (decos.some((d) => (d.x - x) ** 2 + (d.y - y) ** 2 < ((d.size + m) * 0.55) ** 2)) continue;
    decos.push({ x, y, ...kind, seed: rnd() });
    if (decos.length > 140) break;
  }
  decos.sort((a, b) => a.y - b.y);
  for (const d of decos) drawDeco(ctx, d, th, mulberry32(Math.floor(d.seed * 1e6)));

  return c;
}

function detailLayer(ctx, th, R, rnd) {
  const n = th.deco === 'lava' ? 900 : 1800;
  for (let i = 0; i < n; i++) {
    const x = R(0, WORLD_W), y = R(0, WORLD_H);
    if (th.deco === 'forest') {
      ctx.strokeStyle = rgba(rnd() < 0.5 ? '#86c45a' : '#2f5a26', R(0.3, 0.6));
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + R(-2, 2), y - R(3, 7)); ctx.stroke();
    } else if (th.deco === 'desert') {
      ctx.fillStyle = rgba(rnd() < 0.5 ? '#f4d49a' : '#a87440', R(0.2, 0.45));
      ctx.fillRect(x, y, R(1, 2.5), R(1, 2));
      if (i % 40 === 0) {
        ctx.strokeStyle = rgba('#b88448', 0.25); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x - 30, y); ctx.quadraticCurveTo(x, y - 8, x + 34, y + 2); ctx.stroke();
      }
    } else if (th.deco === 'frost') {
      ctx.fillStyle = rgba(rnd() < 0.6 ? '#ffffff' : '#a8c0d4', R(0.3, 0.6));
      ctx.beginPath(); ctx.arc(x, y, R(0.6, 1.8), 0, TAU); ctx.fill();
    } else {
      ctx.fillStyle = rgba(rnd() < 0.7 ? '#1a1010' : '#6a3a2a', R(0.3, 0.6));
      ctx.fillRect(x, y, R(1, 3), R(1, 2));
      if (i % 30 === 0) {
        // 熔岩裂缝
        ctx.strokeStyle = rgba('#ff5a1f', R(0.25, 0.5)); ctx.lineWidth = R(1, 2.2);
        ctx.beginPath(); ctx.moveTo(x, y);
        let px = x, py = y;
        for (let k = 0; k < 4; k++) { px += R(-14, 14); py += R(-10, 10); ctx.lineTo(px, py); }
        ctx.stroke();
      }
    }
  }
}

function drawPool(ctx, th, p, R) {
  ctx.save();
  ctx.translate(p.x, p.y);
  const kind = th.pool;
  const rim = kind === 'lava' ? '#1a0e0c' : kind === 'ice' ? '#9ab4c8' : kind === 'oasis' ? '#a07444' : '#3a5a2a';
  ctx.fillStyle = rim;
  ctx.beginPath(); ctx.ellipse(0, 0, p.rx + 8, p.ry + 6, 0, 0, TAU); ctx.fill();
  let g;
  if (kind === 'lava') {
    g = ctx.createRadialGradient(0, 0, 0, 0, 0, p.rx);
    g.addColorStop(0, '#ffe08a'); g.addColorStop(0.4, '#ff7a1f'); g.addColorStop(1, '#a02a0a');
  } else if (kind === 'ice') {
    g = ctx.createLinearGradient(-p.rx, -p.ry, p.rx, p.ry);
    g.addColorStop(0, '#e8f8ff'); g.addColorStop(0.5, '#a8d8f0'); g.addColorStop(1, '#6aa8d0');
  } else {
    g = ctx.createRadialGradient(-p.rx * 0.3, -p.ry * 0.3, 0, 0, 0, p.rx);
    g.addColorStop(0, '#7fd8e8'); g.addColorStop(0.6, '#3a9ab8'); g.addColorStop(1, '#1f5a7a');
  }
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(0, 0, p.rx, p.ry, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = kind === 'lava' ? 'rgba(255,240,180,0.5)' : 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.ellipse(R(-p.rx * 0.4, p.rx * 0.3), R(-p.ry * 0.4, p.ry * 0.3), p.rx * R(0.15, 0.3), p.ry * 0.1, 0, 0, TAU); ctx.stroke();
  }
  if (kind === 'oasis' || kind === 'water') {
    for (let i = 0; i < 4; i++) {
      const a = R(0, TAU);
      drawReed(ctx, Math.cos(a) * (p.rx + 2), Math.sin(a) * (p.ry + 2), R);
    }
  }
  ctx.restore();
}

function drawReed(ctx, x, y, R) {
  ctx.strokeStyle = '#4a7a2a'; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.moveTo(x + i * 3 - 3, y); ctx.quadraticCurveTo(x + i * 4 - 4, y - 10, x + i * 5 - 6 + R(-2, 2), y - R(14, 20)); ctx.stroke();
  }
}

function strokePath(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.stroke();
}

function drawPaths(ctx, map, th, R) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // 阴影 / 外缘
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 16;
  ctx.strokeStyle = th.pathEdge;
  ctx.lineWidth = 70;
  for (const p of map.paths) strokePath(ctx, p.pts);
  ctx.restore();
  ctx.strokeStyle = shade(th.path, -0.12);
  ctx.lineWidth = 62;
  for (const p of map.paths) strokePath(ctx, p.pts);
  ctx.strokeStyle = th.path;
  ctx.lineWidth = 54;
  for (const p of map.paths) strokePath(ctx, p.pts);
  ctx.strokeStyle = rgba('#ffffff', th.deco === 'lava' ? 0.04 : 0.1);
  ctx.lineWidth = 24;
  for (const p of map.paths) strokePath(ctx, p.pts);

  // 石子 / 车辙
  const tmp = {};
  for (const p of map.paths) {
    for (let d = 0; d < p.length; d += 5) {
      p.at(d, tmp);
      const off = R(-24, 24);
      const x = tmp.x + tmp.nx * off, y = tmp.y + tmp.ny * off;
      ctx.fillStyle = rgba(R(0, 1) < 0.5 ? th.pathDetail : shade(th.path, 0.2), R(0.4, 0.8));
      ctx.beginPath();
      ctx.ellipse(x, y, R(1, 3.2), R(0.8, 2.2), R(0, 3), 0, TAU);
      ctx.fill();
    }
    if (th.deco === 'frost') {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        for (let d = 0; d < p.length; d += 10) {
          p.at(d, tmp);
          const x = tmp.x + tmp.nx * 30 * side, y = tmp.y + tmp.ny * 30 * side;
          if (d === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }
  }
}

function drawSpotBase(ctx, x, y, th) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(0, 4, 36, 17, 0, 0, TAU); ctx.fill();
  const g = ctx.createRadialGradient(-8, -6, 2, 0, 0, 34);
  const base = th.deco === 'lava' ? '#5a4a44' : th.deco === 'frost' ? '#a8b8c8' : th.deco === 'desert' ? '#c8a878' : '#9a8a72';
  g.addColorStop(0, shade(base, 0.3));
  g.addColorStop(1, shade(base, -0.3));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(0, 0, 33, 16, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = rgba('#000000', 0.25); ctx.lineWidth = 1.2;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * 18, Math.sin(a) * 8.5); ctx.lineTo(Math.cos(a) * 33, Math.sin(a) * 16); ctx.stroke();
  }
  ctx.beginPath(); ctx.ellipse(0, 0, 18, 8.5, 0, 0, TAU); ctx.stroke();
  ctx.fillStyle = rgba(shade(base, -0.4), 0.6);
  ctx.beginPath(); ctx.ellipse(0, 0, 17, 8, 0, 0, TAU); ctx.fill();
  ctx.restore();
}

function pickDeco(theme, rnd) {
  const r = rnd();
  switch (theme) {
    case 'forest':
      if (r < 0.5) return { kind: 'tree', size: 50 };
      if (r < 0.72) return { kind: 'bush', size: 26 };
      if (r < 0.88) return { kind: 'flowers', size: 16 };
      return { kind: 'rock', size: 22 };
    case 'desert':
      if (r < 0.3) return { kind: 'cactus', size: 30 };
      if (r < 0.6) return { kind: 'rock', size: 28 };
      if (r < 0.75) return { kind: 'palm', size: 44 };
      if (r < 0.88) return { kind: 'bones', size: 18 };
      return { kind: 'dryBush', size: 18 };
    case 'frost':
      if (r < 0.55) return { kind: 'pine', size: 46 };
      if (r < 0.75) return { kind: 'iceRock', size: 26 };
      if (r < 0.9) return { kind: 'crystal', size: 20 };
      return { kind: 'snowBush', size: 20 };
    default:
      if (r < 0.35) return { kind: 'obsidian', size: 30 };
      if (r < 0.6) return { kind: 'deadTree', size: 38 };
      if (r < 0.8) return { kind: 'rock', size: 26 };
      return { kind: 'skull', size: 16 };
  }
}

function drawDeco(ctx, d, th, rnd) {
  const R = (a, b) => a + rnd() * (b - a);
  const { x, y } = d;
  const s = R(0.8, 1.25);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const sh = (rx) => { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(4, 2, rx, rx * 0.4, 0, 0, TAU); ctx.fill(); };
  switch (d.kind) {
    case 'tree': {
      sh(26);
      ctx.fillStyle = '#5a3a22'; ctx.fillRect(-4, -18, 8, 18);
      const greens = ['#2f6a2a', '#3f8a32', '#57a83e', '#78c44e'];
      const blobs = [[0, -34, 22], [-14, -26, 15], [14, -26, 15], [-6, -44, 14], [8, -42, 13]];
      for (let i = 0; i < greens.length; i++) {
        ctx.fillStyle = greens[i];
        for (const [bx, by, br] of blobs) {
          ctx.beginPath(); ctx.arc(bx - i * 1.5 + 2, by - i * 2.2 + 3, br * (1 - i * 0.18), 0, TAU); ctx.fill();
        }
      }
      if (rnd() < 0.3) { ctx.fillStyle = '#e8483a'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(R(-14, 14), R(-48, -24), 2.2, 0, TAU); ctx.fill(); } }
      break;
    }
    case 'bush': {
      sh(16);
      for (const [c, k] of [['#2f6a2a', 0], ['#4a9a3a', 1], ['#6ab84a', 2]]) {
        ctx.fillStyle = c;
        ctx.beginPath(); ctx.arc(-6 + k, -8 - k * 2, 10 - k * 2, 0, TAU); ctx.arc(6 - k, -8 - k * 2, 9 - k * 2, 0, TAU); ctx.arc(0, -14 - k * 2, 9 - k * 2, 0, TAU); ctx.fill();
      }
      break;
    }
    case 'flowers': {
      const cols = ['#ffd84a', '#ff7aa8', '#ffffff', '#b48aff'];
      const c = cols[Math.floor(rnd() * cols.length)];
      for (let i = 0; i < 6; i++) {
        const fx = R(-12, 12), fy = R(-6, 6);
        ctx.strokeStyle = '#3f7a2a'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy - 5); ctx.stroke();
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(fx, fy - 6, 2.4, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffeb8a'; ctx.beginPath(); ctx.arc(fx, fy - 6, 0.9, 0, TAU); ctx.fill();
      }
      break;
    }
    case 'rock': {
      sh(16);
      const base = th.deco === 'lava' ? '#3a2e2c' : th.deco === 'desert' ? '#a8845a' : '#8a8478';
      const g = ctx.createLinearGradient(-12, -20, 12, 0);
      g.addColorStop(0, shade(base, 0.3)); g.addColorStop(1, shade(base, -0.3));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(-15, 0); ctx.lineTo(-12, -12); ctx.lineTo(-3, -19); ctx.lineTo(9, -15); ctx.lineTo(15, -4); ctx.lineTo(12, 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.15)';
      ctx.beginPath(); ctx.moveTo(-12, -12); ctx.lineTo(-3, -19); ctx.lineTo(0, -10); ctx.closePath(); ctx.fill();
      if (th.deco === 'forest' && rnd() < 0.5) { ctx.fillStyle = '#5a9a3a'; ctx.beginPath(); ctx.ellipse(-4, -15, 6, 2.5, -0.3, 0, TAU); ctx.fill(); }
      break;
    }
    case 'cactus': {
      sh(12);
      ctx.fillStyle = '#4a8a3a';
      const rr = (x0, y0, w, h) => { ctx.beginPath(); ctx.moveTo(x0 - w / 2, y0); ctx.lineTo(x0 - w / 2, y0 - h + w / 2); ctx.arc(x0, y0 - h + w / 2, w / 2, Math.PI, 0); ctx.lineTo(x0 + w / 2, y0); ctx.fill(); };
      rr(0, 0, 10, 34);
      rr(-9, -12, 6, 14); ctx.fillRect(-9, -12, 6, 4);
      rr(9, -16, 6, 12); ctx.fillRect(3, -16, 6, 4);
      ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-1, -2); ctx.lineTo(-1, -30); ctx.stroke();
      if (rnd() < 0.4) { ctx.fillStyle = '#ff7aa8'; ctx.beginPath(); ctx.arc(0, -34, 3, 0, TAU); ctx.fill(); }
      break;
    }
    case 'palm': {
      sh(20);
      ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(6, -24, 2, -44); ctx.stroke();
      ctx.fillStyle = '#4a9a3a';
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        ctx.beginPath(); ctx.moveTo(2, -44);
        ctx.quadraticCurveTo(2 + Math.cos(a) * 16, -54 + Math.sin(a) * 6, 2 + Math.cos(a) * 26, -40 + Math.sin(a) * 8);
        ctx.quadraticCurveTo(2 + Math.cos(a) * 12, -44 + Math.sin(a) * 4, 2, -44);
        ctx.fill();
      }
      break;
    }
    case 'bones': {
      ctx.strokeStyle = '#efe6d0'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-10, -2); ctx.lineTo(8, -6); ctx.moveTo(-6, 3); ctx.lineTo(6, -9); ctx.stroke();
      ctx.fillStyle = '#efe6d0'; ctx.beginPath(); ctx.arc(12, -4, 5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#5a4a3a'; ctx.beginPath(); ctx.arc(13, -5, 1.2, 0, TAU); ctx.fill();
      break;
    }
    case 'dryBush': {
      ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 1.4;
      for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + R(-1.2, 1.2); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * R(8, 15), Math.sin(a) * R(8, 15)); ctx.stroke(); }
      break;
    }
    case 'pine': {
      sh(20);
      ctx.fillStyle = '#5a3a22'; ctx.fillRect(-3, -10, 6, 10);
      const layers = [[-10, 24], [-24, 19], [-37, 14], [-48, 9]];
      for (const [ly, w] of layers) {
        ctx.fillStyle = '#2a5a4a';
        ctx.beginPath(); ctx.moveTo(-w, ly); ctx.lineTo(0, ly - 22); ctx.lineTo(w, ly); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#f4fbff';
        ctx.beginPath(); ctx.moveTo(-w * 0.75, ly - 6); ctx.lineTo(0, ly - 22); ctx.lineTo(w * 0.6, ly - 8); ctx.quadraticCurveTo(0, ly - 12, -w * 0.75, ly - 6); ctx.fill();
      }
      break;
    }
    case 'iceRock': {
      sh(15);
      ctx.fillStyle = '#7a8a9a';
      ctx.beginPath(); ctx.moveTo(-15, 0); ctx.lineTo(-11, -13); ctx.lineTo(-2, -18); ctx.lineTo(10, -14); ctx.lineTo(15, -2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f4fbff';
      ctx.beginPath(); ctx.moveTo(-11, -13); ctx.lineTo(-2, -18); ctx.lineTo(10, -14); ctx.quadraticCurveTo(0, -10, -11, -13); ctx.fill();
      break;
    }
    case 'crystal': {
      ctx.fillStyle = 'rgba(160,220,255,0.85)';
      for (const [cx, h, a] of [[-5, 18, -0.3], [0, 26, 0], [6, 15, 0.35]]) {
        ctx.save(); ctx.translate(cx, 0); ctx.rotate(a);
        ctx.beginPath(); ctx.moveTo(-3, 0); ctx.lineTo(-3, -h + 4); ctx.lineTo(0, -h); ctx.lineTo(3, -h + 4); ctx.lineTo(3, 0); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      break;
    }
    case 'snowBush': {
      ctx.fillStyle = '#e8f2f8';
      ctx.beginPath(); ctx.arc(-6, -6, 9, 0, TAU); ctx.arc(6, -6, 8, 0, TAU); ctx.arc(0, -11, 8, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(120,150,170,0.35)';
      ctx.beginPath(); ctx.ellipse(0, -1, 13, 4, 0, 0, TAU); ctx.fill();
      break;
    }
    case 'obsidian': {
      sh(14);
      for (const [cx, h, a] of [[-6, 22, -0.35], [2, 32, 0.05], [9, 18, 0.4]]) {
        ctx.save(); ctx.translate(cx, 0); ctx.rotate(a);
        const g = ctx.createLinearGradient(-4, -h, 4, 0);
        g.addColorStop(0, '#5a4a6a'); g.addColorStop(1, '#14101a');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(0, -h); ctx.lineTo(5, 0); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(255,100,40,0.5)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(0, -h); ctx.lineTo(0, 0); ctx.stroke();
        ctx.restore();
      }
      break;
    }
    case 'deadTree': {
      sh(14);
      ctx.strokeStyle = '#2a1e1a'; ctx.lineCap = 'round';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(1, -30); ctx.stroke();
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(1, -18); ctx.lineTo(-12, -30); ctx.moveTo(1, -24); ctx.lineTo(12, -36); ctx.moveTo(1, -30); ctx.lineTo(-4, -42); ctx.moveTo(-8, -26); ctx.lineTo(-14, -24); ctx.stroke();
      break;
    }
    case 'skull': {
      ctx.fillStyle = '#d8ccb8';
      ctx.beginPath(); ctx.arc(0, -6, 6, 0, TAU); ctx.fill();
      ctx.fillRect(-3.5, -2, 7, 4);
      ctx.fillStyle = '#2a1a18';
      ctx.beginPath(); ctx.arc(-2.2, -6.5, 1.6, 0, TAU); ctx.arc(2.2, -6.5, 1.6, 0, TAU); ctx.fill();
      break;
    }
  }
  ctx.restore();
}

// 关卡缩略图（地图选择界面）
export function renderThumb(map, w = 180) {
  const scale = w / WORLD_W;
  return renderTerrain(map, scale);
}

export function renderVignette(pxW, pxH) {
  const c = document.createElement('canvas');
  c.width = pxW; c.height = pxH;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(pxW / 2, pxH / 2, Math.min(pxW, pxH) * 0.35, pxW / 2, pxH / 2, Math.max(pxW, pxH) * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.5)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, pxW, pxH);
  return c;
}
