// 局内界面：顶栏、技能栏、建塔轮盘、波次按钮、各类弹窗
import { h, clear, tap, canvasImg, canvasUrl } from './dom.js';
import { TOWERS, TOWER_ORDER, TARGET_MODES } from '../data/towers.js';
import { ENEMIES } from '../data/enemies.js';
import { RARITY, ITEMS, ITEM_SLOTS } from '../data/progression.js';
import { XP_TABLE, MAX_LEVEL, skillReqLevel } from '../data/heroes.js';
import { renderTowerIcon, renderHeroPortrait, renderEnemyIcon } from '../render/sprites.js';
import { renderSkillIcon } from '../render/icons.js';
import { dist, fmt, clamp } from '../util.js';

const towerIconUrl = (kind, level = 1, branch = null, blevel = 0) =>
  canvasUrl(`t:${kind}:${level}:${branch}:${blevel}`, () => renderTowerIcon(kind, level, branch, blevel, 96));
const enemyIconUrl = (type) => canvasUrl(`e:${type}`, () => renderEnemyIcon(type, 64));
const heroUrl = (id) => canvasUrl(`h:${id}`, () => renderHeroPortrait(id, 128));
const skillIconUrl = (id) => canvasUrl(`s:${id}`, () => renderSkillIcon(id, 96));

export { towerIconUrl, enemyIconUrl, heroUrl, skillIconUrl };

function statLine(kind, d, s) {
  const parts = [];
  if (d.dmg) parts.push(`⚔️ ${Math.round(d.dmg[0] * s)}-${Math.round(d.dmg[1] * s)}`);
  if (d.dps) parts.push(`⚔️ ${Math.round(d.dps * s)}/秒 ×${d.ramp}`);
  if (d.rate) parts.push(`⏱ ${d.rate.toFixed(2)}秒`);
  if (d.range) parts.push(`🎯 ${d.range}`);
  if (d.splash) parts.push(`💥 范围${d.splash}`);
  if (d.slow) parts.push(`❄️ 减速${Math.round(d.slow * 100)}%`);
  if (d.multi) parts.push(`🏹 ×${d.multi}`);
  if (d.missiles) parts.push(`🚀 ×${d.missiles}`);
  if (d.chain) parts.push(`⚡ 弹射${d.chain}`);
  if (d.crit) parts.push(`💢 暴击${Math.round(d.crit * 100)}%`);
  if (d.gold) parts.push(`💰 +${d.gold}/波`);
  if (d.aura) {
    const a = d.aura;
    if (a.dmg) parts.push(`↑伤害${Math.round(a.dmg * 100)}%`);
    if (a.rate) parts.push(`↑攻速${Math.round(a.rate * 100)}%`);
    if (a.range) parts.push(`↑射程${Math.round(a.range * 100)}%`);
  }
  return parts.join('  ');
}

// 估算单体秒伤，并说明多目标特性
function dpsOf(d, dmgMul) {
  if (d.dps) return { v: d.dps * dmgMul * (1 + d.ramp) / 2, note: '持续光束' };
  if (!d.dmg) return null;
  let avg = ((d.dmg[0] + d.dmg[1]) / 2) * dmgMul;
  if (d.crit) avg *= 1 + d.crit * (d.critMul - 1);
  const rate = d.rate || 1;
  let note = '';
  if (d.multi) note = `同时${d.multi}目标`;
  else if (d.missiles) note = `${d.missiles}枚导弹`;
  else if (d.chain) note = `弹射${d.chain}次`;
  else if (d.pulse) note = '范围脉冲';
  else if (d.splash) note = '范围伤害';
  return { v: d.missiles ? (avg * d.missiles) / rate : avg / rate, note };
}
const num = (v) => (v >= 100 ? Math.round(v) : Math.round(v * 10) / 10);

// 升级前后对比
function compareLine(cur, next, mulCur, mulNext) {
  const parts = [];
  const arrow = (a, b, fmtFn = (x) => x) => (a === b ? `${fmtFn(a)}` : `${fmtFn(a)} → <b class="up">${fmtFn(b)}</b>`);
  if (cur.dmg && next.dmg) parts.push(`⚔️ ${arrow(`${Math.round(cur.dmg[0] * mulCur)}-${Math.round(cur.dmg[1] * mulCur)}`, `${Math.round(next.dmg[0] * mulNext)}-${Math.round(next.dmg[1] * mulNext)}`)}`);
  else if (next.dps) parts.push(`⚔️ 光束 ${Math.round(next.dps * mulNext)}/秒，最高×${next.ramp}`);
  if (cur.rate && next.rate) parts.push(`⏱ ${arrow(cur.rate.toFixed(2), next.rate.toFixed(2))}秒`);
  if (cur.range && next.range) parts.push(`🎯 ${arrow(cur.range, next.range)}`);
  const d0 = dpsOf(cur, mulCur), d1 = dpsOf(next, mulNext);
  if (d0 && d1) parts.push(`秒伤 ${arrow(num(d0.v), num(d1.v))}${d1.note ? '（' + d1.note + '）' : ''}`);
  if (next.gold) parts.push(`💰 ${arrow(cur.gold || 0, next.gold)}/波`);
  if (next.aura) {
    const a0 = cur.aura || {}, a1 = next.aura;
    if (a1.dmg) parts.push(`↑伤害 ${arrow(Math.round((a0.dmg || 0) * 100), Math.round(a1.dmg * 100))}%`);
    if (a1.rate) parts.push(`↑攻速 ${arrow(Math.round((a0.rate || 0) * 100), Math.round(a1.rate * 100))}%`);
  }
  if (next.slow && cur.slow !== next.slow) parts.push(`❄️ 减速 ${arrow(Math.round((cur.slow || 0) * 100), Math.round(next.slow * 100))}%`);
  return parts.join('　');
}

export class HUD {
  constructor(app, game) {
    this.app = app;
    this.g = game;
    this.selectedSpot = null;
    this.selectedTower = null;
    this.pending = null;
    this.targeting = null;
    this.moveMarker = null;
    this.rangePreview = null;
    this.modal = null;
    this.cache = {};
    this.tutStep = app.save.data.tutorial || game.mapIndex !== 0 ? -1 : 0;
    this.root = h('div.hud');
    this.build();
    app.uiRoot.appendChild(this.root);
    game.onHeroLevel = () => this.onHeroLevel();
    this.refreshSkills(true);
    this.updateTutorial();
  }

  get shakeEnabled() { return this.app.save.data.settings.shake; }

  destroy() {
    this.root.remove();
    if (this.modalEl) this.modalEl.remove();
    this.app.canvas.style.filter = '';
    clearTimeout(this.cardTimer);
  }

