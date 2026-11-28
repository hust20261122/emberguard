// 游戏核心：状态、规则与战斗结算
import { buildMap } from '../data/maps.js';
import { ENEMIES, armorReduction } from '../data/enemies.js';
import { TOWERS } from '../data/towers.js';
import { HEROES } from '../data/heroes.js';
import { RUNES, RARITY, ITEMS, ITEM_SLOTS, TALENTS, DIFFICULTIES } from '../data/progression.js';
import { Enemy, Tower, Hero, Ally, Projectile } from './entities.js';
import { generateWave, waveDuration } from './waves.js';
import { Particles } from '../render/particles.js';
import { FX } from '../render/fx.js';
import { dist, dist2, rand, weightedPick, vibrate, fmt } from '../util.js';

const RUNE_MAX = { common: 3, rare: 2, epic: 1 };
const RUNE_EVERY = 3;

export class Game {
  constructor(opts) {
    this.opts = opts;
    this.mapIndex = opts.mapIndex;
    this.map = buildMap(opts.mapIndex);
    this.def = this.map.def;
    this.theme = this.map.theme;
    this.diff = DIFFICULTIES[opts.difficulty || 'normal'];
    this.endless = !!opts.endless;
    this.audio = opts.audio || null;
    this.onEvent = opts.onEvent || (() => {});
    this.headless = !!opts.headless;
    this.settings = opts.settings || { damageNumbers: true, vibrate: true };
    this.nextId = 1;

    this.mods = {
      towerDmg: { arrow: 0, cannon: 0, arcane: 0, frost: 0, shrine: 0 },
      allDmg: 0, towerRate: 0, towerRange: 0, splash: 0, costMul: 1, killGold: 0,
      heroDmg: 0, heroHp: 0, heroRegen: 0, heroArmor: 0, heroCdr: 0, heroRespawn: 1, heroXp: 0,
      slowBonus: 0, slowDur: 0, critChance: 0, armorPen: 0, magicPen: 0,
      interest: 0, interestCap: 0, waveGold: 0, deathExplode: 0, slowedAmp: 0,
      enemySpeed: 1, doubleCast: 0, skyfire: 0, bossDmg: 0, airDmg: 0, sellRefund: 0.6, earlyBonus: 0,
    };

    this.gold = Math.round(this.def.startGold * this.diff.gold);
    // 后期关卡敌人更肉，击杀金币同步提高，保持经济节奏
    this.goldMul = this.def.waves.goldMul || 1;
    this.lives = this.diff.lives;
    this.rerolls = 1;

    // 局外天赋
    const talents = opts.talents || {};
    for (const t of TALENTS) if (talents[t.id]) t.apply(this, talents[t.id]);
    this.maxLives = this.lives;

    this.enemies = [];
    this.towers = [];
    this.projectiles = [];
    this.zones = [];
    this.allies = [];
    this.particles = new Particles();
    this.fx = new FX(this);
    this.spots = this.map.spots.map((s) => ({ ...s, tower: null }));

    this.hero = new Hero(this, HEROES[opts.heroId || 'ember']);

    this.waveIdx = -1;
    this.totalWaves = this.def.waves.count;
    this.spawners = [];
    this.waveSpawning = false;
    this.waveTimer = null;
    this.waveTimerMax = 1;
    this.currentHpMul = 1;
    this.runePending = 0;
    this.runeOffer = null;
    this.runesTaken = [];
    this.pendingWaveStart = false;
    this.modalPause = false;
    this.state = 'playing';
    this.time = 0;
    this.skyfireT = 8;
    this.shakeAmt = 0;
    this.flashT = 0;
    this.slowMoT = 0;
    this.bossRef = null;
    this.waveCache = new Map();
    this.stats = { kills: 0, leaks: 0, goldEarned: 0, built: 0, skills: 0, bossKills: 0, dmg: 0, leakTypes: {} };
  }

