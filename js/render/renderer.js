// 主渲染器：把游戏状态画到 canvas 上
import { WORLD_W, WORLD_H } from '../data/maps.js';
import { renderTerrain, renderVignette } from './terrain.js';
import { drawEnemy, drawTower, drawHero, drawAlly, drawCore, drawPortal, shadow, glow } from './sprites.js';
import { TAU, rgba, rand, clamp } from '../util.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.terrain = null;
    this.terrainKey = '';
    this.vignette = null;
    this.ambient = [];
    this.view = { scale: 1, ox: 0, oy: 0, dpr: 1, w: 1, h: 1 };
  }

  setView(v) {
    this.view = v;
    this.canvas.width = Math.round(v.w * v.dpr);
    this.canvas.height = Math.round(v.h * v.dpr);
    this.canvas.style.width = v.w + 'px';
    this.canvas.style.height = v.h + 'px';
    this.terrainKey = '';
  }

  ensureTerrain(game) {
    const v = this.view;
    const px = v.scale * v.dpr;
    const key = `${game.mapIndex}:${px.toFixed(3)}`;
    if (key === this.terrainKey) return;
    this.terrainKey = key;
    this.terrain = renderTerrain(game.map, px);
    this.vignette = renderVignette(Math.round(WORLD_W * px), Math.round(WORLD_H * px));
    this.entries = game.map.paths.map((p) => {
      for (const [x, y] of p.pts) if (x > 24 && x < WORLD_W - 24 && y > 24 && y < WORLD_H - 24) return { x, y };
      return { x: p.pts[0][0], y: p.pts[0][1] };
    });
    // 合并重合的入口
    this.entries = this.entries.filter((e, i) => this.entries.findIndex((o) => Math.hypot(o.x - e.x, o.y - e.y) < 40) === i);
    this.initAmbient(game.theme.ambient);
  }

  initClouds() {
    if (!this.cloudImg) {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 160;
      const g = c.getContext('2d');
      for (const [x, y, r] of [[80, 85, 60], [130, 70, 70], [180, 90, 55], [120, 105, 50], [60, 100, 40], [200, 75, 40]]) {
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, 'rgba(0,0,0,0.5)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr;
        g.fillRect(0, 0, 256, 160);
      }
      this.cloudImg = c;
    }
    this.clouds = Array.from({ length: 4 }, (_, i) => ({ x: rand(-200, WORLD_W), y: i * 340 + rand(-60, 60), s: rand(1.4, 2.4), v: rand(8, 16) }));
  }

  drawClouds(ctx, dt, theme) {
    if (!this.clouds) this.initClouds();
    const a = theme.deco === 'lava' ? 0.1 : theme.deco === 'frost' ? 0.12 : 0.16;
    ctx.globalAlpha = a;
    for (const c of this.clouds) {
      c.x += c.v * dt;
      const w = 256 * c.s, hh = 160 * c.s;
      if (c.x > WORLD_W + 40) { c.x = -w - 40; c.y = rand(-60, WORLD_H - 60); }
      ctx.drawImage(this.cloudImg, c.x, c.y, w, hh);
    }
    ctx.globalAlpha = 1;
  }

  initAmbient(kind) {
    this.ambientKind = kind;
    this.ambient = [];
    const n = kind === 'snow' ? 70 : kind === 'sand' ? 45 : kind === 'embers' ? 50 : 30;
    for (let i = 0; i < n; i++) this.ambient.push(this.newAmbient(kind, true));
  }

  newAmbient(kind, anywhere) {
    const p = { x: rand(0, WORLD_W), y: anywhere ? rand(0, WORLD_H) : 0, t: rand(0, 10), s: rand(0.6, 1.4) };
    if (kind === 'snow') { p.y = anywhere ? p.y : -10; p.vx = rand(-12, 12); p.vy = rand(30, 60); }
    else if (kind === 'sand') { p.x = anywhere ? p.x : -10; p.vx = rand(60, 130); p.vy = rand(-8, 8); }
    else if (kind === 'embers') { p.y = anywhere ? p.y : WORLD_H + 10; p.vx = rand(-10, 10); p.vy = rand(-50, -20); }
    else { p.vx = rand(-12, 12); p.vy = rand(-12, 12); }
    return p;
  }

  updateAmbient(dt) {
    const k = this.ambientKind;
    for (let i = 0; i < this.ambient.length; i++) {
      const p = this.ambient[i];
      p.t += dt;
      if (k === 'fireflies') {
        p.vx += rand(-30, 30) * dt; p.vy += rand(-30, 30) * dt;
        p.vx = clamp(p.vx, -20, 20); p.vy = clamp(p.vy, -20, 20);
      } else if (k === 'snow') p.vx += Math.sin(p.t * 1.3) * 6 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.x < -20 || p.x > WORLD_W + 20 || p.y < -20 || p.y > WORLD_H + 20) {
        this.ambient[i] = k === 'fireflies' ? this.newAmbient(k, true) : this.newAmbient(k, false);
      }
    }
  }

  drawAmbient(ctx) {
    const k = this.ambientKind;
    ctx.globalCompositeOperation = k === 'snow' || k === 'sand' ? 'source-over' : 'lighter';
    for (const p of this.ambient) {
      if (k === 'fireflies') {
        const a = 0.4 + Math.sin(p.t * 3) * 0.4;
        if (a <= 0) continue;
        glow(ctx, p.x, p.y, 8 * p.s, '#e6ff8c', a);
        ctx.globalCompositeOperation = 'lighter';
      } else if (k === 'snow') {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath(); ctx.arc(p.x, p.y, 1.6 * p.s, 0, TAU); ctx.fill();
      } else if (k === 'sand') {
        ctx.strokeStyle = 'rgba(255,235,190,0.35)';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - 10 * p.s, p.y); ctx.stroke();
      } else {
        const a = 0.5 + Math.sin(p.t * 5) * 0.3;
        ctx.fillStyle = `rgba(255,${120 + Math.floor(p.s * 60)},40,${a})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, 1.8 * p.s, 0, TAU); ctx.fill();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  draw(game, ui, time, realDt) {
    const ctx = this.ctx;
    const v = this.view;
    this.ensureTerrain(game);
    this.updateAmbient(realDt);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = game.theme.bg;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    let sx = 0, sy = 0;
    if (game.shakeAmt > 0 && ui.shakeEnabled !== false) { sx = rand(-1, 1) * game.shakeAmt; sy = rand(-1, 1) * game.shakeAmt; }
    const s = v.scale * v.dpr;
    ctx.setTransform(s, 0, 0, s, (v.ox + sx * v.scale) * v.dpr, (v.oy + sy * v.scale) * v.dpr);

    // 地形
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 30;
    ctx.drawImage(this.terrain, 0, 0, WORLD_W, WORLD_H);
    ctx.restore();

    this.drawGroundFx(ctx, game, time);
    game.fx.drawDecals(ctx);

    // 传送门
    for (const e of this.entries) drawPortal(ctx, e.x, e.y, time, game.waveSpawning);

    // 选中/预览
    this.drawSelection(ctx, game, ui, time);

    // 区域效果（地面层）
    for (const z of game.zones) this.drawZone(ctx, z, time, game);

    // Y 排序绘制
    const list = [];
    for (const t of game.towers) list.push({ y: t.y, k: 0, o: t });
    for (const e of game.enemies) if (!e.flying) list.push({ y: e.y, k: 1, o: e });
    if (game.hero && !game.hero.dead) list.push({ y: game.hero.y, k: 2, o: game.hero });
    for (const a of game.allies) if (a.kind === 'golem') list.push({ y: a.y, k: 3, o: a });
    list.push({ y: game.map.core.y, k: 4 });
    list.sort((a, b) => a.y - b.y);
    for (const it of list) {
      if (it.k === 0) drawTower(ctx, it.o, time, ui.selectedTower === it.o);
      else if (it.k === 1) drawEnemy(ctx, it.o, time);
      else if (it.k === 2) drawHero(ctx, it.o, time);
      else if (it.k === 3) drawAlly(ctx, it.o, time);
      else drawCore(ctx, game.map.core.x, game.map.core.y, time, game.lives / game.maxLives);
    }

    // 光束
    for (const t of game.towers) {
      if (t.beamTarget && !t.beamTarget.dead) this.drawBeam(ctx, t, t.beamTarget, time);
    }

    // 投射物
    for (const p of game.projectiles) this.drawProjectile(ctx, p, time);

    // 云影（飘过地面与单位）
    this.drawClouds(ctx, realDt, game.theme);

    // 飞行单位
    for (const e of game.enemies) if (e.flying) drawEnemy(ctx, e, time);
    for (const a of game.allies) if (a.kind !== 'golem') drawAlly(ctx, a, time);

    // 特效与粒子
    game.fx.draw(ctx, time);
    game.particles.draw(ctx, false);
    game.particles.draw(ctx, true);

    this.drawAmbient(ctx);

    // 移动标记
    if (ui.moveMarker && ui.moveMarker.t > 0) {
      const m = ui.moveMarker;
      const k = m.t;
      ctx.strokeStyle = rgba(game.hero.def.color, k);
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(m.x, m.y, 18 * (1.4 - k * 0.4), 8 * (1.4 - k * 0.4), 0, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(m.x, m.y - 4); ctx.lineTo(m.x - 5, m.y - 14 - k * 4); ctx.lineTo(m.x + 5, m.y - 14 - k * 4); ctx.closePath();
      ctx.fillStyle = rgba(game.hero.def.color, k); ctx.fill();
    }

    game.fx.drawCoins(ctx);
    game.fx.drawTexts(ctx);

    // 暗角
    ctx.drawImage(this.vignette, 0, 0, WORLD_W, WORLD_H);

    // 生命危急：心跳般的红色暗角
    if (game.lives <= 5 && game.state === 'playing') {
      const beat = Math.pow(Math.max(0, Math.sin(time * 5.2)), 6);
      const g2 = ctx.createRadialGradient(WORLD_W / 2, WORLD_H / 2, WORLD_H * 0.32, WORLD_W / 2, WORLD_H / 2, WORLD_H * 0.72);
      g2.addColorStop(0, 'rgba(255,0,0,0)');
      g2.addColorStop(1, `rgba(200,0,0,${0.18 + beat * 0.22})`);
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }
    // 受伤红闪
    if (game.flashT > 0) {
      const a = game.flashT * 0.8;
      const g = ctx.createRadialGradient(WORLD_W / 2, WORLD_H / 2, WORLD_H * 0.3, WORLD_W / 2, WORLD_H / 2, WORLD_H * 0.7);
      g.addColorStop(0, 'rgba(255,0,0,0)');
      g.addColorStop(1, `rgba(255,30,30,${a})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }
  }

  drawGroundFx(ctx, game, time) {
    const th = game.theme;
    if (th.pool === 'lava' || th.pool === 'water' || th.pool === 'oasis') {
      for (const p of game.def.pools || []) {
        if (th.pool === 'lava') {
          ctx.globalCompositeOperation = 'lighter';
          const a = 0.25 + Math.sin(time * 1.5 + p.x) * 0.12;
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.rx * 1.6);
          g.addColorStop(0, `rgba(255,140,40,${a})`);
          g.addColorStop(1, 'rgba(255,80,20,0)');
          ctx.fillStyle = g;
          ctx.fillRect(p.x - p.rx * 1.6, p.y - p.rx * 1.6, p.rx * 3.2, p.rx * 3.2);
          ctx.globalCompositeOperation = 'source-over';
          if (Math.random() < 0.04) game.particles.burst(p.x + rand(-p.rx, p.rx) * 0.6, p.y + rand(-p.ry, p.ry) * 0.5, 1, { color: ['#ffcf6a', '#ff7a1f'], speed: 20, vy: -40, life: 1, size: 3, additive: true, drag: 0.5 });
        } else {
          ctx.strokeStyle = `rgba(255,255,255,${0.18 + Math.sin(time * 2 + p.y) * 0.1})`;
          ctx.lineWidth = 1.5;
          const k = (time * 0.3 + p.x * 0.01) % 1;
          ctx.beginPath(); ctx.ellipse(p.x, p.y, p.rx * (0.3 + k * 0.6), p.ry * (0.3 + k * 0.6), 0, 0, TAU); ctx.stroke();
        }
      }
    }
  }

  drawSelection(ctx, game, ui, time) {
    const pulse = 0.5 + Math.sin(time * 5) * 0.25;
    if (ui.tutStep === 0 && ui.tutSpot && !ui.selectedSpot) {
      const sp = ui.tutSpot;
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(255,220,120,${0.5 + pulse * 0.5})`;
      ctx.lineWidth = 4;
      const k = (time * 1.2) % 1;
      ctx.beginPath(); ctx.ellipse(sp.x, sp.y, 36 + k * 18, 17 + k * 9, 0, 0, TAU); ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
    }
    // 可建造的空石台：金币足够时微微发光
    if (game.state === 'playing' && ui.hintSpots !== false && game.waveIdx >= -1) {
      const minCost = game.cost(70);
      if (game.gold >= minCost) {
        const a = 0.18 + Math.sin(time * 2.4) * 0.08;
        for (const sp of game.spots) {
          if (sp.tower || sp === ui.selectedSpot) continue;
          glow(ctx, sp.x, sp.y - 2, 30, game.theme.accent, a);
        }
      }
    }
    if (ui.selectedSpot) {
      const sp = ui.selectedSpot;
      glow(ctx, sp.x, sp.y, 44, '#ffe9a8', 0.4 + pulse * 0.2);
      ctx.strokeStyle = `rgba(255,230,140,${0.6 + pulse * 0.4})`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(sp.x, sp.y, 38, 19, 0, 0, TAU); ctx.stroke();
    }
    if (ui.selectedTower) {
      const t = ui.selectedTower;
      ctx.strokeStyle = `rgba(255,240,190,${0.55 + pulse * 0.45})`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(t.x, t.y + 2, 42, 20, 0, 0, TAU); ctx.stroke();
    }
    if (ui.rangePreview) {
      const r = ui.rangePreview;
      const col = r.color || '#ffffff';
      const gr = ctx.createRadialGradient(r.x, r.y, r.r * 0.55, r.x, r.y, r.r);
      gr.addColorStop(0, rgba(col, 0.02));
      gr.addColorStop(1, rgba(col, 0.2));
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(col, 0.75);
      ctx.lineWidth = 2.5;
      ctx.setLineDash([10, 7]);
      ctx.lineDashOffset = -time * 24;
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
    }
    // 施法指示器
    const tg = ui.targeting;
    if (tg && game.hero && !game.hero.dead) {
      const h = game.hero;
      const sk = h.def.skills[tg.idx];
      const col = h.def.color;
      if (sk.range && sk.target === 'point') {
        ctx.strokeStyle = rgba(col, 0.45);
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath(); ctx.arc(h.x, h.y, sk.range, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
      }
      if (tg.x !== undefined) {
        let x = tg.x, y = tg.y;
        if (sk.target === 'point' && sk.range) {
          const d = Math.hypot(x - h.x, y - h.y);
          if (d > sk.range) { x = h.x + ((x - h.x) / d) * sk.range; y = h.y + ((y - h.y) / d) * sk.range; }
        }
        if (sk.target === 'dir') {
          const a = Math.atan2(y - h.y, x - h.x);
          ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(a);
          ctx.fillStyle = rgba(col, 0.25);
          ctx.fillRect(0, -sk.radius, 640, sk.radius * 2);
          ctx.strokeStyle = rgba(col, 0.7); ctx.lineWidth = 2;
          ctx.strokeRect(0, -sk.radius, 640, sk.radius * 2);
          ctx.restore();
        } else if (sk.id === 'dash') {
          ctx.strokeStyle = rgba(col, 0.6); ctx.lineWidth = sk.radius * 1.6; ctx.lineCap = 'round';
          ctx.globalAlpha = 0.35;
          ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.lineTo(x, y); ctx.stroke();
          ctx.globalAlpha = 1;
        }
        if (sk.radius && sk.target !== 'dir') {
          const r = sk.radius;
          ctx.fillStyle = rgba(col, 0.2 + pulse * 0.1);
          ctx.strokeStyle = rgba(col, 0.9);
          ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.stroke();
        }
      }
      if (sk.target === 'self' && sk.radius) {
        ctx.fillStyle = rgba(col, 0.15);
        ctx.strokeStyle = rgba(col, 0.8);
        ctx.beginPath(); ctx.arc(h.x, h.y, sk.radius, 0, TAU); ctx.fill(); ctx.stroke();
      }
    }
    // 英雄光环范围（霜语）
    const h = game.hero;
    if (h && !h.dead && h.st.towerAura) {
      ctx.strokeStyle = `rgba(150,230,255,${0.12 + pulse * 0.06})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(h.x, h.y, h.st.towerAuraR, 0, TAU); ctx.stroke();
    }
  }

  drawZone(ctx, z, time, game) {
    const k = z.t / z.dur;
    const fade = Math.min(1, (1 - k) * 4, z.t * 6);
    if (z.kind === 'fire') {
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(z.x, z.y, 0, z.x, z.y, z.r);
      g.addColorStop(0, `rgba(255,170,60,${0.45 * fade})`);
      g.addColorStop(0.7, `rgba(255,80,20,${0.25 * fade})`);
      g.addColorStop(1, 'rgba(255,60,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(z.x, z.y, z.r, z.r * 0.75, 0, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      if (Math.random() < 0.6) {
        const a = rand(0, TAU), r = Math.sqrt(Math.random()) * z.r;
        game.particles.burst(z.x + Math.cos(a) * r, z.y + Math.sin(a) * r * 0.75, 1, { color: ['#ffcf6a', '#ff7a1f', '#ff4a1a'], speed: 20, vy: -70, life: 0.6, size: 5, additive: true, drag: 0.5 });
      }
    } else if (z.kind === 'blizzard') {
      ctx.fillStyle = `rgba(200,240,255,${0.18 * fade})`;
      ctx.strokeStyle = `rgba(230,250,255,${0.6 * fade})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.save(); ctx.translate(z.x, z.y); ctx.rotate(time * 1.5);
      ctx.strokeStyle = `rgba(255,255,255,${0.35 * fade})`; ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(0, 0, z.r * (0.4 + i * 0.2), i * 2, i * 2 + 2.2); ctx.stroke(); }
      ctx.restore();
      for (let i = 0; i < 3; i++) {
        const a = rand(0, TAU), r = Math.sqrt(Math.random()) * z.r;
        game.particles.burst(z.x + Math.cos(a) * r, z.y + Math.sin(a) * r - 40, 1, { color: ['#ffffff', '#d4f6ff'], speed: 30, vy: 120, life: 0.4, size: 2.5, drag: 0 });
      }
    } else if (z.kind === 'starfall') {
      ctx.strokeStyle = `rgba(160,255,210,${0.5 * fade})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 6]);
      ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
    } else if (z.kind === 'whirl') {
      if (Math.random() < 0.8) {
        const a = rand(0, TAU);
        game.particles.burst(z.x + Math.cos(a) * 50, z.y + Math.sin(a) * 22 - 14, 1, { color: ['#ffcf6a', '#ff7a1f'], speed: 40, life: 0.4, size: 4, additive: true });
      }
    }
  }

  drawBeam(ctx, t, e, time) {
    const x1 = t.x, y1 = t.y - 72, x2 = e.x, y2 = e.y - (e.flying ? 30 : 12);
    const ramp = Math.min(1, t.beamT / (t.tierData.rampTime || 3));
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const [w, a, c] of [[14 + ramp * 10, 0.18, '#ff6bf0'], [6 + ramp * 4, 0.5, '#c86bff'], [2 + ramp * 1.5, 0.95, '#ffffff']]) {
      ctx.strokeStyle = rgba(c, a * (0.8 + Math.sin(time * 30) * 0.2));
      ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
    const g = ctx.createRadialGradient(x2, y2, 0, x2, y2, 20 + ramp * 14);
    g.addColorStop(0, 'rgba(255,200,255,0.8)');
    g.addColorStop(1, 'rgba(200,100,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x2, y2, 20 + ramp * 14, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }

  drawProjectile(ctx, p, time) {
    if (p.delay > 0) return;
    switch (p.kind) {
      case 'arrow':
      case 'heroArrow': {
        ctx.save(); ctx.translate(p.vx0 ?? p.x, p.vy0 ?? p.y); ctx.rotate(p.angle);
        if (p.kind === 'heroArrow') {
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = 'rgba(120,255,180,0.5)'; ctx.lineWidth = 5;
          ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(4, 0); ctx.stroke();
          ctx.globalCompositeOperation = 'source-over';
        }
        ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(6, 0); ctx.stroke();
        ctx.fillStyle = '#d8d8e0';
        ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(4, -3); ctx.lineTo(4, 3); ctx.fill();
        ctx.fillStyle = '#f4f0e8';
        ctx.fillRect(-13, -2.5, 4, 1.5); ctx.fillRect(-13, 1, 4, 1.5);
        ctx.restore();
        break;
      }
      case 'bolt': {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(160,230,255,0.6)'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(8, 0); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(10, 0); ctx.stroke();
        ctx.globalCompositeOperation = 'source-over';
        ctx.restore();
        break;
      }
      case 'shell': {
        shadow(ctx, p.gx, p.gy, 7, 0.25 * (1 - p.h / 140));
        const g = ctx.createRadialGradient(p.x - 2, p.y - 2, 1, p.x, p.y, 8);
        g.addColorStop(0, '#8a8a9a'); g.addColorStop(1, '#1a1a22');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(p.x, p.y, 7, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,180,80,0.9)';
        ctx.beginPath(); ctx.arc(p.x + Math.cos(time * 30) * 2, p.y - 6, 2, 0, TAU); ctx.fill();
        break;
      }
      case 'missile': {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalCompositeOperation = 'source-over';
        glow(ctx, -9, 0, 12, '#ffb347', 0.9);
        ctx.fillStyle = '#d8d8e0'; ctx.fillRect(-6, -2.5, 12, 5);
        ctx.fillStyle = '#e83a2a'; ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(6, -2.5); ctx.lineTo(6, 2.5); ctx.fill();
        ctx.restore();
        break;
      }
      case 'orb':
      case 'shard':
      case 'venom':
      case 'heroFrost': {
        const col = p.kind === 'orb' ? '#c89bff' : p.kind === 'venom' ? '#9dff5a' : '#9fe8ff';
        const r = p.kind === 'orb' ? 8 : 6;
        ctx.globalCompositeOperation = 'lighter';
        // 拖尾
        const tr = p.trail;
        for (let i = 0; i < tr.length; i += 2) {
          const k = i / tr.length;
          ctx.fillStyle = rgba(col, 0.25 * k);
          ctx.beginPath(); ctx.arc(tr[i], tr[i + 1], r * k, 0, TAU); ctx.fill();
        }
        ctx.globalCompositeOperation = 'source-over';
        glow(ctx, p.x, p.y, r * 2.4, col, 0.95);
        glow(ctx, p.x, p.y, r * 0.9, '#ffffff', 0.9);
        break;
      }
    }
  }
}
