// 局外界面：标题、关卡选择、英雄选择、天赋、图鉴、设置
import { h, clear, tap } from './dom.js';
import { MAPS, buildMap } from '../data/maps.js';
import { HEROES, HERO_ORDER } from '../data/heroes.js';
import { TALENTS, DIFFICULTIES, RUNES, RARITY } from '../data/progression.js';
import { ENEMIES } from '../data/enemies.js';
import { TOWERS, TOWER_ORDER } from '../data/towers.js';
import { renderThumb } from '../render/terrain.js';
import { towerIconUrl, enemyIconUrl, heroUrl, skillIconUrl } from './hud.js';
import { canvasUrl } from './dom.js';

const thumbUrl = (i) => canvasUrl(`map:${i}`, () => renderThumb(buildMap(i), 150));

function screen(app, cls, ...children) {
  const el = h('div.screen.' + cls, {}, ...children);
  app.setScreen(el);
  return el;
}

function topNav(app, title, back) {
  return h('div.nav', {},
    tap(h('button.back', {}, '‹'), () => { app.audio.play('uiBack'); back(); }),
    h('div.navtitle', {}, title),
    h('div.navglory', {}, `🏆 ${app.save.data.glory}`));
}

export function showTitle(app) {
  const s = app.save.data;
  screen(app, 'title',
    h('div.logo', {},
      h('div.logo-sub', {}, 'EMBERGUARD'),
      h('h1', {}, '星火守卫'),
      h('div.logo-tag', {}, '英雄 × 塔防 × 符文')),
    h('div.menu', {},
      tap(h('button.btn.primary.big', {}, '⚔️  开始征程'), () => { app.audio.play('ui'); showMapSelect(app); }),
      tap(h('button.btn', {}, '🌟  天赋'), () => { app.audio.play('ui'); showTalents(app); }),
      tap(h('button.btn', {}, '📖  图鉴'), () => { app.audio.play('ui'); showCodex(app); }),
      tap(h('button.btn', {}, '⚙️  设置'), () => { app.audio.play('ui'); showSettings(app); })),
    h('div.titlefoot', {}, `🏆 荣耀 ${s.glory}   ·   ⭐ ${app.save.totalStars}/${MAPS.length * 3}   ·   胜场 ${s.stats.wins}`),
  );
  app.setMenuMap(0);
}

export function showMapSelect(app) {
  const s = app.save.data;
  let diff = s.lastDifficulty || 'normal';
  const list = h('div.maplist');
  const diffBar = h('div.segment');
  const renderDiff = () => {
    clear(diffBar);
    for (const k of Object.keys(DIFFICULTIES)) {
      const d = DIFFICULTIES[k];
      diffBar.appendChild(tap(h('button' + (k === diff ? '.on' : ''), {}, h('b', {}, d.name), h('small', {}, d.desc)), () => {
        diff = k; s.lastDifficulty = k; app.save.save(); app.audio.play('ui'); renderDiff();
      }));
    }
  };
  renderDiff();
  MAPS.forEach((m, i) => {
    const md = s.maps[m.id];
    const unlocked = app.save.mapUnlocked(i);
    const stars = h('div.mstars', {}, ...[0, 1, 2].map((k) => h('span' + (k < md.stars ? '.on' : ''), {}, '★')), md.hardStars ? h('span.crown', { title: '英雄难度通关' }, '👑') : null);
    const card = h('div.mapcard' + (unlocked ? '' : '.locked'), { style: { '--mc': buildMap(i).theme.accent } },
      h('div.mthumb', {}, h('img', { src: thumbUrl(i), alt: '' }), h('span.mnum', {}, i + 1)),
      h('div.minfo', {},
        h('div.mname', {}, m.name),
        h('div.msub', {}, m.sub),
        h('div.mmeta', {}, `${m.waves.count} 波 · ${m.paths.length > 1 ? '双路' : '单路'} · 首领：${Object.values(m.waves.bosses).map((b) => ENEMIES[b].name).join('、')}`),
        stars,
        unlocked ? h('div.mbtns', {},
          tap(h('button.btn.small.primary', {}, '出征'), () => { app.audio.play('ui'); app.pendingEndless = false; app.pendingDifficulty = diff; showHeroSelect(app, i); }),
          md.cleared ? tap(h('button.btn.small', {}, `♾ 无尽${md.bestEndless ? '（最佳 ' + md.bestEndless + '）' : ''}`), () => { app.audio.play('ui'); app.pendingEndless = true; app.pendingDifficulty = diff; showHeroSelect(app, i); }) : null,
        ) : h('div.lockmsg', {}, `🔒 通关「${MAPS[i - 1].name}」解锁`)));
    if (unlocked) card.addEventListener('click', () => app.setMenuMap(i));
    list.appendChild(card);
  });
  screen(app, 'maps', topNav(app, '选择关卡', () => showTitle(app)), diffBar, list);
}