  // ---------------- 工具 ----------------
  sfx(name) { if (this.audio && !this.headless) this.audio.play(name); }
  sfxLoop(name) { this.sfx(name); }
  shake(a) { if (!this.headless) this.shakeAmt = Math.min(18, Math.max(this.shakeAmt, a)); }
  floatText(x, y, str, color, size, opts) { if (!this.headless && !this.quiet) this.fx.text(x, y, str, color, size, opts); }
  emit(type, data) { this.onEvent(type, data); }
  cost(base) { return Math.round(base * this.mods.costMul); }
  addGold(n, x, y) {
    n = Math.round(n);
    this.gold += n;
    if (n > 0) this.stats.goldEarned += n;
    if (x !== undefined) this.floatText(x, y, `+${n}`, '#ffd84a', 15, { vy: -40, dur: 0.8 });
  }
  addLives(n) { this.lives += n; this.maxLives = Math.max(this.maxLives, this.lives); }

  peekWave(n) {
    if (!this.lenFactor) {
      const avg = this.map.paths.reduce((a, p) => a + p.length, 0) / this.map.paths.length;
      this.lenFactor = Math.min(1.1, Math.sqrt(avg / 2400));
    }
    if (!this.waveCache.has(n)) this.waveCache.set(n, generateWave(this.def, n, this.endless, this.lenFactor));
    return this.waveCache.get(n);
  }
  get isLastWave() { return !this.endless && this.waveIdx >= this.totalWaves - 1; }
  get canCallWave() {
    return this.state === 'playing' && !this.waveSpawning && (this.endless || this.waveIdx < this.totalWaves - 1);
  }

  onScreen(e) { return e.y > -6 && e.x > -6 && e.x < 726 && e.y < 1286; }

  enemiesInRadius(x, y, r, air = true) {
    const out = [];
    for (const e of this.enemies) {
      if (e.dead || (!air && e.flying) || !this.onScreen(e)) continue;
      if (dist2(e.x, e.y, x, y) <= (r + e.r * 0.6) ** 2) out.push(e);
    }
    return out;
  }

  findTargets(x, y, range, air, mode, count) {
    const cands = [];
    for (const e of this.enemies) {
      if (e.dead || (!air && e.flying) || !this.onScreen(e)) continue;
      const d2 = dist2(e.x, e.y, x, y);
      if (d2 > (range + e.r * 0.6) ** 2) continue;
      cands.push({ e, d2 });
    }
    if (!cands.length) return [];
    if (mode === 'strong') cands.sort((a, b) => b.e.hp - a.e.hp);
    else if (mode === 'close') cands.sort((a, b) => a.d2 - b.d2);
    else cands.sort((a, b) => a.e.remaining - b.e.remaining);
    return cands.slice(0, count).map((c) => c.e);
  }

  predict(e, T) {
    if (e.engaged || e.isDisabled()) return { x: e.x, y: e.y };
    const sp = e.speed * (1 - e.slowMul) * this.mods.enemySpeed * e.speedMul;
    const p = e.path.at(e.dist + sp * T);
    return { x: p.x + p.nx * e.lateral, y: p.y + p.ny * e.lateral };
  }

  blockers() {
    const out = [];
    const h = this.hero;
    if (h && !h.dead && !h.moveTarget) out.push(h);
    for (const a of this.allies) if (!a.dead && a.block > 0) out.push(a);
    return out;
  }

  release(e) {
    const b = e.engaged;
    if (b) b.engaged = b.engaged.filter((x) => x !== e);
    e.engaged = null;
    e.tauntT = 0;
  }
  releaseAll(b) {
    for (const e of b.engaged) if (e.engaged === b) { e.engaged = null; e.tauntT = 0; }
    b.engaged = [];
  }

