// 游戏实体：敌人、防御塔、英雄、友军、投射物
import { ENEMIES, armorReduction } from '../data/enemies.js';
import { TOWERS } from '../data/towers.js';
import { XP_TABLE, MAX_LEVEL, skillReqLevel } from '../data/heroes.js';
import { ITEMS } from '../data/progression.js';
import { dist, dist2, rand, clamp, TAU, angleLerp, chance } from '../util.js';

const TMP = {};

// ======================= 敌人 =======================
export class Enemy {
  constructor(g, type, pathIdx, hpMul, opts = {}) {
    const def = ENEMIES[type];
    this.def = def;
    this.type = type;
    this.id = g.nextId++;
    this.pathIdx = pathIdx;
    this.path = g.map.paths[pathIdx];
    this.dist = opts.dist || 0;
    this.lateral = opts.lateral ?? (def.boss ? 0 : rand(-15, 15));
    this.maxHp = def.hp * hpMul;
    this.hp = this.maxHp;
    this.hpTrail = this.hp;
    this.age = 0;
    this.baseArmor = def.armor;
    this.mr = def.mr;
    this.speed = def.speed * g.diff.speed * rand(0.96, 1.04);
    this.flying = !!def.flying;
    this.boss = !!def.boss;
    this.r = def.r;
    this.slowMul = 0; this.slowT = 0;
    this.stunT = 0; this.freezeT = 0;
    this.poison = null;
    this.burnT = 0; this.burnDps = 0;
    this.shredAmt = 0; this.shredT = 0;
    this.ampT = 0; this.ampVal = 0;
    this.engaged = null; this.tauntT = 0;
    this.offX = 0; this.offY = 0;
    this.atkCd = rand(0.3, 0.9); this.atkAnim = 0;
    this.hitFlash = 0;
    this.anim = rand(0, 10);
    this.facing = 1;
    this.auraArmor = 0;
    this.shieldT = 0;
    this.speedMul = 1;
    this.dead = false;
    this.cd = {
      heal: def.heal ? rand(1, def.heal.cd) : 0,
      blink: def.blink ? rand(1.5, def.blink.cd) : 0,
      stomp: def.stomp ? def.stomp.cd * 0.6 : 0,
      summon: def.summon ? def.summon.cd * 0.5 : 0,
      breath: def.breath ? def.breath.cd * 0.6 : 0,
    };
    this.halfDone = false;
    this.raged = false;
    this.updatePos();
  }

  get armor() {
    return this.baseArmor + this.auraArmor - (this.poison ? this.poison.armorRed : 0) - this.shredAmt;
  }
  get remaining() { return this.path.length - this.dist; }
  isSlowed() { return this.slowT > 0 || this.freezeT > 0; }
  isDisabled() { return this.stunT > 0 || this.freezeT > 0; }

  updatePos() {
    const p = this.path.at(this.dist, TMP);
    const lat = this.flying ? this.lateral * 1.6 : this.lateral;
    this.px = p.x + p.nx * lat;
    this.py = p.y + p.ny * lat;
    this.x = this.px + this.offX;
    this.y = this.py + this.offY;
    this.dirX = p.dx;
    this.dirY = p.dy;
  }

  update(g, dt) {
    this.anim += dt;
    this.age += dt;
    if (this.hpTrail > this.hp) this.hpTrail = Math.max(this.hp, this.hpTrail - (this.hpTrail - this.hp) * Math.min(1, dt * 5) - this.maxHp * dt * 0.05);
    else this.hpTrail = this.hp;
    if (this.hitFlash > 0) this.hitFlash -= dt;
    if (this.atkAnim > 0) this.atkAnim -= dt;
    if (this.stunT > 0) this.stunT -= dt;
    if (this.freezeT > 0) this.freezeT -= dt;
    if (this.slowT > 0) { this.slowT -= dt; if (this.slowT <= 0) this.slowMul = 0; }
    if (this.ampT > 0) this.ampT -= dt;
    if (this.shieldT > 0) this.shieldT -= dt;
    if (this.shredT > 0) { this.shredT -= dt; if (this.shredT <= 0) this.shredAmt = 0; }

    // 持续伤害
    if (this.poison) {
      this.poison.t -= dt;
      g.damage(this, this.poison.dps * dt, 'magic', this.poison.src, { dot: true });
      if (this.poison && this.poison.t <= 0) this.poison = null;
      if (this.dead) return;
    }
    if (this.burnT > 0) {
      this.burnT -= dt;
      g.damage(this, this.burnDps * dt, 'magic', { burn: true }, { dot: true });
      if (this.dead) return;
    }

    this.abilities(g, dt);
    if (this.dead) return;

    const disabled = this.isDisabled();
    if (this.tauntT > 0) {
      this.tauntT -= dt;
      if (this.tauntT <= 0 && this.engaged && this.engaged.engaged.length > this.engaged.block) g.release(this);
    }

    if (this.engaged) {
      const b = this.engaged;
      // 向阻挡者靠拢
      const dx = b.x - this.px, dy = b.y - this.py;
      const d = Math.hypot(dx, dy) || 1;
      const contact = b.r + this.r + 2;
      let tx = dx - (dx / d) * contact, ty = dy - (dy / d) * contact;
      const m = Math.hypot(tx, ty);
      if (m > 70) { tx *= 70 / m; ty *= 70 / m; }
      const k = Math.min(1, dt * 6);
      this.offX += (tx - this.offX) * k;
      this.offY += (ty - this.offY) * k;
      this.facing = dx >= 0 ? 1 : -1;
      if (!disabled) {
        this.atkCd -= dt;
        if (this.atkCd <= 0) {
          this.atkCd = this.boss ? 1.4 : 1.0;
          this.atkAnim = 0.25;
          b.takeDamage(g, this.def.dmg * g.diff.hp ** 0.5, this);
        }
      }
    } else {
      const k = Math.min(1, dt * 3);
      this.offX -= this.offX * k;
      this.offY -= this.offY * k;
      if (!disabled) {
        const sp = this.speed * (1 - this.slowMul) * g.mods.enemySpeed * this.speedMul;
        this.dist += sp * dt;
      }
      if (this.dirX > 0.15) this.facing = 1;
      else if (this.dirX < -0.15) this.facing = -1;
    }
    this.updatePos();
    if (this.dist >= this.path.length - 4) g.leak(this);
  }