  // ======================= 首领登场 =======================
  showBossIntro(e) {
    const g = this.g;
    this.banner.classList.add('hidden');
    g.slowMoT = Math.max(g.slowMoT, 1.8);
    if (this.app.save.data.settings.vibrate !== false) { try { navigator.vibrate && navigator.vibrate([60, 40, 120]); } catch (err) { /* ignore */ } }
    const el = h('div.bossintro', {},
      h('div.lb.top'), h('div.lb.bot'),
      h('div.bicard', {},
        h('div.biimg', {}, h('img', { src: canvasUrl(`eb:${e.type}`, () => renderEnemyIcon(e.type, 180)), alt: '' })),
        h('div.bitext', {},
          h('div.bitag', {}, '⚠ 首领来袭'),
          h('div.biname', {}, e.def.name),
          h('div.bidesc', {}, e.def.desc),
          e.def.tip ? h('div.bitip', {}, '💡 ' + e.def.tip) : null)));
    tap(el, () => el.remove());
    this.root.appendChild(el);
    this.app.audio.play('bossintro');
    setTimeout(() => el.remove(), 3200);
  }

  // ======================= 新敌人介绍卡 =======================
  queueEnemyCard(type) {
    (this.cardQueue || (this.cardQueue = [])).push(type);
    if (!this.cardEl) this.nextEnemyCard();
  }
  nextEnemyCard() {
    const type = this.cardQueue.shift();
    if (!type) { this.cardEl = null; return; }
    const e = ENEMIES[type];
    const tags = [];
    if (e.flying) tags.push('飞行');
    if (e.armor >= 8) tags.push('高护甲');
    if (e.mr >= 0.4) tags.push('高魔抗');
    if (e.speed >= 80) tags.push('快速');
    if (e.lives >= 2) tags.push(`漏过 -${e.lives}❤`);
    const el = h('div.enemycard', {},
      h('img', { src: enemyIconUrl(type), alt: '' }),
      h('div.ecbody', {},
        h('div.ecnew', {}, '新敌人'),
        h('div.ecname', {}, e.name, ...tags.map((t) => h('span.tag', {}, t))),
        h('div.ecdesc', {}, e.tip || e.desc)));
    const close = () => {
      if (el.classList.contains('out')) return;
      el.classList.add('out');
      setTimeout(() => { el.remove(); this.nextEnemyCard(); }, 250);
    };
    tap(el, close);
    this.cardEl = el;
    this.root.appendChild(el);
    this.app.audio.play('card');
    clearTimeout(this.cardTimer);
    this.cardTimer = setTimeout(close, 6500);
  }

  // ======================= 构建 =======================
  build() {
    const g = this.g;
    // 顶栏
    this.el = {};
    const top = h('div.topbar',
      {},
      h('div.stat.lives', {}, h('span.ico', {}, '❤️'), (this.el.lives = h('b', {}, '0'))),
      h('div.stat.gold', {}, h('span.ico', {}, '💰'), (this.el.gold = h('b', {}, '0'))),
      h('div.stat.wave', {}, h('span.ico', {}, '🌊'), (this.el.wave = h('b', {}, '0'))),
      h('div.spacer'),
      (this.el.speed = tap(h('button.tbtn.speed', {}, '1×'), () => this.cycleSpeed())),
      tap(h('button.tbtn', { 'aria-label': '暂停' }, '⏸'), () => this.openPause()),
    );
    this.root.appendChild(top);

    // 首领血条
    this.el.boss = h('div.bossbar.hidden', {}, (this.el.bossName = h('div.bossname', {}, '')), h('div.bosstrack', {}, (this.el.bossFill = h('div.bossfill'))));
    this.root.appendChild(this.el.boss);

    // 浮层：轮盘、波次按钮
    this.layer = h('div.worldlayer');
    this.root.appendChild(this.layer);
    this.ring = h('div.ring.hidden');
    this.layer.appendChild(this.ring);
    this.waveBtns = [];

    // 信息卡
    this.info = h('div.infocard.hidden');
    this.root.appendChild(this.info);

    // 横幅 & 提示
    this.banner = h('div.banner.hidden');
    this.root.appendChild(this.banner);
    this.toastEl = h('div.toast.hidden');
    this.root.appendChild(this.toastEl);
    this.hint = h('div.hint.hidden');
    this.root.appendChild(this.hint);

    // 底栏
    const hero = g.hero;
    this.el.portrait = tap(
      h('button.portrait', { style: { '--hc': hero.def.color } },
        h('img', { src: heroUrl(hero.def.id), alt: '' }),
        (this.el.lvl = h('span.lvl', {}, '1')),
        (this.el.dead = h('span.deadmask.hidden', {}, '')),
      ),
      () => this.openHeroPanel(),
    );
    this.el.hpFill = h('div.fill.hp');
    this.el.xpFill = h('div.fill.xp');
    const heroBox = h('div.herobox', {}, this.el.portrait, h('div.bars', {}, h('div.bar', {}, this.el.hpFill), h('div.bar.thin', {}, this.el.xpFill)));
    this.skillBtns = hero.def.skills.map((s, i) => {
      const cd = h('div.cd');
      const cdt = h('span.cdt');
      const pips = h('div.pips', {}, ...Array.from({ length: s.max }, () => h('i')));
      const plus = tap(h('button.plus.hidden', {}, '+'), () => this.learn(i));
      const btn = h('button.skill' + (s.passive ? '.passive' : '') + (s.ult ? '.ult' : ''), { style: { '--hc': hero.def.color } },
        h('img.sico', { src: skillIconUrl(s.id), alt: '' }), cd, cdt, h('span.key', {}, s.key), pips, plus);
      tap(btn, () => this.onSkill(i));
      return { btn, cd, cdt, pips, plus };
    });
    const skills = h('div.skills', {}, ...this.skillBtns.map((b) => b.btn));
    const shopBtn = tap(h('button.shopbtn', {}, h('span', {}, '🛒'), h('small', {}, '装备')), () => this.openHeroPanel('shop'));
    this.root.appendChild(h('div.bottombar', {}, heroBox, skills, shopBtn));
  }

  // ======================= 坐标 =======================
  toScreen(x, y) {
    const v = this.app.view;
    return { x: v.ox + x * v.scale, y: v.oy + y * v.scale };
  }

