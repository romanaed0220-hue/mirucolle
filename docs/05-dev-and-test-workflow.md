# 开发与测试流程

目标：测试期间能在手机上真实使用并看到效果，同时可以随时让 Claude Code 修改。

## 1. 发布链路（一次性搭好）
- 项目放进 GitHub 仓库，开启 GitHub Pages。
- 推送到 `main` 分支后自动发布（有构建步骤就用 GitHub Actions）。一两分钟后，手机刷新同一个网址即可看到新版本。
- 创建仓库、开启 Pages、授权登录这类步骤可能需要用户本人操作；Claude Code 做不了时，给出清晰的操作步骤即可，不要假装已完成。
- 作者和测试者用**同一个网址**，不再单独分发文件。

## 2. 分支与提交
- 日常开发在 `dev` 分支。确认没问题后再合并到 `main`，**测试者访问的永远是 `main`**。
- 同一个仓库、同一个 Pages 站点发布两份：`main` → `https://<用户名>.github.io/mirucolle/`（测试者用）；`dev` → `.../mirucolle/dev/`（作者真机自测用）。任一分支推送都会触发 Actions，把两个分支分别构建，再合并成一个产物发布。
- 两份网址同源（同一个 github.io 域名），**localStorage 键名和 IndexedDB 库名必须带环境前缀**（如 `mirucolle:` / `mirucolle-dev:`），避免互相覆盖。
- 每完成一个功能就提交一次，提交信息写清楚改了什么，方便回退。
- 每次只做一件事，别一次改很多不相关的东西。
- 改完先在浏览器里实际跑一遍（手机尺寸），再提交。别只检查代码。
- 需求有变时，**先更新 `docs/` 里的规格，再改代码**。

## 3. 验证环境
- 电脑上用手机尺寸预览，快速看版面和流程。
- 这些必须在**手机真机 + 部署后的 HTTPS 网址**上验证：描线手感、调起相机、陀螺仪、「添加到主屏幕」后的显示。局域网 HTTP 预览测不出相机和陀螺仪。
- iPhone Safari 和安卓 Chrome 表现有差异，正式测试前两边各试一遍。

## 4. 测试阶段节奏
1. **自测**：作者自己在手机上用。
2. **小范围试用**：1–2 个朋友用一两天，只为发现明显的坏点和看不懂的地方，修完再放开。
3. **正式测试**：5–10 人，连续使用数天，之后做定性问卷。
4. 正式测试期间**冻结功能，只修 bug**，保证测试者前后用的是同一个东西。
5. 数据结构一旦要变，必须带迁移（见规格 7.3），否则测试者的收藏会丢。
6. 避免 service worker 缓存，否则测试者会一直看到旧版本。

## 5. 看到效果
- 数据在测试者手机本地，默认看不到。靠两样东西收集：
  - "导出我的使用记录"（JSON，不含照片），测试者发给作者；
  - 问卷链接，收集定性反馈。
- 测试目的是**发现问题和改进方向**，不是证明有效；统计与结论写法按规格第 8 节。

## サンプルの見え方を描く（つながりの「ほかの人の見え方」）【2026-11-26】
- 照片：`public/samples/photos/`（Wikimedia Commons 的 CC0／CC BY，信息和署名在 `src/config/samplePhotos.ts`，显示在「このアプリについて」）。加照片时同时加 credit。
- 描法：**dev 版**的マイページ →「開発用：サンプルを描く」。选照片 → 描轮廓・描き足し・取名字 →「追加する」。dev 版的つながり会立刻混进去，可以当场确认效果。可以请朋友在同一台手机上描。
- 描完按「書き出す」（iPhone 弹出分享，可以 AirDrop／存到「文件」／发 LINE），或「コピー」后粘贴到消息里。
- 收到文件后：合并进 `src/config/sampleTraces.json`（形式相同：`{ slug: SampleTrace[] }`，同一 slug 追加），提交后 main／dev 都会显示。
- 正式版（main）不显示这个入口。

## 使用记录：2026-12-11 新增的事件（分析时用）

每条是 `[时间, 类型, detail]`。完整列表见 `src/data/events.ts` 开头。记录在打开 App 时自动送到服务器（最多每 6 小时一次）。

| 类型 | 什么时候 | detail |
|---|---|---|
| `record_pick` | 选了／拍了照片，**读取之前** | `normal:size=字节数:type=image/jpeg:px=宽x高`（参加お題时开头是 `challenge`；`px` 只有 JPEG・PNG 有，是旋转前的宽高） |
| `record_photo` | 读取成功 | `normal`／`challenge`（不变） |
| `record_photo_error` | 读取失败 | `normal:错误名: 内容`（最多 80 字） |
| `record_reloaded` | 上次拍照／选照片／读取途中页面没了，10 分钟内重新打开 | `camera`／`album`／`load` + `:sec=从开始到重新打开的秒数` |
| `record_save` | 保存 | **格式变了**：`normal:stickers=张数`（以前只有 `normal`）；お題仍是 `challenge` |
| `sticker_add`／`sticker_remove` | 贴上／撕掉（点「取り消す」也算撕掉） | 贴纸 id |
| `sticker_move`／`sticker_turn` | 拖动／旋转缩放，手指离开时记 1 次（只碰一下不动不记） | 贴纸 id |

- `record_pick` 之后既没有 `record_photo` 也没有 `record_photo_error`，下次打开有 `record_reloaded`（`load`）→ 很可能是读取时页面被系统杀掉。`camera` → 开着相机时被杀掉。`record_reloaded` 是推测：开着相机时自己关掉 App、10 分钟内再打开也会记。
- 导出的 JSON 最外层新增 `device`：`ua`（最多 200 字）、`memoryGB`（只有 Chrome 系有，否则 `null`）、`inApp`（App 内置浏览器：`line`／`wechat`／`qq`／`instagram`／`facebook`／`x`／`tiktok`／`weibo`／`kakaotalk`／`webview`＝其他 Android 应用；不是或认不出时 `null`）。
