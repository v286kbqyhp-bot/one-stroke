# One Stroke · 一笔画

2026-11-12 将现有项目整理为独立 Git 仓库。保留现有游戏、美术、交互与历史资料。

## 内容清单

- `public/`：当前游戏源码、关卡数据、完整素材、关卡编辑器和设计预览。
- `scripts/`：发布打包、地牢预览与暗影块素材脚本。
- `dist/`：整理时已有的发布快照；可由源码重新生成，仅用于静态发布，不含完整编辑器页面。
- `work/`：规则测试、关卡设计与 JSON 导出、历史源码备份、素材参考、截图、验收记录及原发布 ZIP。
- `artifacts/`、`.impeccable/`：素材候选、来源与许可、设计与验收资料。
- `PRODUCT.md`、`DESIGN.md`、`README.md`、`AGENTS.md`：产品、设计、开发记录与执行约束。
- `wrangler.jsonc`：现有 Cloudflare 配置，静态目录为 `dist/`；远程服务名称沿用原配置。

未入库：`.wrangler/` 的本地账号缓存、`work/vector-tools/` 的 Python 虚拟环境、Python 缓存、系统文件和凭据文件。素材许可保留原文，见 `public/assets/ATTRIBUTION.md`、相关 `licenses/` 和候选资料；本次整理不改变资产授权。

## 本地运行

运行游戏无需 npm 安装或构建，使用 Python 3 在仓库根目录启动：

```sh
python3 -m http.server 4173 --bind 127.0.0.1 --directory public
```

- 游戏：<http://127.0.0.1:4173/>
- 编辑器：<http://127.0.0.1:4173/editor/>

浏览器 localStorage 中的个人草稿和存档不属于磁盘文件，不会自动随 Git 同步；如需迁移，应从编辑器导出 JSON。仓库已包含现有磁盘中的关卡导出与游戏关卡数据。

## 测试与发布打包

Node.js 24 下运行现有自动化测试：

```sh
node --test work/*.test.mjs
```

生成静态发布目录（会重建 `dist/`）：

```sh
python3 scripts/build-release.py
```

如需发布，另行安装并登录 Wrangler，再运行 `npx wrangler deploy`；本次仓库整理不执行网站部署。

## 历史工具依赖与限制

`work/` 中保留原开发脚本以便追溯。`package-editor.py`、`design-next-levels.mjs` 的输出仍使用原机器绝对路径，迁移使用前需要调整。`audio-browser-check.mjs` 依赖原机器的 ChatGPT bundled Playwright 与 Chrome 路径；不是跨平台自动化入口。素材追踪工具 `trace-settlement.py` 使用 Pillow 和 VTracer 0.6.15，需要单独安装；现成素材已经入库，运行游戏不需要这些工具。历史记录中的绝对路径仅作记录，不代表克隆仓库后存在这些外部文件。

自动化测试不替代实际桌面、手机和完整动效目视验收；本次整理未修改游戏行为。
