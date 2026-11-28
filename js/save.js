// 本地存档（localStorage）
import { MAPS } from './data/maps.js';

const KEY = 'emberguard.save.v1';

function defaults() {
  const maps = {};
  for (const m of MAPS) maps[m.id] = { stars: 0, hardStars: 0, cleared: false, bestEndless: 0, plays: 0 };
  return {
    glory: 0,
    totalGlory: 0,
    maps,
    talents: {},
    settings: { sfx: true, music: true, vibrate: true, damageNumbers: true, shake: true, lowFx: false, speed: 1 },
    stats: { games: 0, wins: 0, kills: 0, bosses: 0 },
    tutorial: false,
    lastDifficulty: 'normal',
    lastHero: 'ember',
  };
}

export class Save {
  constructor() {
    this.data = defaults();
    this.load();
  }
  load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      const def = defaults();
      this.data = { ...def, ...d, settings: { ...def.settings, ...(d.settings || {}) }, stats: { ...def.stats, ...(d.stats || {}) } };
      for (const m of MAPS) this.data.maps[m.id] = { ...def.maps[m.id], ...((d.maps || {})[m.id] || {}) };
    } catch (e) { /* 存档损坏或不可用时使用默认值 */ }
  }
  save() {
    try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { /* 隐私模式等 */ }
  }
  reset() {
    const settings = this.data.settings;
    this.data = defaults();
    this.data.settings = settings;
    this.save();
  }
  mapUnlocked(i) { return i === 0 || this.data.maps[MAPS[i - 1].id].cleared; }
  heroUnlocked(hero) { return !hero.unlock || this.data.maps[MAPS[hero.unlock.map].id].cleared; }
  get totalStars() { return Object.values(this.data.maps).reduce((a, m) => a + m.stars, 0); }
}