  abilities(g, dt) {
    const def = this.def;
    const busy = this.isDisabled();
    if (def.heal) {
      this.cd.heal -= dt;
      if (this.cd.heal <= 0 && !busy) {
        this.cd.heal = def.heal.cd;
        let any = false;
        const amt = def.heal.amount * (this.maxHp / def.hp);
        for (const e of g.enemiesInRadius(this.x, this.y, def.heal.radius, true)) {
          if (e.hp < e.maxHp) { e.hp = Math.min(e.maxHp, e.hp + amt); any = true; }
        }
        if (any) {
          g.fx.ring(this.x, this.y, def.heal.radius, '#5dff8a', 0.6, 4);
          g.particles.burst(this.x, this.y - 10, 8, { color: ['#7dff9a', '#c8ffd4'], speed: 50, life: 0.8, size: 4, gravity: -60, additive: true });
          g.sfx('heal');
        }
      }
    }
    if (def.blink) {
      this.cd.blink -= dt;
      if (this.cd.blink <= 0 && !busy && !this.engaged) {
        this.cd.blink = def.blink.cd;
        g.particles.burst(this.x, this.y, 10, { color: ['#d88cff', '#7a3cff'], speed: 90, life: 0.5, size: 4, additive: true });
        this.dist = Math.min(this.path.length - 10, this.dist + def.blink.dist);
        this.updatePos();
        g.particles.burst(this.x, this.y, 10, { color: ['#d88cff', '#7a3cff'], speed: 90, life: 0.5, size: 4, additive: true });
        g.sfx('blink');
      }
    }
    if (def.rage && !this.raged && this.hp < this.maxHp * def.rage.at) {
      this.raged = true;
      this.speedMul = def.rage.speed;
      g.fx.ring(this.x, this.y, 80, '#ff3b3b', 0.7, 8);
      g.floatText(this.x, this.y - 50, '狂暴！', '#ff5050', 26);
      g.sfx('roar');
      g.shake(6);
    }
    if (def.stomp) {
      this.cd.stomp -= dt;
      if (this.cd.stomp <= 0 && !busy) {
        const near = g.towers.filter((t) => dist2(t.x, t.y, this.x, this.y) < def.stomp.radius ** 2);
        if (near.length) {
          this.cd.stomp = def.stomp.cd;
          for (const t of near) t.stunT = Math.max(t.stunT, def.stomp.dur);
          for (const b of g.blockers()) if (dist2(b.x, b.y, this.x, this.y) < def.stomp.radius ** 2) b.takeDamage(g, 60, this);
          g.fx.quake(this.x, this.y, def.stomp.radius);
          g.shake(10);
          g.sfx('quake');
        } else this.cd.stomp = 1;
      }
    }
    if (def.summon) {
      this.cd.summon -= dt;
      if (this.cd.summon <= 0 && !busy) {
        this.cd.summon = def.summon.cd;
        this.shieldT = 1.8;
        for (let i = 0; i < def.summon.n; i++) {
          const e = g.spawnEnemy(def.summon.type, this.pathIdx, g.currentHpMul * 0.8, { dist: Math.max(0, this.dist - 30 + i * 18) });
          g.particles.burst(e.x, e.y, 8, { color: ['#a970ff', '#4b1f8a'], speed: 70, life: 0.6, size: 5, additive: true });
        }
        g.fx.ring(this.x, this.y, 90, '#a970ff', 0.6, 6);
        g.sfx('summon');
      }
    }
    if (def.breath) {
      this.cd.breath -= dt;
      if (this.cd.breath <= 0) {
        this.cd.breath = def.breath.cd;
        const h = g.hero;
        if (h && !h.dead && dist(h.x, h.y, this.x, this.y) < 260) {
          g.fx.breath(this.x, this.y, h.x, h.y);
          h.takeDamage(g, 140, this, true);
        } else {
          const t = g.towers.find((t) => dist(t.x, t.y, this.x, this.y) < 240);
          if (t) {
            g.fx.breath(this.x, this.y, t.x, t.y);
            t.stunT = Math.max(t.stunT, 2.5);
          }
        }
        g.sfx('breath');
      }
    }
    if (def.spawnAtHalf && !this.halfDone && this.hp < this.maxHp * 0.5) {
      this.halfDone = true;
      for (let i = 0; i < def.spawnAtHalf.n; i++) {
        g.spawnEnemy(def.spawnAtHalf.type, this.pathIdx, g.currentHpMul, { dist: Math.max(0, this.dist - 40 + i * 12), lateral: rand(-30, 30) });
      }
      g.floatText(this.x, this.y - 60, '蝠群来袭！', '#d88cff', 24);
      g.sfx('summon');
    }
  }
}