  // ---------------- 战斗结算 ----------------
  damage(e, amount, type, src = {}, opts = {}) {
    if (!e || e.dead) return 0;
    let a = amount;
    const m = this.mods;
    if (e.flying && m.airDmg) a *= 1 + m.airDmg;
    if (e.boss && m.bossDmg) a *= 1 + m.bossDmg;
    if (m.slowedAmp && e.isSlowed()) a *= 1 + m.slowedAmp;
    if (e.ampT > 0) a *= 1 + e.ampVal;
    let crit = !!opts.crit;
    if (src.tower && m.critChance && !opts.dot && Math.random() < m.critChance) { a *= 2; crit = true; }
    if (type === 'phys') a *= 1 - armorReduction(e.armor - m.armorPen);
    else if (type === 'magic') a *= 1 - Math.max(0, e.mr - m.magicPen);
    if (e.shieldT > 0) a *= 0.5;
    if (a <= 0) return 0;
    e.hp -= a;
    if (!opts.dot) e.hitFlash = 0.08;
    this.stats.dmg += a;
    if (src.tower) src.tower.dmgDone += a;
    if (!this.headless && this.settings.damageNumbers !== false && !opts.noText && !opts.dot) {
      if (crit) this.fx.text(e.x, e.y - e.r - 12, fmt(a) + '!', '#ffe14a', 19, { pop: 1.6 });
      else if (src.hero && (opts.heroHit || src.skill)) this.fx.text(e.x, e.y - e.r - 10, fmt(a), src.skill ? '#ffffff' : '#ffd0a0', src.skill ? 16 : 13);
    }
    if (e.hp <= 0) this.kill(e, src);
    return a;
  }

  splash(x, y, r, dmg, type, src, air) {
    const hits = this.enemiesInRadius(x, y, r, air);
    for (const e of hits) {
      const d = dist(e.x, e.y, x, y);
      this.damage(e, dmg * (1 - 0.4 * Math.min(1, d / r)), type, src);
    }
    return hits;
  }

  stun(e, t) { if (!e.dead) e.stunT = Math.max(e.stunT, e.boss ? t * 0.5 : t); }
  freeze(e, t) { if (!e.dead) e.freezeT = Math.max(e.freezeT, e.boss ? t * 0.4 : t); }
  slow(e, mul, t) {
    if (e.dead) return;
    const mm = e.boss ? mul * 0.6 : mul;
    if (mm >= e.slowMul) { e.slowMul = mm; e.slowT = Math.max(e.slowT, t); }
    else e.slowT = Math.max(e.slowT, t * 0.5);
  }
  poison(e, p, src) {
    const dmgMul = src.tower ? src.tower.stats(this).dmgMul : 1;
    const dps = p.dps * dmgMul;
    if (!e.poison || e.poison.dps <= dps) e.poison = { dps, t: p.dur, armorRed: p.armorRed, spread: p.spread, src };
    else e.poison.t = p.dur;
  }
  taunt(e, b, dur) {
    if (e.dead || e.flying) return;
    if (e.engaged && e.engaged !== b) this.release(e);
    e.engaged = b;
    e.tauntT = dur;
    if (!b.engaged.includes(e)) b.engaged.push(e);
  }

  chainLightning(tower, from, first, dmg, chain, falloff, stun) {
    const hit = new Set([first]);
    const pts = [from, { x: first.x, y: first.y - 8 }];
    const src = { tower };
    this.damage(first, dmg, 'magic', src);
    if (stun) this.stun(first, stun);
    let cur = first, d = dmg;
    for (let i = 1; i < chain; i++) {
      let best = null, bd = 140 * 140;
      for (const e of this.enemies) {
        if (e.dead || hit.has(e) || !this.onScreen(e)) continue;
        const dd = dist2(e.x, e.y, cur.x, cur.y);
        if (dd < bd) { bd = dd; best = e; }
      }
      if (!best) break;
      d *= falloff;
      hit.add(best);
      pts.push({ x: best.x, y: best.y - 8 });
      this.damage(best, d, 'magic', src);
      if (stun) this.stun(best, stun);
      cur = best;
    }
    if (!this.headless) {
      this.fx.bolt(pts, '#a8d8ff');
      for (const p of pts.slice(1)) this.particles.burst(p.x, p.y, 4, { color: ['#ffffff', '#9fd4ff'], speed: 90, life: 0.3, size: 2, additive: true, shape: 'spark' });
    }
  }

