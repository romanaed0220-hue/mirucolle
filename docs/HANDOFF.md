# 交接板（Claude Code × Antigravity）

规则见 `AGENTS.md`「多助手协作」。**开工先读本文件，收工必须更新并提交。**

## 接力棒

| 持有者 | 状态 | 开始时间 | 在做什么 |
|---|---|---|---|
| — | 空闲 | — | — |

> 开工时改成「Claude Code／Antigravity · 进行中」，收工改回「空闲」。看到对方「进行中」就先问作者，不要同时改代码。

## 当前状态（2026-12-08）

- 功能基本齐备，准备正式用户测试。`dev` 已推送；`main`（测试者用）**尚未合并**。
- 近期已完成：测试服务器对接（投稿／描法／App 内 13 题问卷／使用日志自动上传）、真实好友（测试者自动互为好友、共享瓶子）、头像＝自己的一个収集形、おとしもの首次引导、新图标与开屏动画、月間ピックアップ按「看过的人里描过的比例」选取、あめ 11 种、输入名字时键盘遮挡的修复。
- 未入库的文件：`design/calendar-hints-2026-12-05.md`、`design/copy-explanations-2026-12-03.md`、`design/today-hints-2026-12-05.md`、`design/stickers/` —— 是否提交【未定，问作者】，别擅自提交或删除。

## 下一步（作者定的顺序）

1. 作者用两台手机在 dev 测试链接上做真机检查（描线、相机、陀螺仪/摇晃、中文字体、擦朋友的瓶子、お題引导、跨设备投稿/描法/好友/问卷）。
2. 找 1–2 位朋友小规模试用。
3. 正式测试前清空服务器上的**全部**测试数据（dev 与正式共用同一服务器和密钥，dev 的测试数据会被真实测试者看到）。Admin API 删不了问卷/日志，完整清空命令在作者手里的服务器交接文件中。
4. 合并到 `main` —— **只有作者明确同意才做**。
5. 测试开始后冻结功能，只修 bug。

待定：「おとしもの」这个名字是否最终版；未定事项 #1（AI 提示）等问卷结果再说。

## 必须知道的坑

- **测试服务器**：接口规格见 `docs/07-server-handoff.md`，BASE 在 `src/config/server.ts`。服务器由作者另一台电脑上的会话维护，服务器端改动要写成 docs/07 的补充小节交给作者转达。
- **密钥不在仓库里**（Public 仓库）。测试者密钥通过链接 `?k=` 传递。绝不要把密钥写进文件或提交。
- 测试时往服务器写了数据（资料、投稿、描法），收工前要删掉，删不掉的告诉作者。Admin API 只能删投稿/描法；资料要用该设备的 `X-Device-Id` 调 `DELETE /me`。
- 在预览里模拟两个测试者：先备份 localStorage 的 `mirucolle-local:{device,me,remote-friends,jar-photos,friend-news}`，换一个 `device` id 测试，测完恢复。
- 新增中文文案后要重新子集化字体：`scripts/subset-zh-font.py <含 ResourceHanRoundedCN-*.ttf 的文件夹>`（需要 fonttools + brotli）。
- Preact 11 内联 `style` 不自动加 `px`；尺寸写进 `src/styles/`。
- 改完要在手机尺寸的浏览器里实际跑一遍再提交（`npm run dev`，`npm run build` 会做类型检查）。

## 交接记录（新的写在最上面）

<!-- 模板：
### YYYY-MM-DD · 谁（Claude Code / Antigravity）
- 做了什么：
- 提交：abc1234
- 没验证／有风险：
- 留给下一位：
-->

### 2026-12-08 · Claude Code
- 做了什么：建立协作通道。规则从 `CLAUDE.md` 移到共用的 `AGENTS.md`（`CLAUDE.md` 只引用它），新增 Antigravity 规则入口 `.agent/rules/mirucolle.md` 和本交接板。
- 提交：见本条所在提交
- 没验证／有风险：Antigravity 是否自动读取 `.agent/rules/` 需在 Antigravity 里打开项目确认（看它是否提到交接板）。
- 留给下一位：从「下一步」第 1 项开始，那一步主要是作者自己做真机检查，有 bug 再修。