export function showHeroSelect(app, mapIndex) {
  const s = app.save.data;
  let sel = s.lastHero && HEROES[s.lastHero] && app.save.heroUnlocked(HEROES[s.lastHero]) ? s.lastHero : 'ember';
  const grid = h('div.herogrid');
  const detail = h('div.herodetail');
  const renderAll = () => {
    clear(grid);
    for (const id of HERO_ORDER) {
      const hd = HEROES[id];
      const un = app.save.heroUnlocked(hd);
      grid.appendChild(tap(h('button.herocard' + (id === sel ? '.sel' : '') + (un ? '' : '.locked'), { style: { '--hc': hd.color } },
        h('img', { src: heroUrl(id), alt: '' }),
        h('div.hcname', {}, hd.name),
        h('div.hcrole', {}, un ? hd.role : '🔒')), () => { app.audio.play('ui'); sel = id; renderAll(); }));
    }
    const hd = HEROES[sel];
    const un = app.save.heroUnlocked(hd);
    clear(detail);
    detail.appendChild(h('div.hdhead', {}, h('div.hdname', { style: { color: hd.color } }, `${hd.name} · ${hd.title}`), h('div.hdrole', {}, hd.role)));
    detail.appendChild(h('div.hdintro', {}, hd.intro));
    const b = hd.base;
    detail.appendChild(h('div.hdstats', {},
      h('span', {}, `❤️ ${b.hp}`), h('span', {}, `⚔️ ${b.dmg[0]}-${b.dmg[1]}`), h('span', {}, `🛡 ${b.armor}`),
      h('span', {}, `🎯 ${b.range}`), h('span', {}, `🧱 拦截 ${hd.block}`)));
    for (const sk of hd.skills) {
      detail.appendChild(h('div.hdskill', {}, h('span.hdsi', {}, h('img', { src: skillIconUrl(sk.id), alt: '' })), h('div', {}, h('b', {}, `${sk.key} ${sk.name}`, h('small', {}, sk.passive ? ' 被动' : sk.ult ? ' 大招' : '')), h('div', {}, sk.desc(0)))));
    }
    go.disabled = !un;
    go.textContent = un ? `与 ${hd.name} 一同出征` : `🔒 通关「${MAPS[hd.unlock.map].name}」解锁`;
  };
  const go = tap(h('button.btn.primary.big'), () => {
    if (!app.save.heroUnlocked(HEROES[sel])) return;
    s.lastHero = sel; app.save.save();
    app.audio.play('ui');
    app.startGame({ mapIndex, heroId: sel, difficulty: app.pendingDifficulty || s.lastDifficulty || 'normal', endless: !!app.pendingEndless });
  });
  renderAll();
  const m = MAPS[mapIndex];
  screen(app, 'heroes', topNav(app, `${m.name}${app.pendingEndless ? ' · 无尽' : ''} · ${DIFFICULTIES[app.pendingDifficulty || 'normal'].name}`, () => showMapSelect(app)),
    grid, detail, h('div.footbtn', {}, go));
  app.setMenuMap(mapIndex);
}

export function showTalents(app) {
  const s = app.save.data;
  const list = h('div.talentlist');
  const render = () => {
    clear(list);
    for (const t of TALENTS) {
      const r = s.talents[t.id] || 0;
      const cost = r < t.ranks ? t.cost[r] : null;
      list.appendChild(h('div.talent', {},
        h('div.tic', {}, t.icon),
        h('div.tbody', {},
          h('div.tname', {}, t.name, h('span.pipsrow', {}, ...Array.from({ length: t.ranks }, (_, k) => h('i' + (k < r ? '.on' : ''))))),
          h('div.tdesc', {}, r ? `当前：${t.desc(r)}` : t.desc(1)),
          r < t.ranks && r > 0 ? h('div.tnext', {}, `下一级：${t.desc(r + 1)}`) : null),
        cost !== null ? tap(h('button.btn.small' + (s.glory >= cost ? '.primary' : ''), { disabled: s.glory < cost }, `🏆 ${cost}`), () => {
          if (s.glory < cost) return;
          s.glory -= cost;
          s.talents[t.id] = r + 1;
          app.save.save();
          app.audio.play('upgrade');
          render();
          glory.textContent = `🏆 ${s.glory}`;
        }) : h('span.maxtag', {}, 'MAX')));
    }
  };
  render();
  const reset = tap(h('button.btn.small'), () => {
    let refund = 0;
    for (const t of TALENTS) { const r = s.talents[t.id] || 0; for (let k = 0; k < r; k++) refund += t.cost[k]; }
    if (!refund) return;
    s.glory += refund; s.talents = {}; app.save.save(); app.audio.play('sell'); render(); glory.textContent = `🏆 ${s.glory}`;
  });
  reset.textContent = '↺ 重置天赋（全额返还）';
  const nav = topNav(app, '天赋', () => showTitle(app));
  const glory = nav.querySelector('.navglory');
  screen(app, 'talents', nav, h('div.sub.center', {}, '荣耀在每局结束时获得（失败也有），通关与星级奖励更多。'), list, h('div.footbtn', {}, reset));
}