  kill(e, src) {
    if (e.dead) return;
    e.dead = true;
    e.hp = 0;
    if (e.engaged) this.release(e);
    this.stats.kills++;
    if (src.tower) src.tower.kills++;
    const def = e.def;
    let gold = def.gold * this.diff.gold * this.goldMul * (1 + this.mods.killGold);
    if (src.hero && src.hero.isHero) { gold += src.hero.st.goldPerKill; src.hero.kills++; }
    for (const t of this.towers) {
      if (t.kind === 'shrine' && t.branch === 'a' && dist2(t.x, t.y, e.x, e.y) <= t.stats(this).range ** 2) {
        gold += t.tierData.killGold;
        break;
      }
    }
    if (this.headless) this.addGold(gold);
    else {
      this.addGold(gold);
      const n = gold >= 60 ? 6 : gold >= 14 ? 2 : 1;
      let ok = true;
      for (let i = 0; i < n; i++) ok = this.fx.coin(e.x, e.y - 14, i * 0.05) && ok;
      if (!ok) this.floatText(e.x, e.y - 12, `+${Math.round(gold)}`, '#ffd84a', 14, { vy: -40, dur: 0.8 });
      if (!e.boss) this.fx.corpse(e);
      if (def.split) this.fx.decal(e.x, e.y, 'slime', e.r * 2, 6);
    }
    const h = this.hero;
    if (h) {
      const xp = def.xp * (h.dead ? 0.3 : dist2(h.x, h.y, e.x, e.y) < 320 * 320 ? 1 : 0.6);
      h.gainXp(this, xp);
    }
    // 特效
    if (!this.headless) {
      this.particles.burst(e.x, e.y - 6, e.boss ? 60 : 12, { color: [def.color, '#2a1a2a', '#ffffff'], speed: e.boss ? 260 : 120, life: e.boss ? 1.2 : 0.6, size: e.boss ? 7 : 4, gravity: 120 });
      this.particles.burst(e.x, e.y - 6, e.boss ? 20 : 4, { color: ['#3a2a3a', '#5a4a5a'], speed: 40, life: 0.9, size: e.boss ? 18 : 8, shape: 'smoke', vy: -30 });
    }
    this.sfx(e.boss ? 'bossdie' : e.flying ? 'diefly' : 'die');
    if (e.boss) {
      this.stats.bossKills++;
      this.shake(16);
      this.slowMoT = 1.1;
      this.fx.bossDeath(e);
      this.floatText(e.x, e.y - 70, `击败 ${def.name}！`, '#ffe14a', 28, { dur: 2, vy: -30 });
      if (this.bossRef === e) this.bossRef = null;
      this.emit('bossDead', e);
    }
    if (def.split) {
      for (let i = 0; i < def.split.n; i++) {
        this.spawnEnemy(def.split.type, e.pathIdx, e.maxHp / def.hp, { dist: Math.max(0, e.dist + (i ? 14 : -14)), lateral: e.lateral + (i ? 10 : -10) });
      }
    }
    if (e.poison && e.poison.spread) {
      const near = this.enemiesInRadius(e.x, e.y, 95, true).filter((o) => !o.dead && !o.poison).slice(0, 3);
      for (const o of near) {
        o.poison = { ...e.poison, t: 3 };
        if (!this.headless) this.fx.streak(e.x, e.y, o.x, o.y, '#9dff5a');
      }
    }
    if (this.mods.deathExplode && Math.random() < this.mods.deathExplode) {
      const dmg = 50 * (1 + 0.06 * Math.max(0, this.waveIdx));
      this.fx.explosion(e.x, e.y, 60, '#ff9a3d', true);
      const x = e.x, y = e.y;
      for (const o of this.enemiesInRadius(x, y, 60, true)) this.damage(o, dmg, 'magic', { explode: true }, { noText: true });
    }
  }

