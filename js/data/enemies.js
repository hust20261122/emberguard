// 敌人定义
// hp 生命, armor 护甲（减物理）, mr 魔抗（0~1 减魔法）, speed 像素/秒
// gold 击杀金币, xp 英雄经验, dmg 对英雄/友军伤害, lives 漏怪扣血
// cost: 生成波次时的「威胁值」，gap: 默认出怪间隔
export const ENEMIES = {
  imp: {
    tip: '数量多，炮塔的范围伤害很有效。',
    name: '小魔', hp: 62, armor: 0, mr: 0, speed: 52, gold: 5, xp: 8, dmg: 5, lives: 1, r: 13,
    gap: 0.85, cost: 1, color: '#d9485f', desc: '成群结队的低阶魔物。',
  },
  wolf: {
    tip: '速度极快，用霜塔减速，或让英雄拦住它们。',
    name: '影狼', hp: 52, armor: 0, mr: 0, speed: 98, gold: 5, xp: 8, dmg: 6, lives: 1, r: 14,
    gap: 0.5, cost: 1.1, color: '#4a5a8a', desc: '速度极快，容易漏过防线。',
  },
  brute: {
    tip: '血量很厚，集中火力；漏过会扣 2 点生命。',
    name: '蛮魔', hp: 320, armor: 4, mr: 0, speed: 36, gold: 15, xp: 26, dmg: 16, lives: 2, r: 21,
    gap: 1.8, cost: 5, color: '#6f8f4e', desc: '皮糙肉厚的重型步兵，漏过扣 2 点生命。',
  },
  shell: {
    tip: '护甲极高：用奥术塔、霜塔等魔法伤害。',
    name: '铁甲虫', hp: 210, armor: 15, mr: 0, speed: 40, gold: 11, xp: 18, dmg: 10, lives: 1, r: 17,
    gap: 1.2, cost: 3.5, color: '#3f7f86', desc: '极高护甲，物理伤害收效甚微——用魔法！',
  },
  wraith: {
    tip: '魔抗极高：用箭塔、炮塔等物理伤害。',
    name: '怨灵', hp: 160, armor: 0, mr: 0.65, speed: 58, gold: 9, xp: 15, dmg: 8, lives: 1, r: 15,
    gap: 1.0, cost: 2.6, color: '#9b7bd8', desc: '虚体，魔法抗性极高——用物理攻击！',
  },
  bat: {
    tip: '飞行单位：箭塔、奥术塔、霜塔能打到它，炮塔不行。',
    name: '蝠妖', hp: 74, armor: 0, mr: 0, speed: 80, flying: true, gold: 6, xp: 9, dmg: 0, lives: 1, r: 13,
    gap: 0.6, cost: 1.4, color: '#7c4dab', desc: '飞行单位，炮塔无法攻击，英雄无法拦截。',
  },
  shaman: {
    tip: '会治疗同伴：用射程远的塔或英雄技能优先击杀。',
    name: '邪巫', hp: 160, armor: 1, mr: 0.3, speed: 44, gold: 13, xp: 20, dmg: 6, lives: 1, r: 15,
    gap: 2.0, cost: 3.6, color: '#4fb06b', heal: { amount: 28, radius: 110, cd: 3 },
    desc: '周期性治疗附近的敌人，优先击杀！',
  },
  slime: {
    tip: '死后分裂：范围伤害能一并清理。',
    name: '裂变魔胶', hp: 200, armor: 0, mr: 0.15, speed: 44, gold: 7, xp: 12, dmg: 8, lives: 1, r: 18,
    gap: 1.4, cost: 3.2, color: '#67c94f', split: { type: 'slimelet', n: 2 },
    desc: '死亡时分裂成两只小魔胶。',
  },
  slimelet: {
    tip: '',
    name: '小魔胶', hp: 60, armor: 0, mr: 0.15, speed: 62, gold: 2, xp: 4, dmg: 4, lives: 1, r: 11,
    gap: 0.5, cost: 0.8, color: '#8fe06f', noSpawn: true, desc: '',
  },
  shield: {
    tip: '给周围敌人加护甲：魔法伤害或剧毒藤蔓能克制。',
    name: '盾卫', hp: 250, armor: 8, mr: 0.1, speed: 40, gold: 14, xp: 22, dmg: 12, lives: 1, r: 18,
    gap: 1.6, cost: 4.6, color: '#5d7ea8', aura: { armor: 6, radius: 100 },
    desc: '为附近敌人提供护甲光环。',
  },
  stalker: {
    tip: '会向前闪烁：在路线后段多布置一些火力。',
    name: '相位潜行者', hp: 140, armor: 2, mr: 0.3, speed: 56, gold: 10, xp: 16, dmg: 9, lives: 1, r: 14,
    gap: 1.1, cost: 3.2, color: '#b04fc9', blink: { dist: 95, cd: 4 },
    desc: '每隔几秒向前闪烁一段距离。',
  },
  wyvern: {
    tip: '强壮的飞行单位：需要足够的对空火力。',
    name: '飞龙', hp: 440, armor: 4, mr: 0.15, speed: 48, flying: true, gold: 19, xp: 30, dmg: 0, lives: 2, r: 22,
    gap: 2.2, cost: 7, color: '#e07b39', desc: '强壮的飞行单位，漏过扣 2 点生命。',
  },
  // ---------- 首领 ----------
  chief: {
    tip: '血量过半会狂暴加速：在路线后段留足火力。',
    name: '蛮魔酋长', boss: true, hp: 2300, armor: 6, mr: 0.1, speed: 30, gold: 150, xp: 300, dmg: 45, lives: 10, r: 30,
    cost: 30, color: '#8a6e3c', rage: { at: 0.5, speed: 1.7 },
    desc: '血量低于一半时陷入狂暴，移速大增。',
  },
  colossus: {
    tip: '会让附近的塔瘫痪：把防御塔分散布置。',
    name: '岩石巨像', boss: true, hp: 4400, armor: 12, mr: 0, speed: 23, gold: 260, xp: 500, dmg: 70, lives: 8, r: 36,
    cost: 50, color: '#8d8478', stomp: { cd: 10, radius: 170, dur: 2.0 },
    desc: '践踏大地，使附近的防御塔瘫痪。',
  },
  warlock: {
    tip: '召唤小魔并周期性护盾：物理伤害效果更好。',
    name: '暗影大祭司', boss: true, hp: 4000, armor: 3, mr: 0.35, speed: 27, gold: 260, xp: 500, dmg: 40, lives: 8, r: 30,
    cost: 50, color: '#6c3fb8', summon: { type: 'imp', n: 4, cd: 7 },
    desc: '不断召唤小魔，并在召唤时短暂护盾。',
  },
  dragon: {
    tip: '飞行首领，只有对空塔能打到它，提前准备！',
    name: '深渊魔龙', boss: true, flying: true, hp: 7200, armor: 6, mr: 0.2, speed: 26, gold: 400, xp: 800, dmg: 0, lives: 12, r: 42,
    cost: 80, color: '#5b2a86', spawnAtHalf: { type: 'bat', n: 8 }, breath: { cd: 11 },
    desc: '飞行首领，半血时召唤蝠群，吐息会灼伤英雄。',
  },
};

// 护甲减伤（Dota 公式）
export function armorReduction(armor) {
  if (armor >= 0) return (0.06 * armor) / (1 + 0.06 * armor);
  return -(1 - Math.pow(0.94, -armor)); // 负护甲增伤
}