// ======================= 防御塔 =======================
export class Tower {
  constructor(g, spot, kind, cost) {
    this.id = g.nextId++;
    this.spot = spot;
    this.x = spot.x;
    this.y = spot.y;
    this.kind = kind;
    this.def = TOWERS[kind];
    this.level = 1;
    this.branch = null;
    this.blevel = 0;
    this.cd = 0.4;
    this.angle = -Math.PI / 2;
    this.recoil = 0;
    this.stunT = 0;
    this.invested = cost;
    this.targetMode = 'first';
    this.pulseCount = 0;
    this.beamTarget = null;
    this.beamT = 0;
    this.buildT = 0;
    this.kills = 0;
    this.dmgDone = 0;
    this.anim = rand(0, 10);
    this.aura = { dmg: 0, rate: 0, range: 0 };
    this.flash = 0;
  }

  get tierData() {
    return this.branch ? this.def.branches[this.branch].levels[this.blevel - 1] : this.def.levels[this.level - 1];
  }
  get tierName() {
    return this.branch ? this.def.branches[this.branch].name + (this.blevel === 2 ? '·精通' : '') : `${this.def.name} ${['I', 'II', 'III'][this.level - 1]}`;
  }
  get canAir() {
    if (this.branch && this.def.branches[this.branch].air !== undefined) return this.def.branches[this.branch].air;
    return this.def.air;
  }
  // 下一次升级的选项
  upgradeOptions() {
    if (!this.branch) {
      if (this.level < 3) return [{ type: 'level', cost: this.def.levels[this.level].cost, data: this.def.levels[this.level], name: `${this.def.name} ${['I', 'II', 'III'][this.level]}` }];
      return ['a', 'b'].map((b) => ({ type: 'branch', branch: b, cost: this.def.branches[b].levels[0].cost, data: this.def.branches[b].levels[0], name: this.def.branches[b].name, desc: this.def.branches[b].desc }));
    }
    if (this.blevel < 2) {
      const br = this.def.branches[this.branch];
      return [{ type: 'master', cost: br.levels[1].cost, data: br.levels[1], name: br.name + '·精通', desc: br.desc }];
    }
    return [];
  }

  stats(g) {
    const d = this.tierData;
    const m = g.mods;
    const dmgMul = 1 + m.allDmg + (m.towerDmg[this.kind] || 0) + this.aura.dmg;
    const rateMul = 1 + m.towerRate + this.aura.rate;
    const rangeMul = 1 + m.towerRange + this.aura.range;
    return {
      d,
      dmgMul,
      rate: d.rate ? d.rate / rateMul : 0,
      range: d.range * rangeMul,
      splash: d.splash ? d.splash * (1 + m.splash) : 0,
      slow: d.slow ? Math.min(0.8, d.slow + m.slowBonus) : 0,
      slowDur: d.slowDur ? d.slowDur + m.slowDur : 0,
    };
  }

  update(g, dt) {
    this.anim += dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.buildT < 1) { this.buildT = Math.min(1, this.buildT + dt * 2.2); return; }
    if (this.recoil > 0) this.recoil = Math.max(0, this.recoil - dt * 4);
    if (this.stunT > 0) { this.stunT -= dt; this.beamTarget = null; return; }
    if (this.def.support) return;
    const s = this.stats(g);
    const d = s.d;

    // 虚空棱镜：持续光束
    if (d.dps) {
      let t = this.beamTarget;
      if (!t || t.dead || dist2(t.x, t.y, this.x, this.y) > (s.range + t.r) ** 2) {
        const nt = g.findTargets(this.x, this.y - 30, s.range, this.canAir, this.targetMode, 1)[0];
        if (nt !== t) this.beamT = 0;
        this.beamTarget = t = nt || null;
      }
      if (t) {
        this.beamT += dt;
        const ramp = 1 + (d.ramp - 1) * Math.min(1, this.beamT / d.rampTime);
        g.damage(t, d.dps * ramp * s.dmgMul * dt, 'magic', { tower: this }, { dot: true });
        this.angle = angleLerp(this.angle, Math.atan2(t.y - this.y, t.x - this.x), Math.min(1, dt * 12));
        if (Math.random() < dt * 20) g.particles.burst(t.x, t.y, 1, { color: ['#ff6bf0', '#8a3bff'], speed: 60, life: 0.4, size: 3 + ramp, additive: true });
        g.sfxLoop('beam');
      }
      return;
    }

    this.cd -= dt;
    if (this.cd > 0) return;

    // 极寒之心：范围脉冲
    if (d.pulse) {
      const targets = g.enemiesInRadius(this.x, this.y, s.range, true);
      if (!targets.length) { this.cd = 0.1; return; }
      this.cd = s.rate;
      this.pulseCount++;
      const freeze = this.pulseCount % d.freezeEvery === 0;
      for (const e of targets) {
        g.damage(e, rand(d.dmg[0], d.dmg[1]) * s.dmgMul, 'magic', { tower: this });
        g.slow(e, s.slow, s.slowDur);
        if (freeze) {
          g.freeze(e, d.freeze);
          if (d.frozenAmp) { e.ampT = d.freeze + 1; e.ampVal = d.frozenAmp; }
        }
      }
      g.fx.nova(this.x, this.y, s.range, freeze ? '#ffffff' : '#8fe3ff', freeze ? 0.7 : 0.45);
      g.sfx(freeze ? 'freeze' : 'frost');
      this.flash = 0.2;
      this.recoil = 1;
      return;
    }

