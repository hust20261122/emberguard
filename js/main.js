// 入口：应用外壳、画面布局、主循环、输入
import { Save } from './save.js';
import { AudioEngine } from './audio.js';
import { Renderer } from './render/renderer.js';
import { Game } from './game/game.js';
import { Autopilot } from './game/autopilot.js';
import { HUD } from './ui/hud.js';
import { h, tap } from './ui/dom.js';
import { showTitle, showMapSelect, showHeroSelect } from './ui/screens.js';
import { MAPS, WORLD_W, WORLD_H, MENU_MUSIC } from './data/maps.js';
import { HEROES } from './data/heroes.js';
import { RUNES } from './data/progression.js';

const TIPS = [
  '铁甲虫护甲极高，用奥术塔等魔法伤害对付它。',
  '怨灵魔抗极高，用箭塔、炮塔等物理伤害更有效。',
  '炮塔无法攻击飞行单位，记得准备箭塔或奥术塔。',
  '霜塔的减速能让其他塔多打好几下，性价比很高。',
  '提前召唤下一波可以获得额外金币，但别太贪。',
  '符文祭坛越早建造，回本越快；后期再造就不划算了。',
  '近战英雄可以拦截敌人，把他放在弯道出口效果最好。',
  '邪巫会治疗周围的敌人，用射程远的塔优先点掉它。',
  '每座塔都能切换目标优先级：先头 / 最强 / 最近。',
  '英雄 6 级可以学习大招，关键时刻能扭转战局。',
  '装备和防御塔共用金币：前期先建塔，中期再出装。',
  '霜语站在塔群旁时，会提升附近防御塔的伤害。',
  '覆盖两段道路的建塔位价值最高，优先升级它们。',
  '首领波前会多给你一些准备时间，用来升级关键防御塔。',
  '剧毒藤蔓能削减护甲，和箭塔、炮塔是绝配。',
];

