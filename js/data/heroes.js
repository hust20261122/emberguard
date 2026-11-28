// 英雄定义（Dota 式：Q/W/E 三个小技能 + R 大招）
import { dist, rand, TAU, pointSegDist2 } from '../util.js';

// 升到下一级所需的累计经验（索引 = 当前等级-1）
export const XP_TABLE = [0, 110, 280, 500, 780, 1120, 1530, 2020, 2600, 3280];
export const MAX_LEVEL = 10;

// 技能学习等级需求
export function skillReqLevel(skill, rank /* 要学的第几级，从1开始 */) {
  if (skill.ult) return rank === 1 ? 6 : rank === 2 ? 10 : 99;
  return rank * 2 - 1; // 1, 3, 5
}

const v = (arr, L) => arr[Math.min(L, arr.length - 1)];

export const HEROES = {
  ember: {
    id: 'ember', name: '烬', title: '焰刃剑客', role: '近战 · 爆发', color: '#ff7a3d', melee: true, block: 3,
    dmgType: 'phys', unlock: null,
    intro: '手持烈焰长剑的流浪剑客，冲锋陷阵、以一当十。',
    base: { hp: 430, armor: 4, dmg: [18, 24], rate: 0.85, range: 44, speed: 125, regen: 3 },
    grow: { hp: 46, armor: 0.5, dmg: 3.2, regen: 0.6 },
    skills: [
      {
        key: 'Q', id: 'whirl', name: '烈焰旋风', icon: '🌀', target: 'self', radius: 95, cd: [10, 9, 8], max: 3,
        desc: (L) => `化身火焰旋风 1.5 秒，持续对周围敌人造成共 ${v([84, 126, 180], L)} 点物理伤害。`,
        cast(g, h, L) {
          const tick = v([14, 21, 30], L);
          h.whirlT = 1.5;
          g.addZone({
            follow: h, r: 95, dur: 1.5, tick: 0.25, kind: 'whirl', color: '#ff8a3d',
            onTick: (z) => {
              for (const e of g.enemiesInRadius(h.x, h.y, 95, false)) g.damage(e, tick, 'phys', { hero: h, skill: true });
            },
          });
          g.sfx('whirl');
        },
      },
      {
        key: 'W', id: 'dash', name: '炎龙突袭', icon: '🐉', target: 'point', range: 290, radius: 50, cd: [14, 13, 12], max: 3,
        desc: (L) => `冲向目标位置，对路径上的敌人造成 ${v([60, 100, 150], L)} 点伤害并眩晕 ${v([0.8, 1.0, 1.2], L)} 秒。`,
        cast(g, h, L, x, y) {
          const sx = h.x, sy = h.y;
          const d = dist(sx, sy, x, y);
          const dmg = v([60, 100, 150], L), stun = v([0.8, 1.0, 1.2], L);
          for (const e of g.enemies) {
            if (e.dead || e.flying) continue;
            if (pointSegDist2(e.x, e.y, sx, sy, x, y) < (50 + e.r) ** 2) {
              g.damage(e, dmg, 'phys', { hero: h, skill: true });
              g.stun(e, stun);
            }
          }
          const n = Math.ceil(d / 10);
          for (let i = 0; i <= n; i++) {
            const t = i / n;
            g.particles.burst(sx + (x - sx) * t, sy + (y - sy) * t, 2, { color: ['#ffb347', '#ff5a1f', '#ffe08a'], speed: 60, life: 0.6, size: 5, additive: true });
          }
          h.teleport(x, y);
          g.fx.ring(x, y, 70, '#ff9a3d', 0.4, 6);
          g.shake(4);
          g.sfx('dash');
        },
      },
      {
        key: 'E', id: 'fury', name: '战意', icon: '🔥', passive: true, max: 3,
        desc: (L) => `被动：攻击有 ${Math.round(v([0.15, 0.22, 0.3], L) * 100)}% 几率暴击（2 倍），并吸取 ${Math.round(v([0.1, 0.15, 0.2], L) * 100)}% 伤害为生命。`,
        passiveMods: (L) => ({ crit: v([0.15, 0.22, 0.3], L), critMul: 2, lifesteal: v([0.1, 0.15, 0.2], L) }),
      },
      {
        key: 'R', id: 'inferno', name: '炼狱降临', icon: '☄️', ult: true, target: 'point', range: 330, radius: 130, cd: [45, 35], max: 2,
        desc: (L) => `召唤陨石砸向目标区域，造成 ${v([320, 540], L)} 点魔法伤害，并留下持续 4 秒、每秒 ${v([30, 50], L)} 伤害的炼狱火海。`,
        cast(g, h, L, x, y) {
          const dmg = v([320, 540], L), dps = v([30, 50], L);
          g.fx.meteor(x, y, 0.65, () => {
            for (const e of g.enemiesInRadius(x, y, 130, true)) g.damage(e, dmg, 'magic', { hero: h, skill: true });
            g.fx.explosion(x, y, 130, '#ff7a1f');
            g.shake(12);
            g.sfx('meteor');
            g.addZone({
              x, y, r: 115, dur: 4, tick: 0.5, kind: 'fire', color: '#ff5a1f',
              onTick: () => { for (const e of g.enemiesInRadius(x, y, 115, false)) g.damage(e, dps * 0.5, 'magic', { hero: h, skill: true, noText: true }); },
            });
          });
          g.sfx('whoosh');
        },
      },
    ],
  },

  azure: {
    id: 'azure', name: '青羽', title: '林间游侠', role: '远程 · 物理', color: '#4fd68a', melee: false, block: 1,
    dmgType: 'phys', unlock: null,
    intro: '来自翠语林地的神射手，箭无虚发，与灵鹰为伴。',
    base: { hp: 320, armor: 2, dmg: [16, 22], rate: 0.65, range: 195, speed: 132, regen: 2 },
    grow: { hp: 32, armor: 0.3, dmg: 2.6, regen: 0.4 },
    projectile: 'heroArrow',
    skills: [
      {
        key: 'Q', id: 'pierce', name: '穿云箭', icon: '🏹', target: 'dir', range: 600, radius: 36, cd: [9, 8, 7], max: 3,
        desc: (L) => `射出一支贯穿直线上所有敌人的巨箭，造成 ${v([90, 150, 220], L)} 点物理伤害。`,
        cast(g, h, L, x, y) {
          const a = Math.atan2(y - h.y, x - h.x);
          const ex = h.x + Math.cos(a) * 640, ey = h.y + Math.sin(a) * 640;
          const dmg = v([90, 150, 220], L);
          g.fx.pierce(h.x, h.y, ex, ey, '#b6ffcf');
          for (const e of g.enemies) {
            if (e.dead) continue;
            if (pointSegDist2(e.x, e.y, h.x, h.y, ex, ey) < (36 + e.r) ** 2) g.damage(e, dmg, 'phys', { hero: h, skill: true });
          }
          h.faceTo(x, y);
          g.sfx('pierce');
        },
      },
      {
        key: 'W', id: 'hawk', name: '召唤灵鹰', icon: '🦅', target: 'self', cd: [20, 18, 16], max: 3,
        desc: (L) => `召唤灵鹰协助作战 ${v([14, 17, 20], L)} 秒，每次攻击造成 ${v([14, 20, 28], L)} 点伤害，可攻击空中。`,
        cast(g, h, L) {
          g.spawnAlly('hawk', h.x, h.y - 30, { dur: v([14, 17, 20], L), dmg: v([14, 20, 28], L), owner: h });
          g.sfx('hawk');
        },
      },
      {
        key: 'E', id: 'multishot', name: '多重射击', icon: '🎯', passive: true, max: 3,
        desc: (L) => `被动：普通攻击额外射向 ${v([1, 2, 3], L)} 个敌人，造成 60% 伤害。`,
        passiveMods: (L) => ({ multishot: v([1, 2, 3], L) }),
      },
      {
        key: 'R', id: 'starfall', name: '星落箭雨', icon: '🌠', ult: true, target: 'point', range: 340, radius: 150, cd: [40, 32], max: 2,
        desc: (L) => `向目标区域降下 3 秒星光箭雨，共 36 支箭，每支造成 ${v([34, 56], L)} 点物理伤害。`,
        cast(g, h, L, x, y) {
          const dmg = v([34, 56], L);
          let count = 0;
          g.addZone({
            x, y, r: 150, dur: 3, tick: 1 / 12, kind: 'starfall', color: '#9fffd0',
            onTick: () => {
              if (count++ >= 36) return;
              const a = rand(0, TAU), r = Math.sqrt(Math.random()) * 140;
              const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
              g.fx.fallingArrow(px, py, () => {
                for (const e of g.enemiesInRadius(px, py, 32, true)) g.damage(e, dmg, 'phys', { hero: h, skill: true, noText: true });
                g.particles.burst(px, py, 4, { color: ['#c8ffe4', '#6fffb0'], speed: 80, life: 0.4, size: 3, additive: true });
              });
            },
          });
          g.sfx('starfall');
        },
      },
    ],
  },

  frost: {
    id: 'frost', name: '霜语', title: '冰晶法师', role: '远程 · 控制', color: '#6fd3ff', melee: false, block: 1,
    dmgType: 'magic', unlock: { map: 0 },
    intro: '冰原上的隐世法师，她的低语能冻结时间。站在防御塔旁时会强化它们。',
    base: { hp: 300, armor: 1, dmg: [22, 30], rate: 1.15, range: 170, speed: 112, regen: 2 },
    grow: { hp: 30, armor: 0.3, dmg: 3.6, regen: 0.4 },
    projectile: 'heroFrost',
    skills: [
      {
        key: 'Q', id: 'nova', name: '冰霜新星', icon: '❄️', target: 'point', range: 270, radius: 100, cd: [8, 7, 6], max: 3,
        desc: (L) => `在目标区域引爆冰霜，造成 ${v([70, 120, 180], L)} 点魔法伤害并减速 40%，持续 2.5 秒。`,
        cast(g, h, L, x, y) {
          const dmg = v([70, 120, 180], L);
          for (const e of g.enemiesInRadius(x, y, 100, true)) {
            g.damage(e, dmg, 'magic', { hero: h, skill: true });
            g.slow(e, 0.4, 2.5);
          }
          g.fx.nova(x, y, 100, '#9be8ff');
          g.fx.decal(x, y, 'frost', 95, 5);
          g.sfx('nova');
        },
      },
      {
        key: 'W', id: 'prison', name: '冰封牢笼', icon: '🧊', target: 'point', range: 270, radius: 75, cd: [16, 15, 14], max: 3,
        desc: (L) => `将目标区域的敌人冻结 ${v([1.5, 2.0, 2.5], L)} 秒，并造成 ${v([40, 60, 80], L)} 点魔法伤害。`,
        cast(g, h, L, x, y) {
          const dur = v([1.5, 2.0, 2.5], L), dmg = v([40, 60, 80], L);
          for (const e of g.enemiesInRadius(x, y, 75, true)) {
            g.damage(e, dmg, 'magic', { hero: h, skill: true });
            g.freeze(e, dur);
          }
          g.fx.ring(x, y, 75, '#d4f6ff', 0.5, 8);
          g.fx.decal(x, y, 'frost', 80, dur + 2);
          g.particles.burst(x, y, 24, { color: ['#ffffff', '#bdf1ff', '#7fd8ff'], speed: 140, life: 0.7, size: 4, additive: true });
          g.sfx('freeze');
        },
      },
      {
        key: 'E', id: 'chill', name: '寒意光环', icon: '💠', passive: true, max: 3,
        desc: (L) => `被动：英雄周围 180 范围内的防御塔伤害提高 ${Math.round(v([0.08, 0.14, 0.2], L) * 100)}%。普攻附带减速。`,
        passiveMods: (L) => ({ towerAura: v([0.08, 0.14, 0.2], L), towerAuraR: 180 }),
      },
      {
        key: 'R', id: 'blizzard', name: '永冬风暴', icon: '🌨️', ult: true, target: 'point', range: 320, radius: 160, cd: [50, 40], max: 2,
        desc: (L) => `召唤持续 5 秒的暴风雪，每 0.5 秒造成 ${v([40, 66], L)} 点魔法伤害，并减速 50%。`,
        cast(g, h, L, x, y) {
          const dmg = v([40, 66], L);
          g.addZone({
            x, y, r: 160, dur: 5, tick: 0.5, kind: 'blizzard', color: '#bfefff',
            onTick: () => {
              for (const e of g.enemiesInRadius(x, y, 160, true)) {
                g.damage(e, dmg, 'magic', { hero: h, skill: true, noText: true });
                g.slow(e, 0.5, 0.8);
              }
            },
          });
          g.sfx('blizzard');
        },
      },
    ],
  },

  earth: {
    id: 'earth', name: '磐岩', title: '大地守护', role: '近战 · 坦克', color: '#c9a26b', melee: true, block: 4,
    dmgType: 'phys', unlock: { map: 1 },
    intro: '沉睡千年的山岳之灵，能同时拦截大量敌人，并召唤石魔助战。',
    base: { hp: 640, armor: 8, dmg: [24, 32], rate: 1.25, range: 46, speed: 98, regen: 5 },
    grow: { hp: 62, armor: 0.6, dmg: 3, regen: 0.8 },
    skills: [
      {
        key: 'Q', id: 'quake', name: '撼地', icon: '💥', target: 'self', radius: 125, cd: [12, 11, 10], max: 3,
        desc: (L) => `重踏大地，对周围敌人造成 ${v([50, 80, 120], L)} 点伤害并眩晕 ${v([1.0, 1.3, 1.6], L)} 秒。`,
        cast(g, h, L) {
          const dmg = v([50, 80, 120], L), stun = v([1.0, 1.3, 1.6], L);
          for (const e of g.enemiesInRadius(h.x, h.y, 125, false)) {
            g.damage(e, dmg, 'phys', { hero: h, skill: true });
            g.stun(e, stun);
          }
          g.fx.quake(h.x, h.y, 125);
          g.shake(8);
          g.sfx('quake');
        },
      },
      {
        key: 'W', id: 'taunt', name: '嘲讽怒吼', icon: '📣', target: 'self', radius: 170, cd: [18, 16, 14], max: 3,
        desc: (L) => `怒吼嘲讽周围所有地面敌人 ${v([2, 3, 4], L)} 秒，迫使其停下攻击自己，期间护甲 +12。`,
        cast(g, h, L) {
          const dur = v([2, 3, 4], L);
          for (const e of g.enemiesInRadius(h.x, h.y, 170, false)) g.taunt(e, h, dur);
          h.addBuff('taunt', dur, { armor: 12 });
          g.fx.ring(h.x, h.y, 170, '#ffd27a', 0.6, 10);
          g.sfx('roar');
        },
      },
      {
        key: 'E', id: 'stoneskin', name: '坚岩之肤', icon: '🪨', passive: true, max: 3,
        desc: (L) => `被动：护甲 +${v([3, 6, 9], L)}，生命恢复 +${v([3, 6, 9], L)}/秒，反弹 ${v([15, 25, 35], L)}% 近战伤害。`,
        passiveMods: (L) => ({ armor: v([3, 6, 9], L), regen: v([3, 6, 9], L), thorns: v([0.15, 0.25, 0.35], L) }),
      },
      {
        key: 'R', id: 'golem', name: '召唤石魔', icon: '🗿', ult: true, target: 'point', range: 280, radius: 120, cd: [60, 50], max: 2,
        desc: (L) => `召唤石魔从天而降（眩晕 1.5 秒、造成 ${v([150, 250], L)} 伤害），石魔拥有 ${v([900, 1500], L)} 生命，持续 25 秒并拦截敌人。`,
        cast(g, h, L, x, y) {
          const dmg = v([150, 250], L);
          g.fx.meteor(x, y, 0.5, () => {
            for (const e of g.enemiesInRadius(x, y, 120, false)) {
              g.damage(e, dmg, 'phys', { hero: h, skill: true });
              g.stun(e, 1.5);
            }
            g.fx.quake(x, y, 120);
            g.shake(10);
            g.sfx('quake');
            g.spawnAlly('golem', x, y, { dur: 25, hp: v([900, 1500], L), dmg: v([36, 56], L), owner: h });
          }, '#a58a63');
          g.sfx('whoosh');
        },
      },
    ],
  },
};

export const HERO_ORDER = ['ember', 'azure', 'frost', 'earth'];
