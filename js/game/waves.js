// 波次生成器：确定性随机（同一关卡每次波次相同，便于研究策略）
import { ENEMIES } from '../data/enemies.js';
import { mulberry32, weightedPick } from '../util.js';

const BOSS_CYCLE = ['chief', 'colossus', 'warlock', 'dragon'];

export function generateWave(mapDef, n, endless = false, lenFactor = 1) {
  const cfg = mapDef.waves;
  const rnd = mulberry32(mapDef.seed * 7919 + n * 104729);
  const nPaths = mapDef.paths.length;
  // 路径越短，敌人暴露在火力下的时间越短，相应降低波次强度
  let budget = cfg.b0 * (1 + cfg.lin * n + cfg.quad * n * n) * lenFactor;
  const groups = [];

  let boss = cfg.bosses[n];
  if (!boss && n >= cfg.count && (n - cfg.count) % 5 === 4) {
    boss = BOSS_CYCLE[Math.floor((n - cfg.count) / 5) % BOSS_CYCLE.length];
  }

  const avail = cfg.pool.filter((p) => p.from <= n);
  const newcomer = avail.find((p) => p.from === n && n > 0);

  let t = 0;
  if (boss) {
    budget *= 0.5;
  }

  const k = n < 2 ? 1 : rnd() < 0.45 ? 2 : 3;
  const types = [];
  if (newcomer) types.push(newcomer.type);
  let guard = 0;
  while (types.length < Math.min(k, avail.length) && guard++ < 50) {
    const p = weightedPick(avail, (it) => (types.includes(it.type) ? 0 : it.w), rnd);
    if (!types.includes(p.type)) types.push(p.type);
  }
  if (types.length === 0) types.push('imp');

  // 分配预算：新出现的敌人占较大比例，让玩家先认识它
  const shares = types.map((tp) => {
    let k = 1;
    if (tp === newcomer?.type) {
      const c = ENEMIES[tp].cost;
      k = c <= 2 ? 1.3 : c >= 5 ? 0.75 : 1;
      if (ENEMIES[tp].flying) k *= 0.8;
    }
    return k * (0.7 + rnd() * 0.6);
  });
  const sum = shares.reduce((a, b) => a + b, 0);

  types.forEach((tp, i) => {
    const def = ENEMIES[tp];
    const share = (budget * shares[i]) / sum;
    const count = Math.max(1, Math.round(share / def.cost));
    const gap = def.gap * (0.8 + rnd() * 0.35);
    const pathMode = nPaths > 1 ? (rnd() < 0.5 ? 'split' : i % nPaths) : 0;
    if (pathMode === 'split') {
      // 两路同时出怪
      for (let pi = 0; pi < nPaths; pi++) {
        const c = Math.max(1, Math.round(count / nPaths));
        groups.push({ type: tp, count: c, gap: gap * 1.2, delay: t, path: pi });
      }
      t += (count / nPaths) * gap * 1.2 * 0.55 + 1.5;
    } else {
      groups.push({ type: tp, count, gap, delay: t, path: pathMode });
      t += count * gap * 0.6 + 1.5;
    }
  });

  if (boss) {
    groups.push({ type: boss, count: 1, gap: 0, delay: Math.max(3, t * 0.5), path: nPaths > 1 ? Math.floor(rnd() * nPaths) : 0, boss: true });
  }

  const hpMul = cfg.hpMul * (1 + cfg.hpGrow * n) * (endless && n >= cfg.count ? 1 + 0.06 * (n - cfg.count) : 1);
  // 首领血量随波次增长得慢一些，避免后期首领过于夸张
  const bossHpMul = cfg.hpMul * (1 + cfg.hpGrow * n * 0.45) * (endless && n >= cfg.count ? 1 + 0.08 * (n - cfg.count) : 1);
  return { n, groups, hpMul, bossHpMul, boss: boss || null, types: [...new Set(groups.map((g) => g.type))] };
}

export function waveDuration(wave) {
  let end = 0;
  for (const g of wave.groups) end = Math.max(end, g.delay + g.count * g.gap);
  return end;
}