  // ======================= 每帧更新 =======================
  update(dt) {
    const g = this.g;
    const set = (k, v, el) => { if (this.cache[k] !== v) { this.cache[k] = v; el.textContent = v; } };
    set('lives', String(g.lives), this.el.lives);
    // 金币数字滚动
    if (this.goldShown === undefined) this.goldShown = g.gold;
    const gd = g.gold - this.goldShown;
    this.goldShown = Math.abs(gd) < 1 ? g.gold : this.goldShown + gd * Math.min(1, dt * (gd < 0 ? 14 : 7));
    set('gold', fmt(this.goldShown), this.el.gold);
    this.goldRectT = (this.goldRectT || 0) - dt;
    if (this.goldRectT <= 0) {
      this.goldRectT = 1;
      const rc = this.el.gold.parentNode.getBoundingClientRect();
      const w = this.app.toWorld(rc.left + 16, rc.bottom + 6);
      g.goldTarget = { x: w.x, y: w.y };
    }
    set('wave', g.endless ? `${Math.max(0, g.waveIdx + 1)}` : `${Math.max(0, g.waveIdx + 1)}/${g.totalWaves}`, this.el.wave);
    if (this.cache.livesLow !== g.lives <= 5) { this.cache.livesLow = g.lives <= 5; this.el.lives.parentNode.classList.toggle('danger', g.lives <= 5); }

    // 英雄
    const hero = g.hero;
    set('lvl', String(hero.level), this.el.lvl);
    this.el.hpFill.style.width = `${clamp(hero.hp / hero.st.maxHp, 0, 1) * 100}%`;
    const xpPrev = XP_TABLE[hero.level - 1] || 0, xpNext = XP_TABLE[hero.level] || xpPrev + 1;
    this.el.xpFill.style.width = hero.level >= MAX_LEVEL ? '100%' : `${clamp((hero.xp - xpPrev) / (xpNext - xpPrev), 0, 1) * 100}%`;
    const deadTxt = hero.dead ? `${Math.ceil(hero.respawnT)}` : '';
    if (this.cache.dead !== deadTxt) {
      this.cache.dead = deadTxt;
      this.el.dead.textContent = deadTxt;
      this.el.dead.classList.toggle('hidden', !hero.dead);
    }
    this.refreshSkills();

    // 波次按钮
    this.updateWaveButtons();

    // 首领
    const b = g.bossRef;
    if (b && !b.dead) {
      if (this.el.boss.classList.contains('hidden')) {
        this.el.boss.classList.remove('hidden');
        this.el.bossName.textContent = b.def.name;
      }
      this.el.bossFill.style.width = `${clamp(b.hp / b.maxHp, 0, 1) * 100}%`;
    } else if (!this.el.boss.classList.contains('hidden')) this.el.boss.classList.add('hidden');

    // 轮盘：金币变化时刷新可购买状态
    if (this.ring && !this.ring.classList.contains('hidden')) {
      for (const it of this.ringItems || []) {
        if (it.cost !== undefined) it.el.classList.toggle('poor', g.gold < it.cost);
      }
      if (this.selectedTower && !g.towers.includes(this.selectedTower)) this.closeMenu();
    }

    if (this.moveMarker) { this.moveMarker.t -= dt * 1.6; if (this.moveMarker.t <= 0) this.moveMarker = null; }

    // 音乐强度
    const intensity = g.bossRef ? 2 : g.waveSpawning || g.enemies.length > 0 ? 1 : 0;
    if (this.cache.intensity !== intensity) { this.cache.intensity = intensity; this.app.audio.setIntensity(intensity); }

    if (this.tutStep >= 0) this.updateTutorial();
  }

  refreshSkills(force) {
    const hero = this.g.hero;
    hero.def.skills.forEach((s, i) => {
      const b = this.skillBtns[i];
      const L = hero.skillLevels[i];
      const canLearn = hero.canLearn(i);
      const key = `${L}|${canLearn}|${hero.dead}|${this.targeting?.idx === i}`;
      if (force || this.cache['sk' + i] !== key) {
        this.cache['sk' + i] = key;
        b.btn.classList.toggle('locked', L === 0);
        b.btn.classList.toggle('active', this.targeting?.idx === i);
        b.btn.classList.toggle('herodead', hero.dead);
        b.plus.classList.toggle('hidden', !canLearn);
        [...b.pips.children].forEach((p, k) => p.classList.toggle('on', k < L));
      }
      if (!s.passive && L > 0) {
        const cdMax = s.cd[Math.min(L - 1, s.cd.length - 1)] * (1 - hero.st.cdr);
        const cdv = Math.max(0, hero.skillCd[i]);
        const k = cdv > 0 ? cdv / cdMax : 0;
        const ck = Math.round(k * 100);
        if (this.cache['cd' + i] !== ck) {
          this.cache['cd' + i] = ck;
          b.cd.style.background = k > 0 ? `conic-gradient(rgba(5,5,15,0.72) ${k * 360}deg, transparent 0)` : 'none';
          b.btn.classList.toggle('ready', k === 0 && !hero.dead);
        }
        const ct = cdv > 0 ? String(Math.ceil(cdv)) : '';
        if (this.cache['cdt' + i] !== ct) { this.cache['cdt' + i] = ct; b.cdt.textContent = ct; }
      }
    });
  }

  updateWaveButtons() {
    const g = this.g;
    const entries = this.app.renderer.entries || [];
    while (this.waveBtns.length < entries.length) {
      const ring = h('div.wring');
      const prev = h('div.wprev');
      const lbl = h('span.wlbl', {}, '');
      const btn = tap(h('button.wavebtn', {}, ring, h('span.wico', {}, '⚔️'), lbl), () => this.callWave());
      tap(prev, () => this.showWaveInfo());
      this.layer.appendChild(btn);
      this.layer.appendChild(prev);
      this.waveBtns.push({ btn, ring, prev, lbl });
    }
    const show = g.canCallWave && !this.modal;
    const next = show ? g.peekWave(g.waveIdx + 1) : null;
    entries.forEach((e, i) => {
      const w = this.waveBtns[i];
      if (!show) {
        if (!w.btn.classList.contains('hidden')) { w.btn.classList.add('hidden'); w.prev.classList.add('hidden'); }
        return;
      }
      w.btn.classList.remove('hidden');
      w.prev.classList.toggle('hidden', i !== 0);
      const v = this.app.view;
      const p = this.toScreen(e.x, e.y);
      const x = clamp(p.x, 40, v.w - 40), y = clamp(p.y + 18, v.top + 46, v.h - v.bottom - 70);
      w.btn.style.transform = `translate(${x}px, ${y}px)`;
      w.prev.style.transform = `translate(${clamp(x, 70, v.w - 70)}px, ${y + 32}px) translateX(-50%)`;
      const frac = g.waveTimer === null ? 1 : clamp(g.waveTimer / g.waveTimerMax, 0, 1);
      const deg = Math.round(frac * 360);
      if (w.deg !== deg) { w.deg = deg; w.ring.style.background = `conic-gradient(#ffd36a ${deg}deg, rgba(255,255,255,0.12) 0)`; }
      const lbl = g.waveIdx < 0 ? '开战' : g.waveTimer !== null ? `+${Math.round(g.waveTimer * 2.5 * (1 + g.mods.earlyBonus))}` : '';
      if (w.lblTxt !== lbl) { w.lblTxt = lbl; w.lbl.textContent = lbl; }
      const key = next ? next.n + ':' + (i === 0) : '';
      if (w.key !== key) {
        w.key = key;
        clear(w.prev);
        if (next && i === 0) {
          for (const t of next.types) {
            w.prev.appendChild(h('img', { src: enemyIconUrl(t), class: ENEMIES[t].boss ? 'boss' : '', alt: '' }));
          }
          w.prev.appendChild(h('span.wq', {}, '?'));
        }
        w.btn.classList.toggle('bossnext', !!next?.boss);
        w.btn.classList.toggle('first', g.waveIdx < 0);
      }
    });
  }