    const count = d.multi || 1;
    const targets = g.findTargets(this.x, this.y - 20, s.range, this.canAir, this.targetMode, d.missiles ? 6 : count);
    if (!targets.length) { this.cd = 0.1; return; }
    this.cd = s.rate;
    const main = targets[0];
    this.angle = Math.atan2(main.y - this.y, main.x - this.x);
    this.recoil = 1;
    this.fire(g, s, targets);
  }

  fire(g, s, targets) {
    const d = s.d;
    const dmg = () => rand(d.dmg[0], d.dmg[1]) * s.dmgMul;
    const k = this.kind;
    const muzzle = { x: this.x + Math.cos(this.angle) * 14, y: this.y - 34 + Math.sin(this.angle) * 8 };
    if (k === 'arrow') {
      const isSniper = this.branch === 'b';
      for (const t of targets) {
        g.addProjectile({
          kind: isSniper ? 'bolt' : 'arrow', x: muzzle.x, y: muzzle.y - 6, target: t, speed: isSniper ? 1100 : 720,
          onHit: (g2, tgt) => {
            if (!tgt || tgt.dead) return;
            let a = dmg(), crit = false;
            if (d.crit && Math.random() < d.crit) { a *= d.critMul; crit = true; }
            if (d.headshot && !tgt.boss && Math.random() < d.headshot) {
              g2.floatText(tgt.x, tgt.y - 30, '爆头！', '#ff4040', 22);
              g2.damage(tgt, tgt.hp + 1, 'true', { tower: this });
              return;
            }
            if (d.shred) { tgt.shredAmt = Math.min(12, tgt.shredAmt + d.shred); tgt.shredT = 4; }
            g2.damage(tgt, a, 'phys', { tower: this }, { crit });
          },
        });
      }
      g.sfx(isSniper ? 'snipe' : 'arrow');
    } else if (k === 'cannon') {
      if (d.missiles) {
        for (let i = 0; i < d.missiles; i++) {
          const t = targets[i % targets.length];
          g.addProjectile({
            kind: 'missile', x: this.x, y: this.y - 36, target: t, speed: 380, delay: i * 0.08,
            vx: rand(-160, 160), vy: rand(-260, -160),
            onHit: (g2, tgt, x, y) => {
              g2.splash(x, y, s.splash, dmg(), 'phys', { tower: this }, true);
              g2.fx.explosion(x, y, s.splash * 0.8, '#ffb347', true);
            },
          });
        }
        g.sfx('rocket');
      } else {
        const t = targets[0];
        const T = 0.75;
        const pr = g.predict(t, T);
        g.addProjectile({
          kind: 'shell', x: this.x, y: this.y - 36, tx: pr.x, ty: pr.y, T, arcH: 120,
          onHit: (g2, _t, x, y) => {
            const hits = g2.splash(x, y, s.splash, dmg(), 'phys', { tower: this }, false);
            if (d.stunChance) for (const e of hits) if (Math.random() < d.stunChance) g2.stun(e, d.stun);
            if (d.burn) {
              g2.addZone({
                x, y, r: d.burn.radius, dur: d.burn.dur, tick: 0.5, kind: 'fire', color: '#ff7a1f',
                onTick: () => { for (const e of g2.enemiesInRadius(x, y, d.burn.radius, false)) g2.damage(e, d.burn.dps * 0.5, 'magic', { tower: this }, { dot: true }); },
              });
            }
            g2.fx.explosion(x, y, s.splash, this.branch === 'a' ? '#ffcf6a' : '#ff9a3d');
            g2.shake(this.branch === 'a' ? 3 : 1.5);
            g2.sfx('boom');
          },
        });
        g.sfx('cannon');
      }
    } else if (k === 'arcane') {
      const t = targets[0];
      if (d.chain) {
        g.chainLightning(this, { x: this.x, y: this.y - 52 }, t, dmg(), d.chain, d.falloff, d.stun || 0);
        g.sfx('zap');
      } else {
        g.addProjectile({
          kind: 'orb', x: this.x, y: this.y - 54, target: t, speed: 460,
          onHit: (g2, tgt) => { if (tgt && !tgt.dead) g2.damage(tgt, dmg(), 'magic', { tower: this }); },
        });
        g.sfx('magic');
      }
    } else if (k === 'frost') {
      const t = targets[0];
      const venom = this.branch === 'b';
      g.addProjectile({
        kind: venom ? 'venom' : 'shard', x: this.x, y: this.y - 44, target: t, speed: 520,
        onHit: (g2, tgt, x, y) => {
          const hits = g2.splash(x, y, s.splash, dmg(), 'magic', { tower: this }, true);
          for (const e of hits) {
            g2.slow(e, s.slow, s.slowDur);
            if (d.poison) g2.poison(e, d.poison, { tower: this });
          }
          g2.particles.burst(x, y, 6, { color: venom ? ['#9dff5a', '#3f9f2a'] : ['#e6fbff', '#8fe3ff'], speed: 90, life: 0.45, size: 3, additive: true });
        },
      });
      g.sfx(venom ? 'venom' : 'frost');
    }
  }
}

