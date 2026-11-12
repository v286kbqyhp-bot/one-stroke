# 最终第 1～8 关数据交接

已完成：从编辑器实际已保存的关卡列表导出八关，按列表原顺序保留。没有根据设计脚本重新生成关卡，没有修改关卡设计或正式游戏入口。

## 来源与时间

- 页面：`http://127.0.0.1:4173/editor/`，ChatGPT in-app browser 原编辑器页。
- 正式存档键：`one-line-editor-state-v2`，不是 `?qa=` 测试存档。
- 导出方式：点击编辑器“导出全部”，一次导出已保存列表及独立草稿；未切换关卡，未点击“保存修改”、删除或导入。
- 导出时间（UTC）：`2026-11-11T02:30:35.821Z`。
- 导出时间（北京时间）：`2026-11-11T10:30:35.821000+08:00`。
- 文件：`work/final-levels-1-8.json`，由该次界面下载文件逐字节复制。
- SHA-256：`301ea329df4303ee3a7be9587276b853172418895c0075ba365720dd71f70594`。
- 不包含已删除关卡的恢复记录。

## 数据结构与顺序

JSON 的 `levels` 是可直接消费的八个完整关卡定义，数组下标 0～7 对应第 1～8 关。`levelIds` 与 `levels` 同下标，保留编辑器原记录 ID。不要按 ID 排序。

| 顺序 | 标题 | 原记录 ID | 点数 | 目标线段 | 灯数 | 参考解线段 | 影子重合规则 |
| --- | --- | --- | ---: | ---: | ---: | ---: | --- |
| 1 | 1 | `level-mwb2c7v6-74bsikmk` | 2 | 1 | 1 | 0 | allow（原数据未设置，沿用默认） |
| 2 | 2 | `level-mwb2cuz4-xedoa2j6` | 5 | 4 | 1 | 0 | forbid |
| 3 | 3 | `level-mwb2dnzi-fod0fc5d` | 10 | 10 | 1 | 0 | allow（原数据未设置，沿用默认） |
| 4 | 4 | `level-mwb2k30b-mk6y5xml` | 10 | 11 | 1 | 6 | allow（原数据未设置，沿用默认） |
| 5 | 5 | `level-mwb3kqjh-m916heur` | 11 | 12 | 1 | 0 | allow（原数据未设置，沿用默认） |
| 6 | 6 | `level-mwb3r16m-j1sl2d96` | 14 | 15 | 1 | 10 | allow |
| 7 | 7 | `level-mwbgf6ym-o90ndtky` | 13 | 16 | 1 | 10 | allow |
| 8 | 8 | `level-mwbgf6ym-1mqbilyz` | 13 | 15 | 1 | 12 | allow |

`edges`、`active`、`start`、`repeatNodes`、`exact`、`sequence`、`lamps`、`triggers`、`shadowOverlap`、`solutionEdges`、`outro` 按实际存档保留。原来没有的可选字段没有补写；参考解为 0 表示没有保存标记，不表示无解。各关灯名与灯 ID 也保留原值，前几关显示“灯 2”但实际只有一盏灯，不应据名称补灯。

## 当前草稿

`draft` 单独保存当前编辑状态，与 `levels` 中的正式记录分开。

本次当前草稿属于第 1 关，记录 ID 为 `level-mwb2c7v6-74bsikmk`，`savedOrder: 1`，`matchesSaved: true`。草稿与第 1 关已保存定义完全相同，没有发现比已保存记录更新的草稿。八关的接入来源为 `levels`，无需用 `draft` 替换。

## 第八关与规则接入

第 8 关是最终单灯简化版：起点 E3；灯初始在左侧（`direction: 6`）、开启；D3 为同一盏灯的开关，D4 为顺时针 90°（`turn: 1, steps: 2`）；机关可重复触发，允许再次经过节点。保留 15 个目标线段、12 个绿色参考解线段、`shadowOverlap: "allow"`、`outro: "swipe-up"`。

通关按手画线段与当前影子线段的并集覆盖所有目标线段判定。影子线段阻止手画通过，影子节点本身可经过；手画线段不能重复。灯的开关或方向改变时，整条已有手画路线重新投影，旧影子不累积。缺省 `shadowOverlap` 按现有 engine 的 `allow` 解释，第 2 关显式为 `forbid`。

八方向下标为上、右上、右、右下、下、左下、左、左上；影子沿灯方向的反方向平移一格。现有行为以 `public/editor/engine.mjs` 为准。`solutionEdges` 仅是编辑参考标记，不是额外通关条件。

上滑的现有实现位于 `public/editor/swipe.mjs`。最终过关后可以衔接上滑；完成时触发 `one-line:swipe-up-complete`，事件 `detail.container` 指向 `#next-scene`。当前只有空白过渡容器，没有短视频页面或素材。

## 本次核对范围

- 界面确认列表为八关；下载成功状态显示“已导出 8 个已保存关卡，当前草稿另附在文件中”。
- 回读导出文件核对标题顺序、原 ID、各关线段与机关、参考解字段、第八关单灯与上滑配置、草稿一致性；共享 JSON 与下载文件逐字节一致。
- 导出函数的非修改性、保存记录与不同草稿分离，以及原有编辑器测试共 37 项通过。本次没有重新试玩八关。
- 编辑器新增“导出全部”按钮，复用既有导出方式；不保存或覆盖关卡。正式入口 `public/index.html`、`public/app.js` 和 `public/style.css` 本次未改动。
- 界面记录：`work/final-levels-export.jpg`。