  showWaveInfo() {
    const g = this.g;
    const next = g.peekWave(g.waveIdx + 1);
    if (!next) return;
    this.closeMenu();
    const counts = {};
    for (const gr of next.groups) counts[gr.type] = (counts[gr.type] || 0) + gr.count;
    clear(this.info);
    const rows = Object.entries(counts).map(([t, n]) => {
      const e = ENEMIES[t];
      const tags = [];
      if (e.boss) tags.push('首领');
      if (e.flying) tags.push('飞行');
      if (e.armor >= 8) tags.push('高护甲');
      if (e.mr >= 0.4) tags.push('高魔抗');
      if (e.speed >= 80) tags.push('快速');
      return h('div.wrow', {}, h('img', { src: enemyIconUrl(t), alt: '' }), h('b', {}, `${e.name} ×${n}`), ...tags.map((x) => h('span.tag', {}, x)));
    });
    this.info.appendChild(h('div.body', {},
      h('div.title', {}, `第 ${next.n + 1} 波预告`, next.boss ? h('small', {}, '  ⚠ 首领波') : null),
      h('div.wrows', {}, ...rows)));
    this.info.dataset.kind = 'wave';
    this.info.classList.remove('hidden');
    clearTimeout(this.waveInfoTimer);
    this.waveInfoTimer = setTimeout(() => { if (this.info.dataset.kind === 'wave') this.hideInfo(); }, 5000);
    this.app.audio.play('ui');
  }