  leak(e) {
    if (e.dead) return;
    e.dead = true;
    if (e.engaged) this.release(e);
    const loss = e.def.lives;
    this.lives = Math.max(0, this.lives - loss);
    this.stats.leaks += loss;
    this.stats.leakTypes[e.type] = (this.stats.leakTypes[e.type] || 0) + loss;
    this.flashT = 0.5;
    this.fx.coreHit(this.map.core.x, this.map.core.y);
    this.floatText(this.map.core.x, this.map.core.y - 60, `-${loss} ❤`, '#ff5050', 24);
    this.shake(e.boss ? 14 : 5);
    this.sfx('leak');
    if (this.settings.vibrate !== false) vibrate(e.boss ? 120 : 40);
    if (e === this.bossRef) this.bossRef = null;
    if (this.lives <= 0 && this.state === 'playing') this.lose();
  }

  spawnEnemy(type, pathIdx, hpMul, opts) {
    const e = new Enemy(this, type, pathIdx, hpMul * this.diff.hp, opts);
    this.enemies.push(e);
    if (e.boss) {
      this.bossRef = e;
      this.shake(8);
      this.sfx('bossroar');
      this.emit('boss', e);
    }
    return e;
  }

  spawnAlly(kind, x, y, opts) {
    const a = new Ally(this, kind, x, y, opts);
    this.allies.push(a);
    return a;
  }

  addProjectile(o) { this.projectiles.push(new Projectile(o)); }
  addZone(z) { z.t = 0; z.acc = z.tick; this.zones.push(z); return z; }

  // ---------------- 玩家操作 ----------------
  build(spot, kind) {
    if (spot.tower || this.state !== 'playing') return false;
    const cost = this.cost(TOWERS[kind].levels[0].cost);
    if (this.gold < cost) { this.emit('toast', '金币不足'); this.sfx('error'); return false; }
    this.gold -= cost;
    const t = new Tower(this, spot, kind, cost);
    spot.tower = t;
    this.towers.push(t);
    this.stats.built++;
    if (!this.headless) {
      this.particles.burst(spot.x, spot.y, 16, { color: ['#c9b38f', '#8d7a5e'], speed: 110, life: 0.6, size: 6, shape: 'smoke' });
      this.fx.ring(spot.x, spot.y, 50, '#ffe9b0', 0.5, 4);
    }
    this.sfx('build');
    if (this.settings.vibrate !== false) vibrate(12);
    this.emit('built', t);
    return true;
  }

  upgrade(t, opt) {
    const cost = this.cost(opt.cost);
    if (this.gold < cost) { this.emit('toast', '金币不足'); this.sfx('error'); return false; }
    this.gold -= cost;
    t.invested += cost;
    if (opt.type === 'level') t.level++;
    else if (opt.type === 'branch') { t.branch = opt.branch; t.blevel = 1; }
    else if (opt.type === 'master') t.blevel = 2;
    t.beamTarget = null;
    t.cd = Math.min(t.cd, 0.3);
    if (!this.headless) {
      this.fx.ring(t.x, t.y - 20, 60, '#ffe37a', 0.6, 5);
      this.particles.burst(t.x, t.y - 30, 18, { color: ['#fff3a0', '#ffd24a', '#ffffff'], speed: 120, life: 0.7, size: 3, additive: true, vy: -60 });
    }
    t.flash = 0.4;
    this.sfx('upgrade');
    if (this.settings.vibrate !== false) vibrate(15);
    return true;
  }

  sell(t) {
    const refund = Math.round(t.invested * this.mods.sellRefund);
    this.addGold(refund, t.x, t.y - 30);
    this.towers = this.towers.filter((x) => x !== t);
    t.spot.tower = null;
    this.particles.burst(t.x, t.y, 20, { color: ['#c9b38f', '#8d7a5e'], speed: 130, life: 0.7, size: 7, shape: 'smoke' });
    this.sfx('sell');
  }
  sellValue(t) { return Math.round(t.invested * this.mods.sellRefund); }

  buyItem(id) {
    const item = ITEMS.find((i) => i.id === id);
    const h = this.hero;
    if (!item || h.items.length >= ITEM_SLOTS) return false;
    if (this.gold < item.cost) { this.emit('toast', '金币不足'); this.sfx('error'); return false; }
    this.gold -= item.cost;
    h.items.push(id);
    h.refresh();
    this.sfx('buy');
    return true;
  }
  sellItem(idx) {
    const h = this.hero;
    const id = h.items[idx];
    if (!id) return;
    const item = ITEMS.find((i) => i.id === id);
    h.items.splice(idx, 1);
    h.refresh();
    h.hp = Math.min(h.hp, h.st.maxHp);
    this.addGold(Math.round(item.cost * 0.5));
    this.sfx('sell');
  }