class App {
  constructor() {
    this.canvas = document.getElementById('game');
    this.uiRoot = document.getElementById('ui');
    this.save = new Save();
    this.audio = new AudioEngine();
    this.audio.sfxOn = this.save.data.settings.sfx;
    this.audio.musicOn = this.save.data.settings.music;
    this.renderer = new Renderer(this.canvas);
    this.speed = this.save.data.settings.speed || 1;
    this.game = null;
    this.hud = null;
    this.menuGame = null;
    this.time = 0;
    this.view = { w: 1, h: 1, dpr: 1, scale: 1, ox: 0, oy: 0, top: 0, bottom: 0 };
    this.safe = { top: 0, bottom: 0 };
    this.probe = h('div', { style: { position: 'fixed', left: 0, top: 0, width: '1px', height: '1px', visibility: 'hidden', paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' } });
    document.body.appendChild(this.probe);

    this.bindInput();
    window.addEventListener('resize', () => this.layout());
    window.addEventListener('orientationchange', () => setTimeout(() => this.layout(), 200));
    document.addEventListener('visibilitychange', () => this.onVisibility());
    this.layout();
    showTitle(this);
    this.last = performance.now();
    requestAnimationFrame((t) => this.frame(t));
    const loader = document.getElementById('loading');
    if (loader) loader.remove();
  }

  // ---------------- 布局 ----------------
  layout() {
    const cs = getComputedStyle(this.probe);
    this.safe.top = parseFloat(cs.paddingTop) || 0;
    this.safe.bottom = parseFloat(cs.paddingBottom) || 0;
    const w = window.innerWidth, hh = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const inGame = !!this.game;
    const top = inGame ? 52 + this.safe.top : 0;
    const bottom = inGame ? 92 + this.safe.bottom : 0;
    let scale, ox, oy;
    if (inGame) {
      const availH = hh - top - bottom;
      scale = Math.min(w / WORLD_W, availH / WORLD_H);
      ox = (w - WORLD_W * scale) / 2;
      oy = top + (availH - WORLD_H * scale) / 2;
    } else {
      // 菜单背景：铺满屏幕
      scale = Math.max(w / WORLD_W, hh / WORLD_H);
      ox = (w - WORLD_W * scale) / 2;
      oy = (hh - WORLD_H * scale) / 2;
    }
    this.view = { w, h: hh, dpr, scale, ox, oy, top, bottom };
    this.renderer.setView(this.view);
    document.documentElement.style.setProperty('--safe-top', this.safe.top + 'px');
    document.documentElement.style.setProperty('--safe-bottom', this.safe.bottom + 'px');
    document.body.classList.toggle('landscape-phone', w > hh && hh < 500);
  }

  // ---------------- 屏幕切换 ----------------
  setScreen(el) {
    if (this.screenEl) this.screenEl.remove();
    this.screenEl = el;
    this.uiRoot.appendChild(el);
    requestAnimationFrame(() => el.classList.add('show'));
  }

  // 标题/菜单背景：一场由自动驾驶操控的真实战斗
  setMenuMap(i) {
    if (this.menuGame && this.menuGame.mapIndex === i) return;
    const heroes = ['ember', 'azure', 'frost', 'earth'];
    const g = new Game({ mapIndex: i, heroId: heroes[Math.floor(Math.random() * heroes.length)], difficulty: 'easy', endless: true, settings: { damageNumbers: false, vibrate: false } });
    g.quiet = true;
    g.particles.lowFx = !!this.save.data.settings.lowFx;
    const bot = new Autopilot(g, { eager: true });
    g.gold += 2200;
    for (let k = 0; k < 7; k++) bot.buildOne();
    for (let k = 0; k < 8; k++) {
      const t = g.towers[k % g.towers.length];
      const o = t && t.upgradeOptions();
      if (o && o.length) g.upgrade(t, o[k % o.length]);
    }
    for (const t of g.towers) { t.buildT = 1; t.flash = 0; }
    g.fx.list.length = 0;
    g.particles.list.length = 0;
    g.hero.gainLevels(4);
    g.callNextWave();
    this.menuGame = g;
    this.menuBot = bot;
  }

  startGame(opts) {
    this.audio.unlock();
    if (this.screenEl) { this.screenEl.remove(); this.screenEl = null; }
    this.lastOpts = opts;
    if (this.hud) this.hud.destroy();
    const s = this.save.data;
    this.game = new Game({
      ...opts,
      audio: this.audio,
      talents: s.talents,
      settings: s.settings,
      onEvent: (t, d) => this.hud && this.hud.onGameEvent(t, d),
    });
    this.game.particles.lowFx = !!s.settings.lowFx;
    this.layout();
    this.hud = new HUD(this, this.game);
    this.hud.setSpeed(this.speed);
    s.maps[MAPS[opts.mapIndex].id].plays++;
    s.stats.games++;
    this.save.save();
    this.audio.startMusic(this.game.theme.music);
    this.audio.setIntensity(0);
  }

  restartGame() { if (this.lastOpts) this.startGame(this.lastOpts); }

  quitGame() {
    if (this.hud) this.hud.destroy();
    this.hud = null;
    const mi = this.game ? this.game.mapIndex : 0;
    this.game = null;
    this.audio.setIntensity(0);
    this.audio.startMusic(MENU_MUSIC);
    this.layout();
    showMapSelect(this);
    this.setMenuMap(mi);
  }

  openHeroSelect(mapIndex) {
    if (this.hud) this.hud.destroy();
    this.hud = null;
    this.game = null;
    this.pendingEndless = false;
    this.audio.setIntensity(0);
    this.audio.startMusic(MENU_MUSIC);
    this.layout();
    showHeroSelect(this, mapIndex);
  }

  finishGame(win) {
    const g = this.game;
    if (!g || g.finished) return;
    g.finished = true;
    const s = this.save.data;
    const md = s.maps[g.def.id];
    const unlocks = [];
    let waves = win ? g.totalWaves : Math.max(0, g.waveIdx);
    let glory;
    let firstClear = false;
    if (g.endless) {
      glory = Math.round(waves * 2.5 * g.diff.glory);
      md.bestEndless = Math.max(md.bestEndless, waves);
    } else {
      glory = waves * 2;
      if (win) {
        glory += 10 + g.stars * 4;
        if (!md.cleared) {
          firstClear = true;
          glory += 15;
          md.cleared = true;
          const next = MAPS[g.mapIndex + 1];
          if (next) unlocks.push(`新关卡「${next.name}」`);
          for (const hid in HEROES) if (HEROES[hid].unlock && HEROES[hid].unlock.map === g.mapIndex) unlocks.push(`新英雄「${HEROES[hid].name} · ${HEROES[hid].title}」`);
          unlocks.push(`「${g.def.name}」无尽模式`);
        }
        md.stars = Math.max(md.stars, g.stars);
        if (g.diff.id === 'hard') md.hardStars = Math.max(md.hardStars, g.stars);
        s.stats.wins++;
      }
      glory = Math.round(glory * g.diff.glory);
    }
    s.glory += glory;
    s.totalGlory += glory;
    s.stats.kills += g.stats.kills;
    s.stats.bosses += g.stats.bossKills;
    this.save.save();
    const nextMap = win && !g.endless && g.mapIndex + 1 < MAPS.length ? g.mapIndex + 1 : null;
    this.hud.showResult({ win, stars: g.stars || 0, glory, waves, firstClear, unlocks, nextMap });
  }

  runeById(id) { return RUNES.find((r) => r.id === id); }
  randomTip() { return TIPS[Math.floor(Math.random() * TIPS.length)]; }

  settingsToggles() {
    const s = this.save.data.settings;
    const row = (key, label, onChange) => {
      const btn = h('button.toggle' + (s[key] ? '.on' : ''), {}, h('i'));
      tap(btn, () => {
        s[key] = !s[key];
        btn.classList.toggle('on', s[key]);
        this.save.save();
        onChange && onChange(s[key]);
        this.audio.play('ui');
      });
      return h('div.setrow', {}, h('span', {}, label), btn);
    };
    return h('div.settings', {},
      row('sfx', '🔊 音效', (v) => this.audio.setSfx(v)),
      row('music', '🎵 音乐', (v) => { this.audio.unlock(); this.audio.setMusic(v); }),
      row('vibrate', '📳 震动反馈'),
      row('damageNumbers', '🔢 伤害数字'),
      row('shake', '💥 屏幕震动'),
      row('lowFx', '🔋 省电模式（减少粒子）', (v) => { if (this.game) this.game.particles.lowFx = v; }));
  }

  // ---------------- 输入 ----------------
  toWorld(cx, cy) {
    const v = this.view;
    return { x: (cx - v.ox) / v.scale, y: (cy - v.oy) / v.scale };
  }

  bindInput() {
    const c = this.canvas;
    let down = null;
    const unlock = () => {
      this.audio.unlock();
      if (!this.musicStarted && this.audio.ctx) {
        this.musicStarted = true;
        this.audio.startMusic(this.game ? this.game.theme.music : MENU_MUSIC);
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    c.addEventListener('pointerdown', (e) => {
      this.isMouse = e.pointerType === 'mouse';
      down = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, moved: 0 };
      try { c.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      if (this.hud) { const w = this.toWorld(e.clientX, e.clientY); this.hud.onPointerDown(w.x, w.y); }
    });
    c.addEventListener('pointermove', (e) => {
      if (down && e.pointerId === down.id) down.moved = Math.max(down.moved, Math.hypot(e.clientX - down.x, e.clientY - down.y));
      if (this.hud) { const w = this.toWorld(e.clientX, e.clientY); this.hud.onPointerMove(w.x, w.y, !!down); }
    });
    const up = (e, cancel) => {
      if (!down || e.pointerId !== down.id) return;
      const isTap = !cancel && down.moved < 16 && performance.now() - down.t < 700;
      const wasTargeting = this.hud && this.hud.targeting;
      down = null;
      if (this.hud && (isTap || wasTargeting) && !cancel) { const w = this.toWorld(e.clientX, e.clientY); this.hud.onPointerUp(w.x, w.y, isTap); }
    };
    c.addEventListener('pointerup', (e) => up(e, false));
    c.addEventListener('pointercancel', (e) => up(e, true));
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => { if (this.hud && !e.repeat) this.hud.onKey(e.key); });
    // 禁止双指缩放 / 双击缩放
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
  }

  onVisibility() {
    if (document.hidden) {
      if (this.game && this.game.state === 'playing' && this.hud && !this.hud.modal && !this.noAutoPause) this.hud.openPause();
      if (this.audio.ctx) this.audio.ctx.suspend();
    } else if (this.audio.ctx) this.audio.ctx.resume();
  }

  // ---------------- 主循环 ----------------
  frame(ts) {
    const dt = Math.min(0.05, Math.max(0, (ts - this.last) / 1000));
    this.last = ts;
    this.time += dt;
    try {
      if (this.game) {
        this.game.tick(dt, this.speed);
        this.hud.update(dt);
        this.renderer.draw(this.game, this.hud, this.time, dt);
      } else if (this.menuGame) {
        const g = this.menuGame;
        this.menuBot.update(dt);
        g.gold += dt * 6;
        g.tick(dt, 1);
        if (g.state !== 'playing' || g.waveIdx > 24) { this.menuGame = null; this.setMenuMap(g.mapIndex); }
        // 镜头缓慢平移
        const v = this.view;
        const W = WORLD_W * v.scale, H = WORLD_H * v.scale;
        v.ox = (v.w - W) / 2 + Math.max(0, (W - v.w) / 2) * Math.sin(this.time * 0.07);
        v.oy = (v.h - H) / 2 + Math.max(0, (H - v.h) / 2) * Math.sin(this.time * 0.05);
        this.renderer.draw(this.menuGame || g, { hintSpots: false, shakeEnabled: false }, this.time, dt);
      }
    } catch (err) {
      console.error(err);
      if (!this.errShown) {
        this.errShown = true;
        const box = h('div.errbox', {}, '出现了一个错误：' + (err && err.message));
        document.body.appendChild(box);
        setTimeout(() => { box.remove(); this.errShown = false; }, 4000);
      }
    }
    requestAnimationFrame((t) => this.frame(t));
  }
}

window.addEventListener('DOMContentLoaded', () => { window.app = new App(); });
