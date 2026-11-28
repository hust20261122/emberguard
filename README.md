# 星火守卫 Emberguard

英雄 × 塔防 × 符文的休闲策略游戏，为手机竖屏优化，一局 8–12 分钟。设计思路见 [DESIGN.md](DESIGN.md)。

## 怎么玩
- **建塔**：点石台 → 选塔（点一次预览、再点一次确认）。点已有的塔可以升级、选分支、出售、切换目标优先级。
- **英雄**：点地面移动。近战英雄会主动迎敌、拦截敌人。点技能上的 **+** 学技能，点技能释放（范围技能再点地图选位置，可按住拖动瞄准）。
- **波次**：点入口处的 ⚔️ 召唤下一波，提前召唤有金币奖励。按钮下方会预告下一波的敌人。
- **符文**：每 3 波三选一，可重抽。
- **装备**：右下角 🛒，和建塔共用金币。
- **克制**：铁甲虫（高护甲）→ 用魔法；怨灵（高魔抗）→ 用物理；飞行单位 → 炮塔打不到。
- 电脑快捷键：Q/W/E/R 技能，空格召唤波次，1/2/3 倍速，Esc 暂停。

## 本地运行
纯静态网页，不需要编译：

```bash
python3 -m http.server 8000
```

然后打开 http://localhost:8000

## 部署

### 方案 A：Firebase Hosting（推荐，免费，不需要绑卡）
```bash
npm install -g firebase-tools
firebase login
firebase projects:create <项目ID>      # 或在 https://console.firebase.google.com 创建
firebase deploy --only hosting --project <项目ID>
```
部署完成后访问 `https://<项目ID>.web.app`。

### 方案 B：Cloud Run（需要已开通结算的 GCP 项目）
```bash
gcloud auth login
gcloud config set project <项目ID>
gcloud run deploy emberguard --source . --region asia-east1 --allow-unauthenticated
```

### 更新版本
改完代码后重新执行部署命令即可。修改游戏文件后，把 `sw.js` 里的 `VERSION` 加 1，手机上的离线缓存会更快更新（离线缓存会在下一次打开时自动换成新版本）。

## 手机上玩
用手机浏览器打开网址 →「添加到主屏幕」，之后就像 App 一样全屏打开，没网也能玩。

## 目录
- `js/data/` 塔、英雄、敌人、地图、符文、装备、天赋等数值
- `js/game/` 战斗逻辑（实体、波次生成、伤害结算）；`autopilot.js` 是自动驾驶，用于标题画面的背景战斗和数值测试
- `js/render/` 程序化美术、地形、粒子与特效；`icons.js` 是技能图标
- `js/ui/` 界面
- `js/audio.js` WebAudio 合成音效与生成式音乐
- `js/dev/sim.js` 开发用的自动对局机器人（用来测数值平衡，不会部署）