  callNextWave() {
    if (!this.canCallWave) return false;
    if (this.runePending > 0) { this.pendingWaveStart = true; this.openRunes(); return true; }
    let bonus = 0;
    if (this.waveTimer !== null && this.waveTimer > 0.5) {
      bonus = Math.round(this.waveTimer * 2.5 * (1 + this.mods.earlyBonus));
      if (bonus > 0) {
        this.addGold(bonus);
        this.emit('toast', `提前召唤 +${bonus} 金币`);
      }
    }
    this.startWave();
    return true;
  }

  startWave() {
    this.waveIdx++;
    const wave = this.peekWave(this.waveIdx);
    this.currentWave = wave;
    this.currentHpMul = wave.hpMul;
    this.spawners = wave.groups.map((g) => ({ ...g, spawned: 0, t: 0 }));
    this.waveSpawning = true;
    this.waveTimer = null;
    // 波次开始收益
    if (this.mods.interest) {
      const it = Math.min(this.mods.interestCap, Math.round(this.gold * this.mods.interest));
      if (it > 0) { this.addGold(it); this.emit('toast', `利息 +${it} 金币`); }
    }
    if (this.mods.waveGold) this.addGold(this.mods.waveGold);
    if (this.waveIdx > 0) {
      for (const t of this.towers) {
        if (t.kind === 'shrine' && t.buildT >= 1 && t.tierData.gold) {
          this.addGold(t.tierData.gold, t.x, t.y - 50);
          for (let i = 0; i < 3; i++) this.fx.coin(t.x, t.y - 50, 0.2 + i * 0.08);
          if (!this.headless) this.particles.burst(t.x, t.y - 40, 10, { color: ['#ffe14a', '#fff3a0'], speed: 80, life: 0.8, size: 3, additive: true, vy: -40 });
        }
      }
    }
    this.sfx(wave.boss ? 'bosswave' : 'wave');
    this.emit('wave', wave);
  }

  // ---------------- 符文 ----------------
  openRunes() {
    if (this.runeOffer) return;
    this.runeOffer = this.rollRunes();
    this.modalPause = true;
    this.sfx('rune');
    this.emit('runes', this.runeOffer);
  }
  rollRunes() {
    const counts = {};
    for (const id of this.runesTaken) counts[id] = (counts[id] || 0) + 1;
    const pool = RUNES.filter((r) => (counts[r.id] || 0) < (r.id === 'awaken' ? 2 : RUNE_MAX[r.rarity]) && !(r.id === 'awaken' && this.hero.level >= 9));
    const out = [];
    for (let i = 0; i < 3 && pool.length; i++) {
      const rar = weightedPick(Object.keys(RARITY), (k) => RARITY[k].weight * (pool.some((r) => r.rarity === k && !out.includes(r)) ? 1 : 0));
      const cands = pool.filter((r) => r.rarity === rar && !out.includes(r));
      if (!cands.length) continue;
      out.push(cands[Math.floor(Math.random() * cands.length)]);
    }
    return out;
  }
  rerollRunes() {
    if (this.rerolls <= 0) return false;
    this.rerolls--;
    this.runeOffer = this.rollRunes();
    this.sfx('reroll');
    this.emit('runes', this.runeOffer);
    return true;
  }
  chooseRune(rune) {
    rune.apply(this);
    this.runesTaken.push(rune.id);
    this.hero.refresh();
    this.runePending = Math.max(0, this.runePending - 1);
    this.runeOffer = null;
    this.modalPause = false;
    this.sfx('runepick');
    this.emit('runeChosen', rune);
    if (this.pendingWaveStart) {
      this.pendingWaveStart = false;
      this.startWave();
    }
  }