// ======================= 英雄 =======================
export class Hero {
  constructor(g, def) {
    this.def = def;
    this.id = 'hero';
    this.isHero = true;
    this.level = 1;
    this.xp = 0;
    this.skillPoints = 1;
    this.skillLevels = [0, 0, 0, 0];
    this.skillCd = [0, 0, 0, 0];
    this.items = [];
    this.spawnX = g.map.core.x;
    this.spawnY = g.map.core.y - 110;
    this.x = this.spawnX;
    this.y = this.spawnY;
    this.postX = this.x;
    this.postY = this.y;
    this.moveTarget = null;
    this.r = def.melee ? 17 : 15;
    this.engaged = [];
    this.atkCd = 0;
    this.atkAnim = 0;
    this.hitFlash = 0;
    this.dead = false;
    this.respawnT = 0;
    this.facing = 1;
    this.anim = 0;
    this.whirlT = 0;
    this.buffs = [];
    this.kills = 0;
    this.target = null;
    this.g = g;
    this.refresh();
    this.hp = this.st.maxHp;
  }

  get block() { return this.def.block; }
  get alive() { return !this.dead; }

  refresh() {
    const g = this.g, d = this.def, L = this.level - 1, m = g.mods;
    const it = { dmg: 0, rate: 0, armor: 0, hp: 0, regen: 0, cdr: 0, speed: 0, lifesteal: 0, goldPerKill: 0, xp: 0, towerRateAura: 0 };
    for (const id of this.items) {
      const item = ITEMS.find((x) => x.id === id);
      for (const k in item.stats) it[k] += item.stats[k];
    }
    const pas = { crit: 0, critMul: 2, lifesteal: 0, multishot: 0, armor: 0, regen: 0, thorns: 0, towerAura: 0, towerAuraR: 0 };
    d.skills.forEach((s, i) => {
      if (s.passive && this.skillLevels[i] > 0) Object.assign(pas, s.passiveMods(this.skillLevels[i] - 1));
    });
    const prevMax = this.st ? this.st.maxHp : 0;
    const dmgBase = d.grow.dmg * L + it.dmg;
    this.st = {
      maxHp: (d.base.hp + d.grow.hp * L + it.hp) * (1 + m.heroHp),
      armor: d.base.armor + d.grow.armor * L + it.armor + pas.armor + m.heroArmor,
      dmg: [(d.base.dmg[0] + dmgBase) * (1 + m.heroDmg), (d.base.dmg[1] + dmgBase) * (1 + m.heroDmg)],
      rate: d.base.rate / (1 + it.rate),
      range: d.base.range,
      speed: d.base.speed + it.speed,
      regen: d.base.regen + d.grow.regen * L + it.regen + pas.regen + m.heroRegen,
      cdr: Math.min(0.5, m.heroCdr + it.cdr),
      crit: pas.crit, critMul: pas.critMul,
      lifesteal: pas.lifesteal + it.lifesteal,
      multishot: pas.multishot,
      thorns: pas.thorns,
      towerAura: pas.towerAura, towerAuraR: pas.towerAuraR,
      towerRateAura: it.towerRateAura,
      goldPerKill: it.goldPerKill,
      xpMul: 1 + m.heroXp + it.xp,
    };
    if (prevMax && this.hp !== undefined) this.hp = Math.min(this.st.maxHp, this.hp + Math.max(0, this.st.maxHp - prevMax));
  }

  armorNow() {
    let a = this.st.armor;
    for (const b of this.buffs) if (b.armor) a += b.armor;
    return a;
  }

  addBuff(id, dur, data) {
    this.buffs = this.buffs.filter((b) => b.id !== id);
    this.buffs.push({ id, t: dur, ...data });
  }

  heal(n) {
    if (this.dead) return;
    this.hp = Math.min(this.st.maxHp, this.hp + n);
  }

  takeDamage(g, amount, src, isMagic) {
    if (this.dead) return;
    const a = isMagic ? amount : amount * (1 - armorReduction(this.armorNow()));
    this.hp -= a;
    this.hitFlash = 0.1;
    if (src && src.isEnemy !== false && this.st.thorns && !isMagic && src.def && !src.dead) {
      g.damage(src, amount * this.st.thorns, 'phys', { hero: this, thorns: true }, { noText: true });
    }
    if (this.hp <= 0) this.die(g);
  }

  die(g) {
    this.dead = true;
    this.hp = 0;
    this.respawnT = (8 + this.level * 1.2) * g.mods.heroRespawn;
    g.releaseAll(this);
    this.moveTarget = null;
    g.particles.burst(this.x, this.y, 30, { color: [this.def.color, '#ffffff', '#555'], speed: 160, life: 0.9, size: 5 });
    g.floatText(this.x, this.y - 40, '英雄阵亡', '#ff6060', 22);
    g.sfx('herodie');
  }

  respawn(g) {
    this.dead = false;
    this.hp = this.st.maxHp;
    this.x = this.spawnX; this.y = this.spawnY;
    this.postX = this.x; this.postY = this.y;
    g.fx.ring(this.x, this.y, 60, this.def.color, 0.6, 6);
    g.particles.burst(this.x, this.y, 20, { color: [this.def.color, '#ffffff'], speed: 120, life: 0.7, size: 4, additive: true });
    g.sfx('respawn');
  }

  commandMove(g, x, y) {
    if (this.dead) return;
    this.moveTarget = { x, y };
    this.postX = x; this.postY = y;
    g.releaseAll(this);
  }

