// 防御塔定义：3 个基础等级 + 2 个分支（每个分支 2 级：特化 / 精通）
// rate = 攻击间隔（秒）
export const TOWER_ORDER = ['arrow', 'cannon', 'arcane', 'frost', 'shrine'];

export const TOWERS = {
  arrow: {
    name: '箭塔', short: '箭', color: '#d9a35b', air: true, dmgType: 'phys',
    desc: '攻速快的物理射手，可以攻击空中单位。',
    levels: [
      { cost: 70, dmg: [8, 12], rate: 0.8, range: 150 },
      { cost: 90, dmg: [14, 19], rate: 0.7, range: 160 },
      { cost: 130, dmg: [22, 30], rate: 0.6, range: 170 },
    ],
    branches: {
      a: {
        name: '连珠弩', desc: '同时射击多个目标，精通后箭矢削减护甲。',
        levels: [
          { cost: 240, dmg: [24, 32], rate: 0.45, range: 175, multi: 3 },
          { cost: 300, dmg: [32, 42], rate: 0.4, range: 185, multi: 5, shred: 3 },
        ],
      },
      b: {
        name: '鹰眼哨塔', desc: '超远射程、高额暴击，精通后有几率爆头秒杀。',
        levels: [
          { cost: 260, dmg: [70, 100], rate: 1.3, range: 270, crit: 0.2, critMul: 2.5 },
          { cost: 320, dmg: [105, 145], rate: 1.2, range: 300, crit: 0.25, critMul: 3, headshot: 0.08 },
        ],
      },
    },
  },
  cannon: {
    name: '炮塔', short: '炮', color: '#8f8f9a', air: false, dmgType: 'phys',
    desc: '范围爆炸伤害，克制成群敌人，无法攻击空中。',
    levels: [
      { cost: 110, dmg: [18, 30], rate: 1.8, range: 140, splash: 60 },
      { cost: 140, dmg: [32, 48], rate: 1.7, range: 145, splash: 65 },
      { cost: 200, dmg: [50, 76], rate: 1.6, range: 150, splash: 72 },
    ],
    branches: {
      a: {
        name: '震地巨炮', desc: '爆炸有几率眩晕，精通后留下灼烧地面。',
        levels: [
          { cost: 270, dmg: [80, 120], rate: 1.8, range: 155, splash: 85, stunChance: 0.35, stun: 0.8 },
          { cost: 330, dmg: [110, 160], rate: 1.7, range: 165, splash: 95, stunChance: 0.45, stun: 1.0, burn: { dps: 30, dur: 3, radius: 70 } },
        ],
      },
      b: {
        name: '蜂巢火箭', desc: '齐射追踪导弹，可以攻击空中单位。', air: true,
        levels: [
          { cost: 280, dmg: [30, 40], rate: 2.0, range: 200, splash: 45, missiles: 4 },
          { cost: 340, dmg: [40, 54], rate: 1.8, range: 220, splash: 52, missiles: 6 },
        ],
      },
    },
  },
  arcane: {
    name: '奥术塔', short: '法', color: '#9d6bff', air: true, dmgType: 'magic',
    desc: '魔法伤害无视护甲，克制铁甲虫。',
    levels: [
      { cost: 100, dmg: [20, 30], rate: 1.5, range: 140 },
      { cost: 130, dmg: [34, 46], rate: 1.4, range: 150 },
      { cost: 190, dmg: [52, 70], rate: 1.3, range: 160 },
    ],
    branches: {
      a: {
        name: '雷霆尖塔', desc: '连锁闪电在敌人之间弹射，精通后附带短暂眩晕。',
        levels: [
          { cost: 260, dmg: [58, 78], rate: 1.4, range: 170, chain: 4, falloff: 0.85 },
          { cost: 320, dmg: [80, 105], rate: 1.3, range: 180, chain: 7, falloff: 0.88, stun: 0.3 },
        ],
      },
      b: {
        name: '虚空棱镜', desc: '持续光束，锁定同一目标时伤害不断递增。',
        levels: [
          { cost: 280, dps: 70, ramp: 3, rampTime: 3, range: 160 },
          { cost: 340, dps: 100, ramp: 4, rampTime: 2.5, range: 170 },
        ],
      },
    },
  },
  frost: {
    name: '霜塔', short: '冰', color: '#6fd3ff', air: true, dmgType: 'magic',
    desc: '冰霜弹片减速范围内敌人，是所有阵容的好帮手。',
    levels: [
      { cost: 90, dmg: [5, 8], rate: 1.0, range: 130, splash: 40, slow: 0.35, slowDur: 1.6 },
      { cost: 110, dmg: [9, 13], rate: 0.95, range: 140, splash: 45, slow: 0.42, slowDur: 1.8 },
      { cost: 160, dmg: [14, 19], rate: 0.9, range: 150, splash: 50, slow: 0.5, slowDur: 2.0 },
    ],
    branches: {
      a: {
        name: '极寒之心', desc: '范围冰霜脉冲，每隔数次脉冲冻结所有敌人。',
        levels: [
          { cost: 250, dmg: [24, 32], rate: 1.2, range: 150, pulse: true, slow: 0.55, slowDur: 2, freezeEvery: 4, freeze: 1.0 },
          { cost: 300, dmg: [34, 44], rate: 1.1, range: 165, pulse: true, slow: 0.6, slowDur: 2.2, freezeEvery: 3, freeze: 1.4, frozenAmp: 0.25 },
        ],
      },
      b: {
        name: '剧毒藤蔓', desc: '剧毒持续伤害并削减护甲，精通后毒素会在死亡时扩散。',
        levels: [
          { cost: 240, dmg: [10, 14], rate: 0.8, range: 150, splash: 55, slow: 0.25, slowDur: 1.5, poison: { dps: 28, dur: 4, armorRed: 4 } },
          { cost: 300, dmg: [14, 18], rate: 0.75, range: 160, splash: 60, slow: 0.3, slowDur: 1.5, poison: { dps: 45, dur: 4, armorRed: 7, spread: true } },
        ],
      },
    },
  },
  shrine: {
    name: '符文祭坛', short: '坛', color: '#ffcf4a', air: false, support: true,
    desc: '每波结束产出金币，并提升附近防御塔的伤害。',
    levels: [
      { cost: 120, gold: 15, aura: { dmg: 0.06 }, range: 150 },
      { cost: 120, gold: 25, aura: { dmg: 0.09 }, range: 160 },
      { cost: 160, gold: 35, aura: { dmg: 0.12 }, range: 170 },
    ],
    branches: {
      a: {
        name: '聚宝金蟾', desc: '每波产出大量金币，范围内击杀额外获得金币。',
        levels: [
          { cost: 250, gold: 70, killGold: 1, aura: { dmg: 0.12 }, range: 180 },
          { cost: 300, gold: 110, killGold: 2, aura: { dmg: 0.15 }, range: 190 },
        ],
      },
      b: {
        name: '战鼓图腾', desc: '战鼓激昂，大幅提升附近塔的攻速、射程与伤害。',
        levels: [
          { cost: 260, aura: { dmg: 0.15, rate: 0.25, range: 0.1 }, range: 190 },
          { cost: 320, aura: { dmg: 0.2, rate: 0.4, range: 0.15 }, range: 210 },
        ],
      },
    },
  },
};

export const TARGET_MODES = [
  { id: 'first', name: '先头' },
  { id: 'strong', name: '最强' },
  { id: 'close', name: '最近' },
];