export function showCodex(app) {
  let tab = 'enemy';
  const body = h('div.codexbody');
  const tabs = h('div.segment.tabs');
  const render = () => {
    clear(tabs);
    for (const [k, n] of [['enemy', '敌人'], ['tower', '防御塔'], ['rune', '符文']]) {
      tabs.appendChild(tap(h('button' + (k === tab ? '.on' : ''), {}, h('b', {}, n)), () => { tab = k; app.audio.play('ui'); render(); }));
    }
    clear(body);
    if (tab === 'enemy') {
      for (const [id, e] of Object.entries(ENEMIES)) {
        if (!e.desc) continue;
        const tags = [];
        if (e.flying) tags.push('飞行');
        if (e.armor >= 8) tags.push('高护甲');
        if (e.mr >= 0.4) tags.push('高魔抗');
        if (e.boss) tags.push('首领');
        if (e.speed >= 80) tags.push('快速');
        body.appendChild(h('div.codexrow' + (e.boss ? '.boss' : ''), {},
          h('img', { src: enemyIconUrl(id), alt: '' }),
          h('div', {}, h('b', {}, e.name, ...tags.map((t) => h('span.tag', {}, t))),
            h('div.cdesc', {}, e.desc),
            h('div.cstats', {}, `❤️ ${e.hp}  🛡 ${e.armor}  ✨ 魔抗 ${Math.round(e.mr * 100)}%  👟 ${e.speed}  💰 ${e.gold}`))));
      }
    } else if (tab === 'tower') {
      for (const k of TOWER_ORDER) {
        const t = TOWERS[k];
        body.appendChild(h('div.codexrow.tower', {},
          h('img', { src: towerIconUrl(k, 3), alt: '' }),
          h('div', {}, h('b', {}, t.name, h('span.tag', {}, t.support ? '辅助' : t.dmgType === 'magic' ? '魔法' : '物理'), h('span.tag', {}, t.air ? '可对空' : '仅地面')),
            h('div.cdesc', {}, t.desc),
            ...['a', 'b'].map((b) => h('div.cbranch', {}, h('img', { src: towerIconUrl(k, 3, b, 1), alt: '' }), h('div', {}, h('b', {}, t.branches[b].name), h('div.cdesc', {}, t.branches[b].desc)))))));
      }
    } else {
      for (const rar of ['epic', 'rare', 'common']) {
        body.appendChild(h('div.sub', { style: { color: RARITY[rar].color } }, RARITY[rar].name));
        const g = h('div.runegrid');
        for (const r of RUNES.filter((x) => x.rarity === rar)) g.appendChild(h('div.runemini', { style: { '--rc': RARITY[rar].color } }, h('span', {}, r.icon), h('div', {}, h('b', {}, r.name), h('div.cdesc', {}, r.desc))));
        body.appendChild(g);
      }
    }
  };
  render();
  screen(app, 'codex', topNav(app, '图鉴', () => showTitle(app)), tabs, body);
}

export function showSettings(app) {
  const confirmBox = h('div');
  const resetBtn = tap(h('button.btn.small.danger', {}, '清除全部进度'), () => {
    clear(confirmBox);
    confirmBox.appendChild(h('div.confirm', {}, h('div', {}, '确定清除所有进度？此操作无法撤销。'),
      h('div.btnrow', {},
        tap(h('button.btn.small', {}, '取消'), () => clear(confirmBox)),
        tap(h('button.btn.small.danger', {}, '确认清除'), () => { app.save.reset(); app.audio.play('sell'); showTitle(app); }))));
  });
  screen(app, 'settings', topNav(app, '设置', () => showTitle(app)),
    app.settingsToggles(),
    h('div.about', {},
      h('div', {}, '星火守卫 Emberguard v1.0'),
      h('div', {}, '所有画面与音乐均由代码实时生成。'),
      h('div', {}, '提示：在手机浏览器中「添加到主屏幕」，可全屏游玩并离线运行。'),
      h('div', {}, '电脑快捷键：Q/W/E/R 技能 · 空格 召唤波次 · 1/2/3 倍速 · Esc 暂停')),
    h('div.footbtn', {}, resetBtn, confirmBox));
}