  teleport(x, y) {
    this.g.releaseAll(this);
    this.x = x; this.y = y;
    this.postX = x; this.postY = y;
    this.moveTarget = null;
  }

  faceTo(x) { this.facing = x >= this.x ? 1 : -1; }

  gainXp(g, x) {
    if (this.level >= MAX_LEVEL) return;
    this.xp += x * this.st.xpMul;
    while (this.level < MAX_LEVEL && this.xp >= XP_TABLE[this.level]) this.levelUp(g);
  }

  gainLevels(n) {
    for (let i = 0; i < n && this.level < MAX_LEVEL; i++) {
      this.xp = Math.max(this.xp, XP_TABLE[this.level]);
      this.levelUp(this.g);
    }
  }

  levelUp(g) {
    this.level++;
    this.skillPoints++;
    this.refresh();
    this.heal(this.st.maxHp * 0.35);
    g.fx.levelUp(this);
    g.floatText(this.x, this.y - 46, `升级！Lv.${this.level}`, '#ffe37a', 22);
    g.sfx('levelup');
    g.onHeroLevel && g.onHeroLevel(this);
  }

  canLearn(i) {
    const s = this.def.skills[i];
    const next = this.skillLevels[i] + 1;
    return this.skillPoints > 0 && next <= s.max && this.level >= skillReqLevel(s, next);
  }

  learn(i) {
    if (!this.canLearn(i)) return false;
    this.skillLevels[i]++;
    this.skillPoints--;
    this.refresh();
    return true;
  }

  canCast(i) {
    const s = this.def.skills[i];
    return !this.dead && !s.passive && this.skillLevels[i] > 0 && this.skillCd[i] <= 0;
  }

  cast(g, i, x, y) {
    if (!this.canCast(i)) return false;
    const s = this.def.skills[i];
    const L = this.skillLevels[i] - 1;
    if (s.target === 'point' && s.range) {
      const d = dist(this.x, this.y, x, y);
      if (d > s.range) { x = this.x + ((x - this.x) / d) * s.range; y = this.y + ((y - this.y) / d) * s.range; }
    }
    if (s.target !== 'self') this.faceTo(x);
    s.cast(g, this, L, x, y);
    this.skillCd[i] = s.cd[Math.min(L, s.cd.length - 1)] * (1 - this.st.cdr);
    this.castAnim = 0.35;
    if (g.mods.doubleCast && Math.random() < g.mods.doubleCast) {
      this.skillCd[i] = 0.6;
      g.floatText(this.x, this.y - 54, '双重施法！', '#c86bff', 20);
    }
    g.stats.skills++;
    return true;
  }

  update(g, dt) {
    this.anim += dt;
    if (this.hitFlash > 0) this.hitFlash -= dt;
    if (this.atkAnim > 0) this.atkAnim -= dt;
    if (this.castAnim > 0) this.castAnim -= dt;
    if (this.whirlT > 0) this.whirlT -= dt;
    for (let i = 0; i < 4; i++) if (this.skillCd[i] > 0) this.skillCd[i] -= dt;
    if (this.dead) {
      this.respawnT -= dt;
      if (this.respawnT <= 0) this.respawn(g);
      return;
    }
    for (const b of this.buffs) b.t -= dt;
    this.buffs = this.buffs.filter((b) => b.t > 0);
    this.heal(this.st.regen * dt * (this.engaged.length ? 1 : 2));

    const st = this.st;
    // 移动指令
    if (this.moveTarget) {
      const dx = this.moveTarget.x - this.x, dy = this.moveTarget.y - this.y;
      const d = Math.hypot(dx, dy);
      const step = st.speed * dt;
      if (d <= step) { this.x = this.moveTarget.x; this.y = this.moveTarget.y; this.moveTarget = null; }
      else { this.x += (dx / d) * step; this.y += (dy / d) * step; this.facing = dx >= 0 ? 1 : -1; }
      this.walking = true;
      this.dust(g, dt);
      // 远程英雄可以边走边打
      if (this.def.melee) return;
    } else this.walking = false;

    // 选择目标
    let target = null;
    if (this.def.melee) {
      target = this.engaged.find((e) => !e.dead) || null;
      if (!target && !this.moveTarget) {
        // 主动迎敌：只拦截地面单位
        let best = null, bd = Infinity;
        for (const e of g.enemies) {
          if (e.dead || e.flying) continue;
          const dp = dist2(e.x, e.y, this.postX, this.postY);
          if (dp > 140 * 140) continue;
          if (e.engaged && e.engaged !== this) continue;
          const dh = dist2(e.x, e.y, this.x, this.y);
          if (dh < bd) { bd = dh; best = e; }
        }
        if (best) {
          const d = Math.sqrt(bd);
          const reach = this.r + best.r + 6;
          if (d > reach) {
            const step = st.speed * dt;
            this.x += ((best.x - this.x) / d) * Math.min(step, d - reach + 1);
            this.y += ((best.y - this.y) / d) * Math.min(step, d - reach + 1);
            this.facing = best.x >= this.x ? 1 : -1;
            this.walking = true;
          }
          target = d <= st.range + best.r + 8 ? best : null;
        } else {
          this.returnToPost(dt);
        }
      }
    } else {
      target = this.engaged.find((e) => !e.dead) || null;
      if (!target) {
        const cands = g.findTargets(this.x, this.y, st.range, true, 'first', 1);
        target = cands[0] || null;
      }
      if (!target && !this.moveTarget) this.returnToPost(dt);
    }
    this.target = target;

    this.atkCd -= dt;
    if (target && this.atkCd <= 0) {
      this.atkCd = st.rate;
      this.attack(g, target);
    }
  }