  // ======================= 输入 =======================
  hitSpot(wx, wy) {
    let best = null, bd = 48 * 48;
    for (const s of this.g.spots) {
      const d = (s.x - wx) ** 2 + ((s.y - 14) - wy) ** 2 * 0.7;
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }

  onPointerDown(wx, wy) {
    if (this.targeting) { this.targeting.x = wx; this.targeting.y = wy; }
  }
  onPointerMove(wx, wy, down) {
    if (this.targeting && (down || this.app.isMouse)) { this.targeting.x = wx; this.targeting.y = wy; }
  }
  onPointerUp(wx, wy, isTap) {
    const g = this.g;
    if (this.modal || g.state !== 'playing') return;
    if (this.targeting) {
      const idx = this.targeting.idx;
      this.targeting = null;
      this.refreshSkills(true);
      this.hideInfo();
      if (g.hero.cast(g, idx, wx, wy)) this.tutorialEvent('cast');
      return;
    }
    if (!isTap) return;
    const spot = this.hitSpot(wx, wy);
    if (spot) {
      if (spot.tower) {
        if (this.selectedTower === spot.tower) { this.closeMenu(); return; }
        this.openTowerMenu(spot.tower);
      } else {
        if (this.selectedSpot === spot) { this.closeMenu(); return; }
        this.openSpotMenu(spot);
      }
      this.app.audio.play('ui');
      return;
    }
    if (this.selectedSpot || this.selectedTower) { this.closeMenu(); return; }
    // 移动英雄
    if (g.hero.dead) { this.toast(`英雄将在 ${Math.ceil(g.hero.respawnT)} 秒后复活`); return; }
    const x = clamp(wx, 20, 700), y = clamp(wy, 30, 1250);
    g.hero.commandMove(g, x, y);
    this.moveMarker = { x, y, t: 1 };
    this.tutorialEvent('move');
  }

  onKey(k) {
    const g = this.g;
    if (this.modal) { if (k === 'Escape' && this.modalClosable) this.closeModal(); return; }
    const i = ['q', 'w', 'e', 'r'].indexOf(k.toLowerCase());
    if (i >= 0) return this.onSkill(i);
    if (k === ' ') return this.callWave();
    if (k === 'Escape') { if (this.targeting || this.selectedSpot || this.selectedTower) { this.targeting = null; this.closeMenu(); this.refreshSkills(true); } else this.openPause(); }
    if (k === '1' || k === '2' || k === '3') this.setSpeed(+k);
  }

  callWave() {
    if (this.g.callNextWave()) { this.closeMenu(); this.tutorialEvent('wave'); this.app.audio.play('ui'); }
  }

  cycleSpeed() {
    const s = this.app.speed >= 3 ? 1 : this.app.speed + 1;
    this.setSpeed(s);
    this.app.audio.play('ui');
  }
  setSpeed(s) {
    this.app.speed = s;
    this.el.speed.textContent = `${s}×`;
    this.el.speed.classList.toggle('fast', s > 1);
    this.app.save.data.settings.speed = s;
    this.app.save.save();
  }

  // ======================= 技能 =======================
  learn(i) {
    const h2 = this.g.hero;
    if (h2.learn(i)) {
      this.app.audio.play('upgrade');
      this.refreshSkills(true);
      this.tutorialEvent('learn');
      this.showSkillInfo(i);
      setTimeout(() => this.hideInfoIfSkill(), 2600);
    }
  }

  onSkill(i) {
    const g = this.g, hero = g.hero, s = hero.def.skills[i];
    this.closeMenu();
    if (hero.skillLevels[i] === 0) {
      if (hero.canLearn(i)) return this.learn(i);
      this.showSkillInfo(i);
      const req = skillReqLevel(s, 1);
      this.toast(hero.skillPoints > 0 ? `需要英雄等级 ${req}` : '升级英雄获得技能点');
      return;
    }
    if (s.passive) { this.showSkillInfo(i); return; }
    if (hero.dead) { this.toast('英雄阵亡中'); return; }
    if (hero.skillCd[i] > 0) { this.toast(`冷却中 ${Math.ceil(hero.skillCd[i])} 秒`); return; }
    if (this.targeting && this.targeting.idx === i) { this.targeting = null; this.hideInfo(); this.refreshSkills(true); return; }
    if (s.target === 'self') {
      hero.cast(g, i);
      this.tutorialEvent('cast');
      return;
    }
    this.targeting = { idx: i, x: hero.x + (s.target === 'dir' ? 0 : 0), y: hero.y - 140 };
    this.showSkillInfo(i, true);
    this.refreshSkills(true);
  }

  showSkillInfo(i, targeting) {
    const hero = this.g.hero, s = hero.def.skills[i];
    const L = Math.max(0, hero.skillLevels[i] - 1);
    clear(this.info);
    this.info.appendChild(h('div.ic', {}, h('img.skimg', { src: skillIconUrl(s.id), alt: '' })));
    this.info.appendChild(h('div.body', {},
      h('div.title', {}, `${s.name}`, h('small', {}, ` ${s.key} · ${s.passive ? '被动' : s.ult ? '终极技能' : '主动'} · Lv.${hero.skillLevels[i]}/${s.max}`)),
      h('div.desc', {}, s.desc(L)),
      targeting ? h('div.tip', {}, s.target === 'dir' ? '👉 点击地图选择方向（按住可拖动瞄准）' : '👉 点击地图选择目标位置（再次点技能取消）') : null,
    ));
    this.info.classList.remove('hidden');
    this.info.dataset.kind = 'skill';
  }
  hideInfoIfSkill() { if (this.info.dataset.kind === 'skill' && !this.targeting) this.hideInfo(); }

  onHeroLevel() {
    this.el.portrait.classList.remove('lvlup');
    void this.el.portrait.offsetWidth;
    this.el.portrait.classList.add('lvlup');
    this.refreshSkills(true);
  }

  // ======================= 建塔轮盘 =======================
  closeMenu() {
    this.selectedSpot = null;
    this.selectedTower = null;
    this.pending = null;
    this.rangePreview = null;
    this.ring.classList.add('hidden');
    if (this.info.dataset.kind !== 'skill' || !this.targeting) this.hideInfo();
  }

  placeRing(wx, wy, items) {
    clear(this.ring);
    const v = this.app.view;
    const p = this.toScreen(wx, wy - 18);
    const R = Math.max(62, Math.min(80, 66 * v.scale / 0.54));
    const pad = R + 34;
    const cx = clamp(p.x, pad, v.w - pad);
    const cy = clamp(p.y, v.top + pad, v.h - v.bottom - pad - 70);
    this.ring.style.transform = `translate(${cx}px, ${cy}px)`;
    this.ring.appendChild(h('div.ringbg', { style: { width: R * 2 + 'px', height: R * 2 + 'px' } }));
    this.ringItems = items;
    for (const it of items) {
      const a = (it.angle * Math.PI) / 180;
      const x = Math.cos(a) * R, y = Math.sin(a) * R;
      const el = h('button.ritem' + (it.cls ? '.' + it.cls : ''), { style: { transform: `translate(${x}px, ${y}px)` } },
        it.img ? h('img', { src: it.img, alt: '' }) : h('span.remoji', {}, it.emoji),
        it.label !== undefined ? h('span.rlabel', {}, it.label) : null,
        h('span.check', {}, '✓'));
      tap(el, () => this.onRingItem(it));
      it.el = el;
      if (it.cost !== undefined && this.g.gold < it.cost) el.classList.add('poor');
      this.ring.appendChild(el);
    }
    this.ring.classList.remove('hidden');
    this.ring.classList.remove('pop');
    void this.ring.offsetWidth;
    this.ring.classList.add('pop');
  }

  openSpotMenu(spot) {
    this.closeMenu();
    this.selectedSpot = spot;
    const g = this.g;
    const angles = [-90, -18, 54, 126, 198];
    const items = TOWER_ORDER.map((k, i) => {
      const cost = g.cost(TOWERS[k].levels[0].cost);
      return { key: 'build:' + k, kind: k, angle: angles[i], img: towerIconUrl(k), label: cost, cost };
    });
    this.placeRing(spot.x, spot.y, items);
    this.showSpotInfo();
  }

  showSpotInfo() {
    clear(this.info);
    this.info.appendChild(h('div.body', {}, h('div.title', {}, '建造防御塔'), h('div.desc', {}, '选择一种防御塔，再点一次确认建造。')));
    this.info.dataset.kind = 'spot';
    this.info.classList.remove('hidden');
  }

  openTowerMenu(t) {
    this.closeMenu();
    this.selectedTower = t;
    const g = this.g;
    const items = [];
    const opts = t.upgradeOptions();
    if (opts.length === 1) {
      const o = opts[0];
      const cost = g.cost(o.cost);
      const img = o.type === 'level' ? towerIconUrl(t.kind, t.level + 1) : towerIconUrl(t.kind, 3, t.branch, 2);
      items.push({ key: 'up', opt: o, angle: -90, img, label: cost, cost, cls: 'up' });
    } else if (opts.length === 2) {
      opts.forEach((o, i) => {
        const cost = g.cost(o.cost);
        items.push({ key: 'up' + o.branch, opt: o, angle: i ? -40 : -140, img: towerIconUrl(t.kind, 3, o.branch, 1), label: cost, cost, cls: 'up branch' });
      });
    } else {
      items.push({ key: 'max', angle: -90, emoji: '👑', label: '已满级', cls: 'maxed' });
    }
    items.push({ key: 'sell', angle: 90, emoji: '💰', label: '+' + g.sellValue(t), cls: 'sell' });
    if (!t.def.support) {
      const tm = TARGET_MODES.find((m) => m.id === t.targetMode);
      items.push({ key: 'target', angle: 180, emoji: '🎯', label: tm.name, cls: 'target', direct: true });
    }
    this.placeRing(t.x, t.y, items);
    this.rangePreview = { x: t.x, y: t.y, r: t.stats(g).range, color: '#ffffff' };
    this.showTowerInfo(t);
  }

  showTowerInfo(t, opt) {
    const g = this.g;
    clear(this.info);
    let title, desc, stats, img;
    let statsHtml = null;
    const st = t.stats(g);
    if (opt) {
      const name = opt.name;
      img = opt.type === 'level' ? towerIconUrl(t.kind, t.level + 1) : opt.type === 'branch' ? towerIconUrl(t.kind, 3, opt.branch, 1) : towerIconUrl(t.kind, 3, t.branch, 2);
      title = `${name}`;
      desc = opt.desc || t.def.desc;
      statsHtml = compareLine(t.tierData, opt.data, st.dmgMul, st.dmgMul);
      title += `  ·  💰${g.cost(opt.cost)}`;
    } else {
      img = towerIconUrl(t.kind, t.level, t.branch, t.blevel);
      title = t.tierName;
      desc = t.branch ? t.def.branches[t.branch].desc : t.def.desc;
      stats = statLine(t.kind, { ...t.tierData, range: Math.round(st.range), rate: st.rate || undefined }, st.dmgMul);
      const dps = dpsOf({ ...t.tierData, rate: st.rate || t.tierData.rate }, st.dmgMul);
      if (dps) stats += `   秒伤 ${num(dps.v)}`;
      if (!t.def.support) stats += `   击杀 ${t.kills}`;
      const buffs = [];
      if (t.aura.dmg) buffs.push(`伤害+${Math.round(t.aura.dmg * 100)}%`);
      if (t.aura.rate) buffs.push(`攻速+${Math.round(t.aura.rate * 100)}%`);
      if (buffs.length) stats += `   ✨光环 ${buffs.join(' ')}`;
    }
    this.info.appendChild(h('div.ic', {}, h('img', { src: img, alt: '' })));
    this.info.appendChild(h('div.body', {}, h('div.title', {}, title), h('div.desc', {}, desc),
      statsHtml ? h('div.stats', { html: statsHtml }) : h('div.stats', {}, stats),
      opt ? h('div.tip', {}, '再点一次确认') : null));
    this.info.dataset.kind = 'tower';
    this.info.classList.remove('hidden');
  }

  showBuildInfo(kind) {
    const g = this.g;
    const def = TOWERS[kind];
    clear(this.info);
    const d = def.levels[0];
    const tags = [];
    tags.push(def.dmgType === 'magic' ? '魔法伤害' : def.support ? '辅助' : '物理伤害');
    tags.push(def.air ? '可对空' : '仅地面');
    this.info.appendChild(h('div.ic', {}, h('img', { src: towerIconUrl(kind), alt: '' })));
    this.info.appendChild(h('div.body', {},
      h('div.title', {}, def.name, h('small', {}, '  ' + tags.join(' · ') + `  ·  💰${g.cost(d.cost)}`)),
      h('div.desc', {}, def.desc),
      h('div.stats', {}, statLine(kind, d, 1 + g.mods.allDmg + (g.mods.towerDmg[kind] || 0)) + (dpsOf(d, 1 + g.mods.allDmg + (g.mods.towerDmg[kind] || 0)) ? `   秒伤 ${num(dpsOf(d, 1 + g.mods.allDmg + (g.mods.towerDmg[kind] || 0)).v)}` : '')),
      h('div.tip', {}, '再点一次确认建造')));
    this.info.dataset.kind = 'tower';
    this.info.classList.remove('hidden');
  }

  hideInfo() { this.info.classList.add('hidden'); this.info.dataset.kind = ''; }

  onRingItem(it) {
    const g = this.g;
    this.app.audio.play('ui');
    if (it.key === 'max') return;
    if (it.direct && it.key === 'target') {
      const t = this.selectedTower;
      const i = TARGET_MODES.findIndex((m) => m.id === t.targetMode);
      t.targetMode = TARGET_MODES[(i + 1) % TARGET_MODES.length].id;
      it.el.querySelector('.rlabel').textContent = TARGET_MODES.find((m) => m.id === t.targetMode).name;
      this.toast(`目标优先：${TARGET_MODES.find((m) => m.id === t.targetMode).name}`);
      return;
    }
    if (this.pending !== it.key) {
      // 第一次点击：预览
      this.pending = it.key;
      for (const o of this.ringItems) o.el.classList.toggle('sel', o === it);
      if (it.kind) {
        this.showBuildInfo(it.kind);
        this.rangePreview = { x: this.selectedSpot.x, y: this.selectedSpot.y, r: TOWERS[it.kind].levels[0].range * (1 + g.mods.towerRange), color: TOWERS[it.kind].color };
      } else if (it.opt) {
        this.showTowerInfo(this.selectedTower, it.opt);
        const t = this.selectedTower;
        this.rangePreview = { x: t.x, y: t.y, r: it.opt.data.range * (1 + g.mods.towerRange + t.aura.range), color: '#ffe37a' };
      } else if (it.key === 'sell') {
        clear(this.info);
        this.info.appendChild(h('div.body', {}, h('div.title', {}, `出售 ${this.selectedTower.tierName}`), h('div.desc', {}, `返还 💰${g.sellValue(this.selectedTower)}（${Math.round(g.mods.sellRefund * 100)}%）`), h('div.tip', {}, '再点一次确认出售')));
        this.info.classList.remove('hidden');
      }
      return;
    }
    // 第二次点击：执行
    if (it.kind) {
      const spot = this.selectedSpot;
      if (g.build(spot, it.kind)) { this.closeMenu(); this.tutorialEvent('build'); }
    } else if (it.opt) {
      const t = this.selectedTower;
      if (g.upgrade(t, it.opt)) this.openTowerMenu(t);
    } else if (it.key === 'sell') {
      g.sell(this.selectedTower);
      this.closeMenu();
    }
  }

  // ======================= 横幅 / 提示 =======================
  toast(text) {
    this.toastEl.textContent = text;
    this.toastEl.classList.remove('hidden');
    this.toastEl.classList.remove('show');
    void this.toastEl.offsetWidth;
    this.toastEl.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toastEl.classList.add('hidden'), 1800);
  }