  // ---------------- 主循环 ----------------
  tick(realDt, speed) {
    if (this.flashT > 0) this.flashT -= realDt;
    if (this.shakeAmt > 0) this.shakeAmt = Math.max(0, this.shakeAmt - realDt * 30);
    if (this.state !== 'playing') {
      // 结算后继续播放特效（彩带、爆炸等）
      this.particles.update(realDt);
      this.fx.update(realDt);
      return;
    }
    let scale = 1;
    if (this.slowMoT > 0) { this.slowMoT -= realDt; scale = 0.35; }
    const simDt = realDt * speed * scale;
    const steps = Math.max(1, Math.ceil(simDt / (1 / 60)));
    const h = simDt / steps;
    for (let i = 0; i < steps; i++) {
      if (this.state !== 'playing' || this.modalPause) break;
      this.update(h);
    }
  }

  update(dt) {
    this.time += dt;

    // 出怪
    if (this.waveSpawning) {
      let done = true;
      for (const s of this.spawners) {
        if (s.spawned >= s.count) continue;
        done = false;
        s.t += dt;
        while (s.spawned < s.count && s.t >= s.delay + s.spawned * s.gap) {
          this.spawnEnemy(s.type, s.path % this.map.paths.length, s.boss ? this.currentWave.bossHpMul : this.currentHpMul, {});
          s.spawned++;
        }
      }
      if (done) {
        this.waveSpawning = false;
        if ((this.waveIdx + 1) % RUNE_EVERY === 0 && !this.isLastWave) this.runePending++;
        if (!this.isLastWave) {
          const nextBoss = this.peekWave(this.waveIdx + 1).boss;
          this.waveTimer = this.waveTimerMax = nextBoss ? 24 : 18;
        }
        this.emit('waveSpawned', this.waveIdx);
      }
    } else if (this.waveTimer !== null) {
      this.waveTimer -= dt;
      if (this.waveTimer <= 0) {
        this.waveTimer = null;
        if (this.runePending > 0) { this.pendingWaveStart = true; this.openRunes(); return; }
        this.startWave();
      }
    }

    if (this.runePending > 0 && !this.runeOffer && !this.waveSpawning && this.enemies.length === 0 && this.waveIdx >= 0) {
      this.openRunes();
      return;
    }

    // 光环
    this.updateAuras();

    // 实体
    const h = this.hero;
    h.update(this, dt);
    for (const a of this.allies) a.update(this, dt);
    this.allies = this.allies.filter((a) => !a.dead);
    this.updateBlocking();
    this.updateShieldAura();
    for (const e of this.enemies) if (!e.dead) e.update(this, dt);
    for (const t of this.towers) t.update(this, dt);
    for (const p of this.projectiles) p.update(this, dt);
    this.projectiles = this.projectiles.filter((p) => !p.dead);

    // 区域效果
    for (const z of this.zones) {
      if (z.follow) {
        if (z.follow.dead) { z.t = z.dur; continue; }
        z.x = z.follow.x; z.y = z.follow.y;
      }
      z.t += dt;
      z.acc += dt;
      while (z.acc >= z.tick && z.t <= z.dur + 0.001) { z.acc -= z.tick; z.onTick(z); }
    }
    this.zones = this.zones.filter((z) => z.t < z.dur);

    // 天火符文
    if (this.mods.skyfire) {
      this.skyfireT -= dt;
      if (this.skyfireT <= 0) {
        this.skyfireT = 12 / this.mods.skyfire;
        const t = this.findTargets(360, 640, 2000, true, 'strong', 1)[0];
        if (t) {
          const p = this.predict(t, 0.6);
          const dmg = 240 + 25 * this.waveIdx;
          this.fx.meteor(p.x, p.y, 0.6, () => {
            for (const e of this.enemiesInRadius(p.x, p.y, 85, true)) this.damage(e, dmg, 'magic', { skyfire: true });
            this.fx.explosion(p.x, p.y, 85, '#ff7a1f');
            this.shake(6);
            this.sfx('meteor');
          });
        }
      }
    }

    this.enemies = this.enemies.filter((e) => !e.dead);
    this.particles.update(dt);
    this.fx.update(dt);

    // 胜利判定
    if (this.state === 'playing' && this.isLastWave && !this.waveSpawning && this.enemies.length === 0) this.win();
  }