  dust(g, dt) {
    if (g.headless) return;
    this.dustT = (this.dustT || 0) - dt;
    if (this.dustT > 0) return;
    this.dustT = 0.16;
    if (this.def.id === 'frost') g.particles.burst(this.x, this.y - 4, 1, { color: ['#d8f6ff', '#9fe8ff'], speed: 15, life: 0.6, size: 2.5, additive: true, vy: -20 });
    else g.particles.burst(this.x - this.facing * 6, this.y, 1, { color: [g.theme.pathDetail], speed: 12, life: 0.5, size: 4, shape: 'smoke', vy: -8 });
  }

  returnToPost(dt) {
    const dx = this.postX - this.x, dy = this.postY - this.y;
    const d = Math.hypot(dx, dy);
    if (d > 6) {
      const step = this.st.speed * dt;
      this.x += (dx / d) * Math.min(step, d);
      this.y += (dy / d) * Math.min(step, d);
      this.facing = dx >= 0 ? 1 : -1;
      this.walking = true;
      this.dust(this.g, dt);
    }
  }

  rollDmg() {
    const st = this.st;
    let a = rand(st.dmg[0], st.dmg[1]);
    let crit = false;
    if (st.crit && Math.random() < st.crit) { a *= st.critMul; crit = true; }
    return { a, crit };
  }

  attack(g, target) {
    this.faceTo(target.x);
    this.atkAnim = 0.25;
    const dt = this.def.dmgType;
    if (this.def.melee) {
      const { a, crit } = this.rollDmg();
      const dealt = g.damage(target, a, dt, { hero: this }, { crit, heroHit: true });
      if (this.st.lifesteal) this.heal(dealt * this.st.lifesteal);
      g.fx.slash(target.x, target.y, this.facing, this.def.color, crit);
      g.sfx(crit ? 'crit' : 'slash');
    } else {
      const targets = [target];
      if (this.st.multishot) {
        const extra = g.findTargets(this.x, this.y, this.st.range, true, 'close', this.st.multishot + 1).filter((e) => e !== target);
        targets.push(...extra.slice(0, this.st.multishot));
      }
      targets.forEach((t, i) => {
        const { a, crit } = this.rollDmg();
        const mul = i === 0 ? 1 : 0.6;
        g.addProjectile({
          kind: this.def.projectile, x: this.x, y: this.y - 22, target: t, speed: 760,
          onHit: (g2, tgt) => {
            if (!tgt || tgt.dead) return;
            const dealt = g2.damage(tgt, a * mul, dt, { hero: this }, { crit, heroHit: i === 0 });
            if (this.def.id === 'frost') g2.slow(tgt, 0.2, 1);
            if (this.st.lifesteal) this.heal(dealt * this.st.lifesteal);
          },
        });
      });
      g.sfx(this.def.id === 'frost' ? 'magic' : 'arrow');
    }
  }
}

// ======================= 友军召唤物 =======================
export class Ally {
  constructor(g, kind, x, y, opts) {
    this.kind = kind;
    this.id = g.nextId++;
    this.x = x; this.y = y;
    this.postX = x; this.postY = y;
    this.dur = opts.dur;
    this.t = 0;
    this.owner = opts.owner;
    this.dmg = opts.dmg;
    this.anim = rand(0, 5);
    this.atkCd = 0.5;
    this.atkAnim = 0;
    this.engaged = [];
    this.dead = false;
    this.facing = 1;
    this.hitFlash = 0;
    if (kind === 'golem') {
      this.r = 22;
      this.maxHp = opts.hp; this.hp = opts.hp;
      this.armor = 6;
      this.block = 4;
    } else {
      this.r = 10;
      this.flying = true;
      this.block = 0;
      this.orbit = rand(0, TAU);
    }
  }
  get alive() { return !this.dead; }

  takeDamage(g, amount, src) {
    if (this.dead || this.kind !== 'golem') return;
    this.hp -= amount * (1 - armorReduction(this.armor));
    this.hitFlash = 0.1;
    if (this.hp <= 0) this.die(g);
  }

  die(g) {
    this.dead = true;
    g.releaseAll(this);
    g.particles.burst(this.x, this.y, this.kind === 'golem' ? 26 : 10, { color: this.kind === 'golem' ? ['#8d7a5e', '#5d4e3a', '#c9a26b'] : ['#ffffff', '#bfe9ff'], speed: 140, life: 0.8, size: 5, gravity: 200 });
  }