  showBanner(title, sub, cls = '', icons = []) {
    clear(this.banner);
    this.banner.className = 'banner ' + cls;
    this.banner.appendChild(h('div.btitle', {}, title));
    if (sub) this.banner.appendChild(h('div.bsub', {}, sub));
    if (icons.length) this.banner.appendChild(h('div.bicons', {}, ...icons.map((t) => h('img', { src: enemyIconUrl(t), alt: '' }))));
    void this.banner.offsetWidth;
    this.banner.classList.add('show');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => this.banner.classList.add('hidden'), 2400);
  }

  onGameEvent(type, data) {
    const g = this.g;
    switch (type) {
      case 'toast': this.toast(data); break;
      case 'coinArrive': {
        const el = this.el.gold.parentNode;
        el.classList.remove('bump');
        void el.offsetWidth;
        el.classList.add('bump');
        break;
      }
      case 'wave': {
        const names = data.types.filter((t) => !ENEMIES[t].boss).map((t) => ENEMIES[t].name).join(' · ');
        if (data.boss) this.showBanner(`第 ${data.n + 1} 波`, '⚠ 首领即将现身', 'boss');
        else this.showBanner(`第 ${data.n + 1} 波`, names, '', data.types);
        // 首次出现的敌人：弹出介绍卡
        const seen = this.app.save.data.seen || (this.app.save.data.seen = {});
        const fresh = data.types.filter((t) => !seen[t] && ENEMIES[t].desc && !ENEMIES[t].boss);
        if (fresh.length) {
          fresh.forEach((t) => (seen[t] = 1));
          this.app.save.save();
          setTimeout(() => fresh.forEach((t) => this.queueEnemyCard(t)), 1800);
        }
        break;
      }
      case 'boss': this.showBossIntro(data); break;
      case 'runes': this.openRunes(data); break;
      case 'runeChosen': this.toast(`获得符文：${data.icon} ${data.name}`); break;
      case 'victory': setTimeout(() => { if (this.app.game === g) this.app.finishGame(true); }, 1600); break;
      case 'defeat':
        this.app.canvas.style.transition = 'filter 1.2s';
        this.app.canvas.style.filter = 'grayscale(0.85) brightness(0.7)';
        setTimeout(() => { if (this.app.game === g) this.app.finishGame(false); }, 1400);
        break;
    }
  }

  // ======================= 新手引导 =======================
  tutorialEvent(ev) {
    if (this.tutStep < 0) return;
    const order = ['build', 'learn', 'wave', 'move', 'cast'];
    const idx = order.indexOf(ev);
    if (idx === this.tutStep) {
      this.tutStep++;
      if (this.tutStep >= order.length) {
        this.tutStep = -1;
        this.hint.classList.add('hidden');
        this.app.save.data.tutorial = true;
        this.app.save.save();
        this.toast('教学完成！每 3 波可以选择一枚符文，祝你好运 ✨');
      }
    }
    this.updateTutorial();
  }

  updateTutorial() {
    if (this.tutStep < 0) return;
    const g = this.g;
    const v = this.app.view;
    if (this.selectedSpot || this.selectedTower || this.modal || this.targeting) {
      if (this.hintKey !== 'hidden') { this.hintKey = 'hidden'; this.hint.classList.add('hidden'); }
      return;
    }
    let text = '', x = v.w / 2, y = v.h / 2, arrow = 'down';
    const step = this.tutStep;
    if (step === 0) {
      const spot = g.spots.slice().sort((a, b) => Math.hypot(a.x - 360, a.y - 470) - Math.hypot(b.x - 360, b.y - 470))[0];
      const p = this.toScreen(spot.x, spot.y);
      text = '点击发光的石台，选择一座防御塔，再点一次确认建造';
      x = p.x; y = p.y - 34;
      this.tutSpot = spot;
    } else if (step === 1) {
      const b = this.skillBtns[0].btn.getBoundingClientRect();
      text = '英雄有 1 个技能点：点击技能学习它';
      x = b.left + b.width / 2; y = b.top - 6;
    } else if (step === 2) {
      const w = this.waveBtns[0];
      if (!w || w.btn.classList.contains('hidden')) { this.hint.classList.add('hidden'); return; }
      const b = w.btn.getBoundingClientRect();
      text = '准备好了？点击 ⚔️ 召唤第一波敌人';
      x = b.left + 26; y = b.bottom + 54; arrow = 'up';
    } else if (step === 3) {
      if (g.waveIdx < 0) return;
      text = '点击地面移动英雄，英雄会自动攻击、拦截敌人';
      x = v.w / 2; y = v.top + (v.h - v.top - v.bottom) * 0.55; arrow = 'none';
    } else if (step === 4) {
      const b = this.skillBtns[0].btn.getBoundingClientRect();
      text = '点击技能释放（范围技能需再点地图选择位置）';
      x = b.left + b.width / 2; y = b.top - 6;
    }
    const key = `${step}:${Math.round(x)}:${Math.round(y)}`;
    if (this.hintKey === key) return;
    this.hintKey = key;
    this.hint.textContent = text;
    this.hint.className = 'hint arrow-' + arrow;
    const hw = Math.min(260, v.w - 24);
    const left = clamp(x - hw / 2, 12, v.w - hw - 12);
    this.hint.style.width = hw + 'px';
    this.hint.style.left = left + 'px';
    this.hint.style.setProperty('--ax', `${clamp(x - left, 16, hw - 16)}px`);
    if (arrow === 'up') { this.hint.style.top = y + 'px'; this.hint.style.bottom = ''; }
    else { this.hint.style.top = ''; this.hint.style.bottom = v.h - y + 10 + 'px'; }
  }

  // ======================= 弹窗 =======================
  openModal(content, { closable = true, cls = '' } = {}) {
    this.closeModal(true);
    this.closeMenu();
    this.targeting = null;
    this.modal = true;
    this.modalClosable = closable;
    this.g.modalPause = true;
    const box = h('div.modal' + (cls ? '.' + cls : ''), {}, content);
    const overlay = h('div.overlay', {}, box);
    if (closable) overlay.addEventListener('click', (e) => { if (e.target === overlay) this.closeModal(); });
    this.modalEl = overlay;
    this.app.uiRoot.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add('show'));
    return box;
  }

  closeModal(silent) {
    if (!this.modalEl) return;
    this.modalEl.remove();
    this.modalEl = null;
    this.modal = false;
    if (!this.g.runeOffer) this.g.modalPause = false;
    if (!silent) this.app.audio.play('uiBack');
  }

  openPause() {
    const s = this.app.save.data.settings;
    const box = h('div', {},
      h('h2', {}, '暂停'),
      h('div.mapline', {}, `${this.g.def.name} · ${this.g.diff.name}${this.g.endless ? ' · 无尽' : ''}`),
      h('div.btncol', {},
        tap(h('button.btn.primary', {}, '▶ 继续游戏'), () => this.closeModal()),
        tap(h('button.btn', {}, '↻ 重新开始'), () => { this.closeModal(true); this.app.restartGame(); }),
        tap(h('button.btn', {}, '🏠 返回关卡选择'), () => { this.closeModal(true); this.app.quitGame(); }),
      ),
      this.app.settingsToggles(),
      h('div.runelist', {}, ...(this.g.runesTaken.length ? [h('div.sub', {}, '本局符文')] : []),
        ...this.g.runesTaken.map((id) => {
          const r = this.app.runeById(id);
          return h('span.runechip', { style: { '--rc': RARITY[r.rarity].color }, title: r.desc }, `${r.icon} ${r.name}`);
        })),
    );
    this.openModal(box);
  }

  openRunes(options) {
    const g = this.g;
    let chosen = null;
    const cards = options.map((r) => {
      const card = h('button.runecard', { style: { '--rc': RARITY[r.rarity].color } },
        h('div.rr', {}, RARITY[r.rarity].name),
        h('div.ricon', {}, r.icon),
        h('div.rname', {}, r.name),
        h('div.rdesc', {}, r.desc));
      tap(card, () => {
        this.app.audio.play('ui');
        if (chosen === r) return confirm();
        chosen = r;
        cards.forEach((c) => c.classList.toggle('sel', c === card));
        ok.disabled = false;
        ok.textContent = `选择「${r.name}」`;
      });
      return card;
    });
    const confirm = () => {
      if (!chosen) return;
      this.closeModal(true);
      g.chooseRune(chosen);
    };
    const ok = tap(h('button.btn.primary', { disabled: true }, '点选一枚符文'), confirm);
    const reroll = tap(h('button.btn.small', { disabled: g.rerolls <= 0 }, `🎲 重抽（剩余 ${g.rerolls}）`), () => { if (g.rerolls > 0) { this.closeModal(true); g.rerollRunes(); } });
    const box = h('div', {},
      h('h2.glow', {}, '✨ 符文降临 ✨'),
      h('div.sub', {}, `第 ${g.waveIdx + 1} 波已完成 · 选择一枚符文强化本局`),
      h('div.runecards', {}, ...cards),
      h('div.btnrow', {}, reroll, ok));
    this.openModal(box, { closable: false, cls: 'runes' });
  }

  openHeroPanel(tab = 'hero') {
    const g = this.g, hero = g.hero, d = hero.def, st = hero.st;
    const body = h('div.heropanel');
    const render = () => {
      clear(body);
      const head = h('div.hphead', {},
        h('div.hpic', { style: { '--hc': d.color } }, h('img', { src: heroUrl(d.id), alt: '' })),
        h('div', {},
          h('div.hname', {}, `${d.name} · ${d.title}`),
          h('div.hrole', {}, `Lv.${hero.level}  ${d.role}  ·  技能点 ${hero.skillPoints}`),
          h('div.hstats', {},
            h('span', {}, `❤️ ${Math.round(hero.hp)}/${Math.round(st.maxHp)}`),
            h('span', {}, `⚔️ ${Math.round(st.dmg[0])}-${Math.round(st.dmg[1])}`),
            h('span', {}, `🛡 ${Math.round(hero.armorNow())}`),
            h('span', {}, `⏱ ${st.rate.toFixed(2)}s`),
            h('span', {}, `👟 ${Math.round(st.speed)}`),
            st.cdr ? h('span', {}, `🧘 -${Math.round(st.cdr * 100)}%`) : null)));
      body.appendChild(head);
      // 技能
      const sk = h('div.skilllist');
      d.skills.forEach((s, i) => {
        const L = hero.skillLevels[i];
        const can = hero.canLearn(i);
        const req = skillReqLevel(s, L + 1);
        sk.appendChild(h('div.skrow' + (L ? '' : '.off'), {},
          h('div.skic', {}, h('img', { src: skillIconUrl(s.id), alt: '' }), h('b', {}, s.key)),
          h('div.skbody', {}, h('div.skname', {}, `${s.name} `, h('small', {}, `${s.passive ? '被动' : s.ult ? '大招' : '主动'} · ${L}/${s.max}`)), h('div.skdesc', {}, s.desc(Math.max(0, L - (L === 0 ? 0 : 1))))),
          L < s.max ? tap(h('button.btn.small' + (can ? '.primary' : ''), { disabled: !can }, can ? '学习' : `Lv.${req}`), () => { if (hero.learn(i)) { this.app.audio.play('upgrade'); this.refreshSkills(true); render(); } }) : h('span.maxtag', {}, 'MAX')));
      });
      body.appendChild(sk);
      // 装备
      const slots = h('div.slots', {}, h('div.sub', {}, `装备栏（${hero.items.length}/${ITEM_SLOTS}）· 点击出售（返还 50%）`));
      const row = h('div.slotrow');
      for (let i = 0; i < ITEM_SLOTS; i++) {
        const id = hero.items[i];
        const it = id && ITEMS.find((x) => x.id === id);
        row.appendChild(tap(h('button.slot' + (it ? '' : '.empty'), { title: it ? it.desc : '' }, it ? it.icon : '＋'), () => { if (it) { g.sellItem(i); render(); } }));
      }
      slots.appendChild(row);
      body.appendChild(slots);
      const shop = h('div.shop', {}, h('div.sub', {}, `商店 · 💰 ${fmt(g.gold)}`));
      const grid = h('div.shopgrid');
      for (const it of ITEMS) {
        const can = g.gold >= it.cost && hero.items.length < ITEM_SLOTS;
        grid.appendChild(tap(h('button.item' + (can ? '' : '.poor'), {},
          h('span.iic', {}, it.icon),
          h('span.iname', {}, it.name),
          h('span.idesc', {}, it.desc),
          h('span.icost', {}, `💰${it.cost}`)), () => { if (g.buyItem(it.id)) render(); else if (hero.items.length >= ITEM_SLOTS) this.toast('装备栏已满'); }));
      }
      shop.appendChild(grid);
      body.appendChild(shop);
    };
    render();
    const box = h('div', {}, body, h('div.btnrow', {}, tap(h('button.btn.primary', {}, '返回战斗'), () => this.closeModal())));
    this.openModal(box, { cls: 'wide' });
    if (tab === 'shop') setTimeout(() => body.querySelector('.shop')?.scrollIntoView({ block: 'start' }), 30);
  }

  showResult(res) {
    const g = this.g;
    const win = res.win;
    const stars = h('div.stars');
    if (win) {
      for (let i = 0; i < 3; i++) {
        const s = h('span.star' + (i < res.stars ? '.on' : ''), {}, '★');
        s.style.animationDelay = `${0.3 + i * 0.25}s`;
        stars.appendChild(s);
        if (i < res.stars) setTimeout(() => this.app.audio.play('star'), 300 + i * 250);
      }
    }
    const box = h('div', {},
      h('h2.' + (win ? 'win' : 'lose'), {}, win ? '胜 利 ！' : g.endless ? '无尽挑战结束' : '防线失守'),
      win ? stars : h('div.sub', {}, g.endless ? `坚持到第 ${res.waves} 波` : `坚持到第 ${res.waves} / ${g.totalWaves} 波`),
      h('div.resgrid', {},
        h('div', {}, h('b', {}, fmt(g.stats.kills)), h('small', {}, '击杀')),
        h('div', {}, h('b', {}, `Lv.${g.hero.level}`), h('small', {}, '英雄等级')),
        h('div', {}, h('b', {}, fmt(g.stats.goldEarned)), h('small', {}, '获得金币')),
        h('div', {}, h('b', {}, `${g.lives}/${g.maxLives}`), h('small', {}, '剩余生命'))),
      h('div.glory', {}, `🏆 荣耀 +${res.glory}`, res.firstClear ? h('small', {}, '（首通奖励）') : null),
      res.unlocks.length ? h('div.unlock', {}, ...res.unlocks.map((u) => h('div', {}, '🔓 ' + u))) : null,
      !win && !g.endless ? h('div.tipbox', {}, '💡 ' + this.app.randomTip()) : null,
      h('div.btncol', {},
        win && res.nextMap !== null ? tap(h('button.btn.primary', {}, '下一关 ▶'), () => { this.closeModal(true); this.app.openHeroSelect(res.nextMap); }) : null,
        tap(h('button.btn' + (win && res.nextMap !== null ? '' : '.primary'), {}, '↻ 再来一局'), () => { this.closeModal(true); this.app.restartGame(); }),
        tap(h('button.btn', {}, '🏠 返回'), () => { this.closeModal(true); this.app.quitGame(); }),
      ));
    this.openModal(box, { closable: false, cls: win ? 'result win' : 'result' });
  }
}