  updateAuras() {
    const shrines = this.towers.filter((t) => t.def.support && t.buildT >= 1 && t.stunT <= 0);
    const h = this.hero;
    const heroAura = h && !h.dead && h.st.towerAura ? h.st.towerAura : 0;
    const heroRate = h && !h.dead ? h.st.towerRateAura : 0;
    for (const t of this.towers) {
      const a = t.aura;
      a.dmg = 0; a.rate = 0; a.range = 0;
      if (t.def.support) continue;
      for (const s of shrines) {
        const sa = s.tierData.aura;
        if (dist2(s.x, s.y, t.x, t.y) > s.stats(this).range ** 2) continue;
        a.dmg = Math.max(a.dmg, sa.dmg || 0);
        a.rate = Math.max(a.rate, sa.rate || 0);
        a.range = Math.max(a.range, sa.range || 0);
      }
      if (heroAura && dist2(h.x, h.y, t.x, t.y) < h.st.towerAuraR ** 2) a.dmg += heroAura;
      if (heroRate && dist2(h.x, h.y, t.x, t.y) < 200 * 200) a.rate += heroRate;
    }
  }

  updateShieldAura() {
    const shields = this.enemies.filter((e) => e.def.aura && !e.dead);
    for (const e of this.enemies) {
      e.auraArmor = 0;
      for (const s of shields) {
        if (s !== e && dist2(s.x, s.y, e.x, e.y) < s.def.aura.radius ** 2) { e.auraArmor = s.def.aura.armor; break; }
      }
    }
  }

  updateBlocking() {
    const all = [this.hero, ...this.allies];
    for (const b of all) {
      if (!b.engaged.length) continue;
      const invalid = b.dead || (b.isHero && b.moveTarget);
      const keep = [];
      for (const e of b.engaged) {
        if (!invalid && !e.dead && e.engaged === b && dist2(e.x, e.y, b.x, b.y) < 120 * 120) keep.push(e);
        else if (e.engaged === b) { e.engaged = null; e.tauntT = 0; }
      }
      b.engaged = keep;
    }
    const blockers = this.blockers();
    if (!blockers.length) return;
    for (const e of this.enemies) {
      if (e.dead || e.flying || e.engaged || !this.onScreen(e)) continue;
      for (const b of blockers) {
        if (b.engaged.length >= b.block) continue;
        if (dist2(e.x, e.y, b.x, b.y) < (b.r + e.r + 10) ** 2) {
          e.engaged = b;
          b.engaged.push(e);
          break;
        }
      }
    }
  }

  win() {
    this.state = 'won';
    if (!this.headless) {
      const cols = ['#ffd24a', '#ff6b8a', '#6fd3ff', '#8aff7a', '#c86bff', '#ffffff'];
      for (let i = 0; i < 90; i++) {
        this.particles.burst(Math.random() * 720, -20 - Math.random() * 200, 1, { color: cols, speed: 60, vy: 140 + Math.random() * 120, gravity: 60, drag: 0.4, life: 4, size: 7, shape: 'square' });
      }
      const c = this.map.core;
      this.fx.ring(c.x, c.y - 40, 200, '#ffe37a', 1.2, 10);
    }
    this.sfx('victory');
    const lostFrac = 1 - this.lives / this.maxLives;
    this.stars = this.lives >= this.maxLives - 1 ? 3 : lostFrac <= 0.5 ? 2 : 1;
    this.emit('victory', this);
  }

  lose() {
    this.state = 'lost';
    if (!this.headless) {
      const c = this.map.core;
      this.fx.explosion(c.x, c.y - 40, 150, '#ff4a3a');
      this.particles.burst(c.x, c.y - 50, 40, { color: ['#ffb347', '#ff4a3a', '#fff3c4'], speed: 300, life: 1.4, size: 5, gravity: 300, shape: 'square', vy: -200 });
      this.shake(18);
    }
    this.sfx('defeat');
    this.emit('defeat', this);
  }
}
