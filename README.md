# One Stroke · 一笔画

**A browser puzzle game where the shadows of your path help solve the puzzle.**  
**一款让路径的影子也参与解谜的浏览器游戏。**

[Play online / 在线试玩](https://zidyi-one-line.pages.dev/) · [English](#english) · [简体中文](#简体中文)

## English

### About the game

One Stroke is an independent line-drawing puzzle game built with HTML, CSS, JavaScript, and SVG. Connect eye-shaped nodes, operate lights, and use the shadows of your drawn path to cover the board. Rotating or switching a light changes the shadows of the entire existing path, so a move can open one route while blocking another.

The repository contains a playable **15-level campaign**, a desktop level editor, shared puzzle logic, automated tests, and development records. The game runs in a browser without an installation or account.

### How to play

1. Open the [live game](https://zidyi-one-line.pages.dev/) and swipe up from the opening screen.
2. Draw from the current eye to an adjacent node along a valid route. You can also click adjacent eyes or use the arrow keys while the board is focused.
3. Visit mechanism nodes to rotate a light, point it in a specified direction, or switch it on and off.
4. Cover **every target line segment** with the union of your drawn path and its current shadows. Any required visit order must also be satisfied.

A drawn segment cannot be drawn again, and a segment currently occupied by a shadow is blocked for drawing. Nodes can be revisited when the level allows it. Retracing the previous step undoes that move and restores the corresponding light state. Shadows are recalculated when lights change; old shadows do not accumulate.

### Level editor

The desktop editor at `/editor/` provides:

- Route drawing and erasing on a configurable grid, with undo and redo.
- Start points, visit-order constraints, and manually marked reference solutions.
- Up to eight lights with eight possible directions, rotation mechanisms, and switches.
- Immediate playtesting using the same rule engine as the game.
- Multiple saved levels, independent copies, deletion recovery, and JSON import/export.
- A local Python server with SQLite storage for drafts and the level library.

The editor checks move legality and completion conditions. It does not guarantee that every custom puzzle is solvable or that a marked reference solution is correct.

### Run locally

Requirements: **Python 3.9+** and a modern browser. No npm installation or frontend build is needed for local play.

```sh
git clone https://github.com/v286kbqyhp-bot/one-stroke.git
cd one-stroke
python3 -m http.server 4173 --bind 127.0.0.1 --directory public
```

Open [the game](http://127.0.0.1:4173/). The editor is also available at [`/editor/`](http://127.0.0.1:4173/editor/) in browser-storage mode.

For the editor with **SQLite persistence**, stop the static server first and run:

```sh
python3 scripts/editor_server.py
```

Then open [the local editor](http://127.0.0.1:4173/editor/). It saves to `.local-editor/levels.sqlite3`. On macOS, you can instead double-click `启动关卡编辑器.command` to launch the service and open the editor automatically.

Browser storage belongs to the current browser and origin; the SQLite database belongs to this local checkout. Neither is automatic cross-device sync. Export JSON for portable backups.

### Tests and release packaging

The repository documents Node.js 24 for its JavaScript tests:

```sh
node --test work/*.test.mjs
```

To rebuild the static release package:

```sh
python3 scripts/build-release.py
```

This replaces `dist/` with the game and its required assets and modules. The complete editor interface is excluded. `wrangler.jsonc` serves `dist/`; deployment requires separately configured Cloudflare credentials and Wrangler.

### Project map

| Path | Contents |
| --- | --- |
| `public/` | Game source, 15-level campaign, assets, and editor |
| `public/editor/engine.mjs` | Shared puzzle rules used by the game and editor |
| `scripts/` | Local editor server and release/asset utilities |
| `dist/` | Static release snapshot; regenerate from source when needed |
| `work/` | Tests, level exports, review evidence, and historical tools |
| `artifacts/`, `.impeccable/`, `archives/` | Asset references, reviews, and development archives |

See [REPOSITORY.md](REPOSITORY.md) for the detailed inventory and tool limitations. [PRODUCT.md](PRODUCT.md) and [DESIGN.md](DESIGN.md) preserve the evolving design notes, primarily in Chinese; earlier entries may be superseded by later decisions.

### Status and credits

This is a playable project under development, with mouse, keyboard, and touch input paths. The editor is intended for desktop use. Full physical-device iOS/Android testing and comprehensive cross-browser validation are not claimed.

Third-party assets retain their own terms. See [asset attribution](public/assets/ATTRIBUTION.md) and [license files](public/assets/licenses/). The attribution record also identifies AI-generated assets. Public repository access is not a blanket license to reuse every included artwork or reference.

The previous README, including chronological implementation and verification notes, remains available in the [development-history snapshot](https://github.com/v286kbqyhp-bot/one-stroke/blob/080a03e7dd0434a8d037b7bd94f7c3e9008ea567/README.md). Its older level counts, paths, and release statements are historical.

## 简体中文

### 游戏介绍

《一笔画》是一款使用 HTML、CSS、JavaScript 与 SVG 开发的独立光影解谜游戏。连接眼睛形状的节点，经过机关改变灯光，让亲手画出的路径与路径的影子共同覆盖棋盘。转灯或关灯会重新计算整条已有路径的投影：同一个动作可能打开一条路，也可能挡住另一条路。

仓库包含可玩的 **15 关流程**、电脑端关卡编辑器、共用规则引擎、自动化测试和开发记录。游戏直接在浏览器运行，无需安装客户端或注册账号。

### 怎样游玩

1. 打开[在线试玩](https://zidyi-one-line.pages.dev/)，从开场画面向上滑动进入。
2. 从当前眼睛沿有效路线拖向相邻节点；也可点击相邻眼睛，或在棋盘获得焦点后使用方向键。
3. 经过机关点，使灯旋转、朝向指定方向，或切换开关。
4. 用**手画路径与当前影子的并集覆盖全部目标线段**，同时满足关卡设置的经过顺序要求。

同一线段不能重复手画；当前被影子覆盖的线段不能再画。关卡允许时可以重复经过节点。沿上一步退回可撤销该步，并恢复相应灯态。灯光变化后会重新计算影子，不累计旧投影。

### 关卡编辑器

电脑端编辑器位于 `/editor/`，支持：

- 自定义网格、画线、擦除、撤销与重做。
- 设置起点、经过顺序及手动参考解。
- 最多八盏灯、八方向、旋转机关与开关。
- 与正式游戏共用规则引擎的即时试玩。
- 多关保存、独立副本、删除恢复及 JSON 导入导出。
- 通过本地 Python 服务，将草稿和关卡库保存到 SQLite 数据库。

编辑器检查每步是否合法、当前是否满足通关条件；不会保证任意自制关卡都有解，也不会自动证明手动参考解正确。

### 本地运行

需要 **Python 3.9+** 和现代浏览器。直接运行游戏不需要安装 npm 依赖或构建前端。

```sh
git clone https://github.com/v286kbqyhp-bot/one-stroke.git
cd one-stroke
python3 -m http.server 4173 --bind 127.0.0.1 --directory public
```

打开[游戏](http://127.0.0.1:4173/)；此时也可打开[编辑器](http://127.0.0.1:4173/editor/)，使用浏览器存储。

需要 **SQLite 数据库保存**时，先停止上述静态服务，再运行：

```sh
python3 scripts/editor_server.py
```

打开[本地编辑器](http://127.0.0.1:4173/editor/)，数据保存在 `.local-editor/levels.sqlite3`。macOS 也可双击仓库中的 `启动关卡编辑器.command`，自动启动服务并打开页面。

浏览器存档属于当前浏览器与访问地址，SQLite 数据库属于当前本地项目；二者都不是自动跨设备同步。跨设备迁移及长期备份请导出 JSON。

### 测试与发布打包

项目记录使用 Node.js 24 运行 JavaScript 测试：

```sh
node --test work/*.test.mjs
```

重新生成静态发布包：

```sh
python3 scripts/build-release.py
```

该命令会重建 `dist/`，保留游戏所需素材和模块，排除完整编辑器界面。`wrangler.jsonc` 的静态目录为 `dist/`；网站部署需另行配置 Cloudflare 身份与 Wrangler。

目录职责见上方 [Project map](#project-map)，更详细的清单与工具限制见 [REPOSITORY.md](REPOSITORY.md)。[PRODUCT.md](PRODUCT.md) 与 [DESIGN.md](DESIGN.md) 保留设计演进过程，早期记录应结合后续修订阅读。

### 当前状态与素材来源

项目已可游玩，仍在开发完善中，包含鼠标、键盘和触屏输入逻辑；编辑器面向电脑使用。目前不宣称已完成 iOS/Android 真机及所有浏览器的全面验收。

第三方素材保留各自许可，详见[素材来源与署名](public/assets/ATTRIBUTION.md)及[许可文件](public/assets/licenses/)。来源记录也标注了 AI 生成素材。仓库公开不代表其中所有美术和参考资料都获得统一的自由复用授权。

原 README 的逐次开发与验证记录保存在[历史快照](https://github.com/v286kbqyhp-bot/one-stroke/blob/080a03e7dd0434a8d037b7bd94f7c3e9008ea567/README.md)中；其中旧关卡数量、路径和发布状态仅作历史记录。

---

Documentation refreshed / 文档整理：2026-12-03。This bilingual README was prepared with AI assistance from the repository's existing source and records. / 本中英 README 由 AI 辅助依据仓库现有源码与记录整理。
