// 开发用：无界面自动对局，用于数值平衡测试（游戏本身不会加载此文件）
import { Game } from '../game/game.js';
import { Autopilot } from '../game/autopilot.js';

export function simulate({ mapIndex = 0, difficulty = 'normal', heroId = 'ember', skill = 1, endless = false, maxWaves = 60, talents = {} } = {}) {
  const g = new Game({ mapIndex, difficulty, heroId, endless, headless: true, talents, settings: { damageNumbers: false, vibrate: false } });
  const bot = new Autopilot(g, { skill });
  const dt = 1 / 30;
  const log = [];
  let lastWave = -1;
  g.callNextWave();
  let guard = 0;
  while (g.state === 'playing' && guard++ < 30 * 60 * 60) {
    bot.update(dt);
    g.update(dt);
    if (g.waveIdx !== lastWave) { lastWave = g.waveIdx; log.push(g.lives); }
    if (endless && g.waveIdx >= maxWaves) break;
  }
  return {
    win: g.state === 'won', lives: g.lives, wave: g.waveIdx + 1, total: g.totalWaves, gold: g.gold, kills: g.stats.kills,
    heroLv: g.hero.level, towers: g.towers.map((t) => t.tierName).join(','), runes: g.runesTaken.join(','),
    time: Math.round(g.time), log: log.join(','), leaks: JSON.stringify(g.stats.leakTypes),
  };
}

export function batch(runs = 3, opts = {}) {
  const out = [];
  for (let i = 0; i < runs; i++) out.push(simulate(opts));
  return out;
}