  update(g, dt) {
    this.anim += dt;
    this.t += dt;
    if (this.hitFlash > 0) this.hitFlash -= dt;
    if (this.atkAnim > 0) this.atkAnim -= dt;
    if (this.t >= this.dur) { this.die(g); return; }
    this.atkCd -= dt;
    if (this.kind === 'golem') {
      let target = this.engaged.find((e) => !e.dead);
      if (!target) {
        let best = null, bd = 110 * 110;
        for (const e of g.enemies) {
          if (e.dead || e.flying || (e.engaged && e.engaged !== this)) continue;
          const d = dist2(e.x, e.y, this.postX, this.postY);
          if (d < bd) { bd = d; best = e; }
        }
        if (best) {
          const d = dist(best.x, best.y, this.x, this.y);
          const reach = this.r + best.r + 6;
          if (d > reach) {
            this.x += ((best.x - this.x) / d) * Math.min(70 * dt, d - reach);
            this.y += ((best.y - this.y) / d) * Math.min(70 * dt, d - reach);
          } else target = best;
        }
      }
      if (target && this.atkCd <= 0) {
        this.atkCd = 1.2;
        this.atkAnim = 0.3;
        this.facing = target.x >= this.x ? 1 : -1;
        for (const e of g.enemiesInRadius(target.x, target.y, 40, false)) g.damage(e, this.dmg, 'phys', { ally: this });
        g.fx.ring(target.x, target.y, 40, '#c9a26b', 0.3, 4);
        g.sfx('thud');
      }
    } else {
      // 灵鹰：环绕主人，俯冲攻击
      const o = this.owner && !this.owner.dead ? this.owner : { x: this.postX, y: this.postY };
      this.orbit += dt * 2.2;
      const tx = o.x + Math.cos(this.orbit) * 46, ty = o.y - 40 + Math.sin(this.orbit) * 22;
      this.x += (tx - this.x) * Math.min(1, dt * 5);
      this.y += (ty - this.y) * Math.min(1, dt * 5);
      if (this.atkCd <= 0) {
        const t = g.findTargets(this.x, this.y, 240, true, 'strong', 1)[0];
        if (t) {
          this.atkCd = 0.55;
          this.facing = t.x >= this.x ? 1 : -1;
          g.fx.streak(this.x, this.y, t.x, t.y, '#d6f5ff');
          g.damage(t, this.dmg, 'phys', { ally: this, hero: this.owner });
          g.sfx('hawkhit');
        } else this.atkCd = 0.2;
      }
    }
  }
}

// ======================= 投射物 =======================
export class Projectile {
  constructor(o) {
    Object.assign(this, o);
    this.t = 0;
    this.dead = false;
    this.trail = [];
    if (this.kind === 'shell') { this.sx = this.x; this.sy = this.y; }
    if (this.target) { this.lx = this.target.x; this.ly = this.target.y; }
    this.angle = 0;
    // 箭矢抛物线（仅视觉）
    if (this.kind === 'arrow' || this.kind === 'heroArrow') {
      this.d0 = Math.max(1, Math.hypot(this.lx - this.x, this.ly - this.y));
      this.arc = Math.min(34, this.d0 * 0.15);
    }
    this.vx0 = this.x; this.vy0 = this.y;
  }

  update(g, dt) {
    if (this.delay > 0) { this.delay -= dt; return; }
    this.t += dt;
    if (this.kind === 'shell') {
      const k = clamp(this.t / this.T, 0, 1);
      const px = this.x, py = this.y;
      this.gx = this.sx + (this.tx - this.sx) * k;
      this.gy = this.sy + (this.ty - this.sy) * k;
      this.h = Math.sin(k * Math.PI) * this.arcH;
      this.x = this.gx; this.y = this.gy - this.h;
      this.angle = Math.atan2(this.y - py, this.x - px);
      if (k >= 1) { this.dead = true; this.onHit(g, null, this.tx, this.ty); }
      return;
    }
    const tgt = this.target;
    if (tgt && !tgt.dead) { this.lx = tgt.x; this.ly = tgt.y - (tgt.flying ? 18 : 6); }
    if (this.kind === 'missile') {
      // 先向外飞，再追踪
      const dx = this.lx - this.x, dy = this.ly - this.y;
      const d = Math.hypot(dx, dy) || 1;
      const steer = Math.min(1, this.t * 3.5);
      const desX = (dx / d) * this.speed, desY = (dy / d) * this.speed;
      this.vx += (desX - this.vx) * Math.min(1, dt * 6 * steer);
      this.vy += (desY - this.vy) * Math.min(1, dt * 6 * steer);
      this.x += this.vx * dt; this.y += this.vy * dt;
      this.angle = Math.atan2(this.vy, this.vx);
      this.speed += dt * 300;
      if (Math.random() < 0.7) g.particles.burst(this.x, this.y, 1, { color: ['#bbbbbb', '#888888'], speed: 10, life: 0.5, size: 4, shape: 'smoke' });
      if (d < 12 || this.t > 3) { this.dead = true; this.onHit(g, tgt, this.x, this.y); }
      return;
    }
    const dx = this.lx - this.x, dy = this.ly - this.y;
    const d = Math.hypot(dx, dy);
    const step = this.speed * dt;
    this.angle = Math.atan2(dy, dx);
    this.trail.push(this.x, this.y);
    if (this.trail.length > 10) this.trail.splice(0, 2);
    if (d <= step + 4) {
      this.dead = true;
      this.x = this.lx; this.y = this.ly;
      this.onHit(g, tgt && !tgt.dead ? tgt : null, this.lx, this.ly + 6);
      return;
    }
    this.x += (dx / d) * step;
    this.y += (dy / d) * step;
    if (this.arc) {
      const prog = clamp(1 - (d - step) / this.d0, 0, 1);
      const px = this.vx0, py = this.vy0;
      this.vx0 = this.x;
      this.vy0 = this.y - this.arc * Math.sin(Math.PI * prog);
      this.angle = Math.atan2(this.vy0 - py, this.vx0 - px);
    } else { this.vx0 = this.x; this.vy0 = this.y; }
  }
}
