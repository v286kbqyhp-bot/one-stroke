# 音效接入接口

用户已指定由另一聊天提供素材；当前没有播放任何候选音频。

监听 `window` 的 `one-line:audio` CustomEvent。`event.detail` 包含 `name`、`enabled`，通关事件附 `level`，非法动作附 `reason`。

当前事件：`invalid`、`settings`、`reset`、`continue`、`level-complete`、`final-complete`。

`invalid` 仅由一次按下/拖动内的首次非法动作触发；悬停、持续抖动和周期弹动不触发。键盘长按不重复触发。消费者必须检查 `enabled`，并在用户手势中解锁 AudioContext。素材未确认前不要接入或生成替代声音。

`one-line:swipe-up-complete` 保留为第八关下一幕的已有接入点。
