// 自动驾驶：标题画面的背景战斗 & 开发用数值模拟共用
import { TOWERS } from '../data/towers.js';
import { ENEMIES } from '../data/enemies.js';

const PLAN = ['arrow', 'cannon', 'arcane', 'frost', 'arrow', 'arcane', 'cannon', 'arrow', 'arcane', 'frost', 'cannon', 'arrow', 'arcane', 'arrow'];

export class Autopilot {
  constructor(g, { skill = 1, eager = false } = {}) {
    this.g = g;
    this.skill = skill;
    this.eager = eager;
    this.planIdx = 0;
    this.thinkT = 0;
    this.shrineBuilt = false;
    // 每个建塔位对各条路径的覆盖，交替照顾各条路径
    const covs = g.spots.map((s) => ({ s, per: g.map.paths.map((p) => p.coverage(s.x, s.y, 150)) }));
    this.spots = [];
    const pathCov = g.map.paths.map(() => 0);
    const used = new Set();
    while (this.spots.length < covs.length) {
      const weakest = pathCov.indexOf(Math.min(...pathCov));
      let best = null, bs = -1;
      for (const c of covs) {
        if (used.has(c)) continue;
        const score = c.per[weakest] * 2 + c.per.reduce((a, b) => a + b, 0);
        if (score > bs) { bs = score; best = c; }
      }
      used.add(best);
      this.spots.push(best.s);
      best.per.forEach((v, i) => (pathCov[i] += v));
    }
    const p0 = g.map.paths[0];
    const post = g.map.paths.length > 1 ? p0.at(p0.length - 200) : p0.at(p0.length * 0.55);
    g.hero.commandMove(g, post.x + 10, post.y);
  }

  update(dt) {
    const g = this.g;
    if (g.runeOffer) g.chooseRune(g.runeOffer[0]);
    this.thinkT -= dt;
    if (this.thinkT <= 0) {
      this.thinkT = 0.5 / this.skill;
      this.think();
    }
    if (this.eager && g.canCallWave && g.enemies.length < 6 && g.state === 'playing') g.callNextWave();
  }

  pickKind() {
    const g = this.g;
    let kind = PLAN[this.planIdx % PLAN.length];
    const next = g.peekWave(g.waveIdx + 1);
    const types = next ? next.types : [];
    const has = (f) => types.some((t) => f(ENEMIES[t]));
    const airCount = g.towers.filter((t) => t.canAir).length;
    if (has((e) => e.flying) && kind === 'cannon' && airCount < g.towers.length * 0.7) kind = 'arrow';
    if (has((e) => e.armor >= 8) && kind === 'arrow' && this.skill >= 1) kind = 'arcane';
    if (has((e) => e.mr >= 0.5) && kind === 'arcane' && this.skill >= 1) kind = 'arrow';
    return kind;
  }

  buildOne() {
    const g = this.g;
    const spot = this.spots.find((s) => !s.tower);
    const kind = this.pickKind();
    if (spot && g.gold >= g.cost(TOWERS[kind].levels[0].cost)) { g.build(spot, kind); this.planIdx++; return true; }
    return false;
  }

  think() {
    const g = this.g;
    const h = g.hero;
    for (const i of [3, 0, 1, 2]) while (h.canLearn(i)) h.learn(i);
    if (!h.dead) {
      h.def.skills.forEach((s, i) => {
        if (!h.canCast(i)) return;
        const tgt = g.findTargets(h.x, h.y, (s.range || s.radius || 120) * 0.95, true, 'strong', 1)[0];
        if (!tgt) return;
        if (s.target === 'self') {
          const n = g.enemiesInRadius(h.x, h.y, s.radius || 150, true).length;
          if (n >= 2 || tgt.boss || s.id === 'hawk') h.cast(g, i);
        } else h.cast(g, i, tgt.x, tgt.y);
      });
    }
    if (!this.shrineBuilt && g.waveIdx >= 1 && g.waveIdx <= 3 && this.skill >= 1) {
      const spot = this.spots.slice().reverse().find((s) => !s.tower);
      if (spot && g.gold >= g.cost(TOWERS.shrine.levels[0].cost)) { g.build(spot, 'shrine'); this.shrineBuilt = true; return; }
    }
    const built = g.towers.filter((t) => !t.def.support).length;
    const want = Math.min(this.spots.length - 1, 3 + Math.floor((g.waveIdx + 1) * 0.6));
    if (built < want) { this.buildOne(); return; }
    let best = null;
    for (const t of g.towers) {
      const opts = t.upgradeOptions();
      if (!opts.length) continue;
      const o = opts.length === 2 ? opts[(t.id + this.planIdx) % 2] : opts[0];
      const c = g.cost(o.cost);
      if (!best || c < best.c) best = { t, o, c };
    }
    if (best && g.gold >= best.c) { g.upgrade(best.t, best.o); return; }
    if (this.skill >= 1 && g.waveIdx >= 4 && h.items.length < 2 && g.gold > 500) g.buyItem(h.items.length === 0 ? 'blade' : 'plate');
    if (!best && built < this.spots.length) this.buildOne();
  }
}
