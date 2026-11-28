// 局内符文（肉鸽）、英雄装备、局外天赋

export const RARITY = {
  common: { name: '普通', color: '#9fb4c8', weight: 62 },
  rare: { name: '稀有', color: '#4aa8ff', weight: 30 },
  epic: { name: '史诗', color: '#c86bff', weight: 9 },
};

export const RUNES = [
  // ---------- 普通 ----------
  { id: 'arrowDmg', name: '精钢箭簇', icon: '🏹', rarity: 'common', desc: '箭塔伤害 +25%', apply: (g) => (g.mods.towerDmg.arrow += 0.25) },
  { id: 'cannonDmg', name: '烈性火药', icon: '💣', rarity: 'common', desc: '炮塔伤害 +20%，爆炸范围 +15%', apply: (g) => { g.mods.towerDmg.cannon += 0.2; g.mods.splash += 0.15; } },
  { id: 'arcaneDmg', name: '奥术涌动', icon: '🔮', rarity: 'common', desc: '奥术塔伤害 +25%', apply: (g) => (g.mods.towerDmg.arcane += 0.25) },
  { id: 'frostPow', name: '寒冰之触', icon: '❄️', rarity: 'common', desc: '所有减速效果 +8%，持续时间 +0.5 秒', apply: (g) => { g.mods.slowBonus += 0.08; g.mods.slowDur += 0.5; } },
  { id: 'warBond', name: '战争债券', icon: '💰', rarity: 'common', desc: '立即获得 160 金币', apply: (g) => g.addGold(160) },
  { id: 'walls', name: '坚固城墙', icon: '🧱', rarity: 'common', desc: '生命 +4', apply: (g) => g.addLives(4) },
  { id: 'eagle', name: '鹰眼', icon: '👁️', rarity: 'common', desc: '所有防御塔射程 +8%', apply: (g) => (g.mods.towerRange += 0.08) },
  { id: 'heroPow', name: '英雄之力', icon: '⚔️', rarity: 'common', desc: '英雄攻击力 +20%', apply: (g) => (g.mods.heroDmg += 0.2) },
  { id: 'meditate', name: '冥想', icon: '🧘', rarity: 'common', desc: '英雄技能冷却 -12%', apply: (g) => (g.mods.heroCdr += 0.12) },
  { id: 'bounty', name: '赏金猎人', icon: '🪙', rarity: 'common', desc: '击杀金币 +15%', apply: (g) => (g.mods.killGold += 0.15) },
  { id: 'architect', name: '建筑学', icon: '📐', rarity: 'common', desc: '建造与升级费用 -8%', apply: (g) => (g.mods.costMul *= 0.92) },
  { id: 'wisdom', name: '智慧之书', icon: '📘', rarity: 'common', desc: '英雄获得经验 +35%', apply: (g) => (g.mods.heroXp += 0.35) },
  { id: 'vigor', name: '活力', icon: '❤️', rarity: 'common', desc: '英雄最大生命 +25%，恢复 +3/秒', apply: (g) => { g.mods.heroHp += 0.25; g.mods.heroRegen += 3; } },
  { id: 'skyHunter', name: '猎空者', icon: '🪶', rarity: 'common', desc: '对飞行单位伤害 +30%', apply: (g) => (g.mods.airDmg += 0.3) },
  { id: 'frostDmg', name: '冰棱', icon: '🧊', rarity: 'common', desc: '霜塔伤害 +40%', apply: (g) => (g.mods.towerDmg.frost += 0.4) },
  // ---------- 稀有 ----------
  { id: 'crit', name: '暴击符文', icon: '💥', rarity: 'rare', desc: '所有防御塔 10% 几率造成双倍伤害', apply: (g) => (g.mods.critChance += 0.1) },
  { id: 'armorPen', name: '破甲', icon: '🗡️', rarity: 'rare', desc: '物理攻击无视 6 点护甲', apply: (g) => (g.mods.armorPen += 6) },
  { id: 'magicPen', name: '魔能穿透', icon: '✨', rarity: 'rare', desc: '魔法攻击无视 30% 魔抗', apply: (g) => (g.mods.magicPen += 0.3) },
  { id: 'explode', name: '连锁反应', icon: '🎇', rarity: 'rare', desc: '敌人死亡时 20% 几率爆炸，对周围造成 50 点伤害', apply: (g) => (g.mods.deathExplode += 0.2) },
  { id: 'interest', name: '利息', icon: '🏦', rarity: 'rare', desc: '每波开始时获得当前金币 8% 的利息（最多 80）', apply: (g) => { g.mods.interest += 0.08; g.mods.interestCap += 80; } },
  { id: 'reload', name: '快速装填', icon: '⚙️', rarity: 'rare', desc: '所有防御塔攻速 +12%', apply: (g) => (g.mods.towerRate += 0.12) },
  { id: 'undying', name: '不屈', icon: '🛡️', rarity: 'rare', desc: '英雄复活时间 -50%，护甲 +4', apply: (g) => { g.mods.heroRespawn *= 0.5; g.mods.heroArmor += 4; } },
  { id: 'shatter', name: '冰火两重天', icon: '☯️', rarity: 'rare', desc: '被减速的敌人受到的伤害 +18%', apply: (g) => (g.mods.slowedAmp += 0.18) },
  { id: 'bossSlayer', name: '屠龙者', icon: '🐲', rarity: 'rare', desc: '对首领伤害 +30%', apply: (g) => (g.mods.bossDmg += 0.3) },
  { id: 'salvage', name: '回收专家', icon: '♻️', rarity: 'rare', desc: '出售防御塔返还 90% 花费', apply: (g) => (g.mods.sellRefund = 0.9) },
  { id: 'warChest', name: '战利品', icon: '🎁', rarity: 'rare', desc: '每波开始时获得 30 金币', apply: (g) => (g.mods.waveGold += 30) },
  // ---------- 史诗 ----------
  { id: 'starBless', name: '群星庇佑', icon: '🌟', rarity: 'epic', desc: '所有防御塔伤害 +25%', apply: (g) => (g.mods.allDmg += 0.25) },
  { id: 'awaken', name: '英雄觉醒', icon: '👑', rarity: 'epic', desc: '英雄立即提升 2 级', apply: (g) => g.hero && g.hero.gainLevels(2) },
  { id: 'timeWarp', name: '时间缩减', icon: '⏳', rarity: 'epic', desc: '所有敌人移动速度 -10%', apply: (g) => (g.mods.enemySpeed *= 0.9) },
  { id: 'echo', name: '双重施法', icon: '🔁', rarity: 'epic', desc: '英雄技能 25% 几率立即刷新冷却', apply: (g) => (g.mods.doubleCast += 0.25) },
  { id: 'skyfire', name: '天火', icon: '☄️', rarity: 'epic', desc: '每 12 秒自动向最强的敌人降下陨石（240 伤害）', apply: (g) => (g.mods.skyfire += 1) },
  { id: 'midas', name: '点金手', icon: '🤌', rarity: 'epic', desc: '击杀金币 +30%，立即获得 120 金币', apply: (g) => { g.mods.killGold += 0.3; g.addGold(120); } },
];

