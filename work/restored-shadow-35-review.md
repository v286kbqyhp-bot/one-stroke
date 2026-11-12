# 恢复原投影表现 35

原因：地牢接入在 style.css 用 #projection{display:none} 隐藏整个实时投影；game.mjs 用 blockerMarkup 替换了 shadowLinkMarkup。

修改：恢复投影可见（黑色、68%不透明度适配现有深色地板）；按原 coverage.shadow.edges 驱动原黑线细丝、融合、收细回弹。保留原引擎、关卡定义、路径限制、点击连接、眼睛上浮与连续阴影修正。地牢皮肤未回滚。

验证：14项规则/拖动/黑线/目光测试通过。浏览器第二关 C2→C3：5个眼睛投影轮廓，投影偏移44,44；D3-D4原黑色连接 path 恢复。向上撤回后 releasing=true，随后黑线消失。

新增的静态黑色阴影放置范围待用户澄清；本次未发布。