export const ITEMS = [
  { id: 'blade', name: '锋利之刃', icon: '🗡️', cost: 150, desc: '攻击力 +10', stats: { dmg: 10 } },
  { id: 'gloves', name: '疾风手套', icon: '🧤', cost: 175, desc: '攻击速度 +30%', stats: { rate: 0.3 } },
  { id: 'plate', name: '守护者铠甲', icon: '🛡️', cost: 200, desc: '护甲 +7，生命 +150', stats: { armor: 7, hp: 150 } },
  { id: 'orb', name: '生命宝珠', icon: '💚', cost: 160, desc: '生命 +280，恢复 +5/秒', stats: { hp: 280, regen: 5 } },
  { id: 'crown', name: '贤者之冠', icon: '👑', cost: 260, desc: '技能冷却 -20%', stats: { cdr: 0.2 } },
  { id: 'boots', name: '迅捷之靴', icon: '👢', cost: 100, desc: '移动速度 +45，攻击力 +3', stats: { speed: 45, dmg: 3 } },
  { id: 'mask', name: '嗜血面具', icon: '🎭', cost: 225, desc: '攻击吸血 18%，攻击力 +6', stats: { lifesteal: 0.18, dmg: 6 } },
  { id: 'coin', name: '贪婪金币', icon: '🪙', cost: 240, desc: '英雄击杀 +3 金币，经验 +20%', stats: { goldPerKill: 3, xp: 0.2 } },
  { id: 'banner', name: '统御战旗', icon: '🚩', cost: 300, desc: '英雄 200 范围内防御塔攻速 +15%', stats: { towerRateAura: 0.15 } },
  { id: 'relic', name: '晨曦圣物', icon: '🌅', cost: 420, desc: '攻击力 +18，生命 +200，攻速 +15%', stats: { dmg: 18, hp: 200, rate: 0.15 } },
];
export const ITEM_SLOTS = 4;

export const TALENTS = [
  { id: 'lives', name: '坚固基石', icon: '🧱', desc: (r) => `初始生命 +${r * 2}`, ranks: 3, cost: [8, 16, 28], apply: (g, r) => (g.lives += r * 2) },
  { id: 'gold', name: '战争金库', icon: '💰', desc: (r) => `初始金币 +${r * 30}`, ranks: 3, cost: [8, 16, 28], apply: (g, r) => (g.gold += r * 30) },
  { id: 'craft', name: '精湛工艺', icon: '🔨', desc: (r) => `建造与升级费用 -${r * 4}%`, ranks: 3, cost: [12, 22, 36], apply: (g, r) => (g.mods.costMul *= 1 - r * 0.04) },
  { id: 'legacy', name: '英雄传承', icon: '⚔️', desc: (r) => `英雄攻击与生命 +${r * 8}%`, ranks: 3, cost: [10, 20, 32], apply: (g, r) => { g.mods.heroDmg += r * 0.08; g.mods.heroHp += r * 0.08; } },
  { id: 'reroll', name: '符文亲和', icon: '🎲', desc: (r) => `每局符文重抽次数 +${r}`, ranks: 2, cost: [15, 30], apply: (g, r) => (g.rerolls += r) },
  { id: 'march', name: '急行军', icon: '📯', desc: (r) => `提前召唤波次的奖励 +${r * 30}%`, ranks: 2, cost: [10, 20], apply: (g, r) => (g.mods.earlyBonus += r * 0.3) },
  { id: 'arsenal', name: '军械库', icon: '🏹', desc: (r) => `所有防御塔伤害 +${r * 4}%`, ranks: 3, cost: [14, 26, 40], apply: (g, r) => (g.mods.allDmg += r * 0.04) },
];

export const DIFFICULTIES = {
  easy: { id: 'easy', name: '休闲', hp: 0.72, speed: 0.95, lives: 25, gold: 1.15, glory: 0.6, desc: '轻松享受，适合摸鱼' },
  normal: { id: 'normal', name: '普通', hp: 1.0, speed: 1.0, lives: 20, gold: 1.0, glory: 1.0, desc: '标准挑战' },
  hard: { id: 'hard', name: '英雄', hp: 1.38, speed: 1.08, lives: 15, gold: 0.95, glory: 1.6, desc: '需要精打细算' },
};
