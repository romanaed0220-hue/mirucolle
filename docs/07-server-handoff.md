# ミルコレ 服务器端部署说明（交给服务器那边的 Claude Code）

> 2026-12-05 写。读者：在作者服务器上操作的 Claude Code。
> App 前端在另一台电脑上开发（仓库 `romanaed0220-hue/mirucolle`，这份文件在 `docs/07-server-handoff.md`）。**前端代码不用你改**，你只负责服务器这一侧。接口按本文第 4 节的约定做，前端那边会照着对接。

## 1. 背景（一段话）
ミルコレ是研究生毕业设计的手机网页 App（Vite + Preact，纯静态，放在 GitHub Pages）。几个测试者（都是作者的朋友，约 5–15 人）用 1–2 周。以前没有后端，"别人的描法"全是预置样本。现在要加一个**最小限度的服务器**，做三件事：

1. **收问卷和使用记录**：测试者在 App 里填问卷，提交时连同使用记录（JSON）一起发到服务器。
2. **共享描法**：测试者在某张照片上描的形状（一串归一化坐标＋名字）上传；别人描完同一张照片后，能看到真实测试者的描法。照片分两种：官方照片（App 自带，按 slug 区分）和测试者投稿的照片。
3. **共享测试者的投稿**：测试者把自己的照片＋描的形状投稿到「つながり」，其他测试者能看到。测试者都是朋友，**不需要审核**，上传、保存、交换就行。

不需要：账号注册、密码、推送、实时通信、排名或点赞。

## 2. 硬性要求
- **不能影响服务器上已有的服务**。先看清现有的反向代理和端口，不改别的站点的配置；改代理配置前先备份，改完先 `nginx -t`（或对应的检查命令）再 reload。
- 走 **HTTPS**（App 在 `https://` 下，浏览器会拦截 http 请求）。尽量沿用现有域名和证书，挂在一个子路径下，比如 `https://<现有域名>/mirucolle-api/`。也可以用子域名，你看现有结构定。
- 资源要小：常驻内存目标 < 100 MB，不要引入数据库服务（用 **SQLite** 文件）和大型框架。实现语言你按服务器现状选：**Python 3 标准库优先**（零依赖），Node.js 也行。
- 以非 root 用户运行，只监听 `127.0.0.1`，由反向代理转发。用 systemd（或者服务器已经在用的 Docker）托管，开机自启，崩溃自动重启。
- 数据目录（SQLite＋照片）放在一个地方，每天自动备份一份（cron 复制就行，保留 7 天）。
- **不要把密钥写进 git 仓库**（前端仓库是 Public）。测试者密钥、管理员密钥放在服务器的环境变量或配置文件里。

## 3. 安全（最低限度）
- **测试者密钥** `TESTER_KEY`：一串随机字符串（≥ 24 字符）。App 每个请求带请求头 `X-Mirucolle-Key`。不对就返回 401。前端会从测试链接里读取它（作者把带密钥的链接发给朋友），所以它不出现在代码里。
- **设备 ID**：App 首次打开时生成一个随机 UUID，每个请求带请求头 `X-Device-Id`。没有账号，"谁投的"就用它判断（比如只能删自己的投稿）。服务器不需要验证它的真实性。
- **管理员密钥** `ADMIN_KEY`：给作者导出数据、删数据用，请求头 `X-Admin-Key`。
- **CORS**：只允许这些 Origin：
  - `https://romanaed0220-hue.github.io`（正式版和开发版都在这里，路径不同）
  - `http://localhost:5173`（作者本地开发）

  允许的方法：`GET, POST, PUT, DELETE, OPTIONS`；允许的请求头：`Content-Type, X-Mirucolle-Key, X-Device-Id`。要正确响应 OPTIONS 预检。
- **限流**：同一设备的写请求每小时最多 120 次，超过返回 429。
- **大小限制**：照片 ≤ 2 MB；问卷＋使用记录 ≤ 3 MB；一条描法的 JSON ≤ 200 KB。反向代理的 body 上限也要相应放宽到 4 MB。
- **照片**：只接受 JPEG/PNG/WebP（看文件头的 magic bytes，不信扩展名）。App 上传前已经用 canvas 重新编码成 JPEG（最长边 1280px），EXIF 已经去掉了；服务器能顺手再检查或重编码更好，但不是必须。照片的文件名用随机 ID（≥ 128 bit），**照片 URL 不需要密钥就能读**（`<img>` 标签带不了请求头），靠 ID 猜不到来保护。
- 所有文本字段限制长度：名字 ≤ 40 字，昵称 ≤ 20 字。

## 4. 接口约定（前端会按这个对接，改动请回报）
基础路径记作 `BASE`（例如 `https://example.com/mirucolle-api`）。除 `/health` 和照片以外都要 `X-Mirucolle-Key`。请求和响应都是 JSON（UTF-8），除了上传照片用 multipart。出错统一返回 `{"error": "简短说明"}`＋对应 HTTP 状态码。时间一律用 ISO 8601（UTC）。

### 4.1 数据形状
```ts
type Point = [number, number];             // 照片宽高归一化到 0–1 的坐标
type PenStyle = { c: string; w: 'S'|'M'|'L'; k?: string };  // 笔的颜色 id、粗细、种类
type Trace = {
  name: string;                            // 形状的名字（可为空字符串）
  outline: Point[];                        // 外轮廓，≤ 2000 点
  details: Point[][];                      // 添画的笔画，≤ 60 笔，每笔 ≤ 2000 点
  outlinePen?: PenStyle;
  detailPens?: PenStyle[];
};
type PlacedSticker = { id: string; x: number; y: number; s: number; r: number };
```
服务器不需要理解 Trace 的内容，**原样存原样返回**即可，只检查结构大致对、大小不超限。

### 4.2 健康检查
`GET BASE/health` → `{"ok": true, "version": "1"}`（不需要密钥）

### 4.3 投稿（测试者自己的照片＋形状）
- `POST BASE/posts`（multipart/form-data）
  - 字段 `photo`：图片文件
  - 字段 `meta`：JSON 字符串
    `{"clientId": "本机的形状 id", "aspect": 1.33, "trace": Trace, "stickers": PlacedSticker[], "card": "卡片样式 id 或空字符串", "createdAt": "..."}`
  - 同一设备、同一 `clientId` 重复提交时**不新建**，返回已有的那条（App 断网重试用）。
  - → `201 {"id": "...", "photoUrl": "BASE/photos/<id>.jpg"}`
- `DELETE BASE/posts/<id>`：只有投稿的那台设备（`X-Device-Id` 一致）能删；照片文件和这张照片上的所有描法一起删。→ `{"ok": true}`
- `GET BASE/photos/<photoId>.jpg`：返回照片（不需要密钥），带 `Cache-Control: public, max-age=31536000, immutable`。

### 4.4 描法（在别人的照片上描的形状）
`photoKey` 指"描在哪张照片上"：
- 官方照片：`sample:<slug>`（例如 `sample:frozen-bubble`、`sample:mushroom`。slug 只含小写字母、数字、`-`）
- 测试者投稿：`post:<投稿 id>`（投稿不存在就返回 404）

接口：
- `PUT BASE/traces`：`{"photoKey": "...", "trace": Trace, "createdAt": "..."}`
  - **每台设备在每张照片上只保留一条**，再提交就覆盖。
  - → `{"id": "..."}`
- `DELETE BASE/traces?photoKey=...`：删掉本设备在这张照片上的描法。

### 4.5 一次取全部（App 打开「つながり」时调用）
`GET BASE/feed`（可选参数 `?since=<ISO 时间>`，只返回之后新增或修改的，人少时可以忽略、每次都返回全部）
```json
{
  "serverTime": "2026-12-05T10:00:00Z",
  "posts": [
    {"id": "...", "photoUrl": "...", "aspect": 1.33, "trace": {}, "stickers": [], "card": "", "createdAt": "...", "mine": false}
  ],
  "traces": {
    "sample:frozen-bubble": [ {"id": "...", "trace": {}, "createdAt": "...", "mine": true} ],
    "post:abc123": [ ]
  }
}
```
- `mine`：是否由当前请求的 `X-Device-Id` 提交的。
- **不要返回其他人的设备 ID 和昵称**（App 里一律匿名显示，规格要求不做比较）。
- posts 按 `createdAt` 新的在前，最多 300 条。

### 4.6 问卷和使用记录
- `POST BASE/survey`：`{"nickname": "测试者自己起的名字", "lang": "ja"|"zh", "answers": {...}, "log": {...}}`
  - `answers` 和 `log` 原样存（JSON 文本）。同一设备可以提交多次，全部保留，带提交时间。
  - → `201 {"ok": true}`
- `PUT BASE/logs`：`{"nickname": "...", "log": {...}}`
  - 只传使用记录，**每台设备只留最新一份**（覆盖）。App 会在打开时隔一段时间自动发送，这样即使测试者最后没填问卷，作者也能拿到记录。
  - → `{"ok": true}`

### 4.7 管理（作者用，`X-Admin-Key`）
- `GET BASE/admin/export`：全部数据导出成一个 JSON（survey、logs、posts、traces，包含设备 ID 和昵称），给作者做分析。照片只给 URL。
- `DELETE BASE/admin/posts/<id>`、`DELETE BASE/admin/traces/<id>`：删掉不合适的数据。
- `GET BASE/admin/stats`：各表条数、磁盘占用（作者确认服务器有没有在正常收数据）。

## 5. 建议的表结构（SQLite，仅供参考）
```sql
CREATE TABLE posts  (id TEXT PRIMARY KEY, device TEXT, client_id TEXT, photo_file TEXT, aspect REAL,
                     trace TEXT, stickers TEXT, card TEXT, created_at TEXT, received_at TEXT,
                     UNIQUE(device, client_id));
CREATE TABLE traces (id TEXT PRIMARY KEY, device TEXT, photo_key TEXT, trace TEXT, created_at TEXT, updated_at TEXT,
                     UNIQUE(device, photo_key));
CREATE TABLE surveys(id INTEGER PRIMARY KEY, device TEXT, nickname TEXT, lang TEXT, answers TEXT, log TEXT, received_at TEXT);
CREATE TABLE logs   (device TEXT PRIMARY KEY, nickname TEXT, log TEXT, updated_at TEXT);
```
SQLite 开 WAL 模式。删除投稿时一并删除 `photo_key = 'post:<id>'` 的描法和照片文件。

## 6. 验收（做完请跑一遍，把输出贴给作者）
把 `BASE`、`K`（测试者密钥）、`A`（管理员密钥）换成实际值：
```bash
curl -s BASE/health
curl -s -o /dev/null -w '%{http_code}\n' BASE/feed                                  # 401（没带密钥）
curl -s -H "X-Mirucolle-Key: K" -H "X-Device-Id: test-1" BASE/feed                   # 空列表
curl -s -X OPTIONS -i BASE/feed -H "Origin: https://romanaed0220-hue.github.io" \
  -H "Access-Control-Request-Method: PUT" -H "Access-Control-Request-Headers: content-type,x-mirucolle-key,x-device-id" | head -20
curl -s -X PUT BASE/traces -H "X-Mirucolle-Key: K" -H "X-Device-Id: test-1" -H "Content-Type: application/json" \
  -d '{"photoKey":"sample:mushroom","trace":{"name":"t","outline":[[0.1,0.1],[0.5,0.2],[0.3,0.6]],"details":[]},"createdAt":"2026-12-05T00:00:00Z"}'
curl -s -X POST BASE/posts -H "X-Mirucolle-Key: K" -H "X-Device-Id: test-1" -F photo=@some.jpg \
  -F 'meta={"clientId":"s1","aspect":1.33,"trace":{"name":"t","outline":[[0.1,0.1],[0.5,0.2],[0.3,0.6]],"details":[]},"stickers":[],"card":"","createdAt":"2026-12-05T00:00:00Z"}'
curl -s -H "X-Mirucolle-Key: K" -H "X-Device-Id: test-2" BASE/feed                   # 能看到上面两条，mine=false
curl -s -H "X-Admin-Key: A" BASE/admin/stats
```
最后把测试数据删掉（admin 接口或直接清表）。

## 7. 做完后请交回给作者的信息
1. **`BASE` 的完整地址**。
2. **测试者密钥**、**管理员密钥**：私下告诉作者，不要写进任何仓库或公开的地方。
3. 第 6 节验收命令的输出。
4. 服务器概况：系统、磁盘剩余、用的反向代理（nginx/Caddy/…）、服务怎么托管（systemd 单元名或 Docker 容器名）。
5. 怎么看日志、怎么重启、备份放在哪、怎么导出数据（作者以后自己操作用，写成几条命令）。
6. 和本文接口不一致的地方（如果有）。

## 8. 测试结束后
测试和论文分析结束后，作者会删除全部数据（照片和记录）。请在交回的信息里写上"彻底删除"的命令。

---

## 9. 实际部署结果（2026-12-05，服务器那边交回）
- `BASE` = `https://43-163-209-182.sslip.io/mirucolle-api`（前端写在 `src/config/server.ts`）。密钥不在仓库里：测试者密钥放在测试链接里（`?k=`），管理员密钥作者私下保管。忘了的话在服务器上 `sudo grep KEY /etc/mirucolle/env`。
- 和第 4 节约定不同的地方：
  - `?since=` 不起作用，`/feed` 每次返回全部（删掉的东西前端也能正确消失）。
  - 写请求不带 `X-Device-Id` → 400。
  - 照片 URL 的扩展名跟实际格式走（App 上传的都是 JPEG → `.jpg`）。
- 服务器上多了：API 服务（约 24 MB 内存）、Caddy（约 40 MB，开放 80/443）。每天 4:30 自动备份，保留 7 天。运维命令（日志、重启、导出、彻底删除）在服务器那边交回的 `mirucolle-server-handoff.md` 里（作者手上）。

---

## 10. 追加：ともだち（2026-12-05 用户定：测试者全员自动互为好友）

> 给服务器那边的 Claude Code。在现有 API 上**追加**下面的接口，不要改动第 4 节已有的接口。鉴权、CORS、限流、大小限制、备份都沿用现有做法。

### 10.1 要做的事
App 里有「ともだち」：看朋友的玻璃瓶（瓶里装着朋友收集的形），帮朋友**擦瓶子**（みがく）、给朋友**送糖**（あめ）。以前都是样本数据，现在改成真实的测试者之间互动：
- **不用加好友**：设置了「ともだち用の名前」的测试者，全部互相是好友。
- 每个人把自己的瓶子（瓶的主题、瓶形、颜色＋瓶里的形和照片）上传成一份快照，别人能看到。
- 擦瓶子、送糖会变成一条「できごと」送给对方，对方打开 App 时收取。

### 10.2 身份
- 继续用 `X-Device-Id` 识别设备，但**不能把设备 ID 返回给其他人**。给每台设备一个公开用的 `friendId`（例如设备 ID 加服务器私有盐做哈希后取 16 位十六进制），固定不变。
- 删除自己的资料（`DELETE /me`）后，就不再出现在别人的好友列表里，相关的瓶子快照和照片也要删掉。

### 10.3 接口
所有接口都需要 `X-Mirucolle-Key`＋`X-Device-Id`。

**资料**
- `PUT BASE/me`：`{"name": "ともだちに見える名前（≤ 12 字）", "color": "#RRGGBB"}` → `{"friendId": "..."}`
- `GET BASE/me` → `{"friendId": "...", "name": "...", "color": "..."}`，没设置过返回 404
- `DELETE BASE/me` → `{"ok": true}`

**瓶里的形的照片**
- `POST BASE/jar-photos`（multipart）：字段 `photo`（图片）、`clientId`（App 里形的 id）
  - 同一设备、同一 `clientId` 已经有了就**不重新存**，直接返回已有的
  - → `{"photoUrl": "BASE/photos/<id>.jpg"}`，照片 URL 规则和投稿照片一样

**瓶子快照**
- `PUT BASE/jars`：整份替换本设备的瓶子
  ```json
  {"jars": [
    {"clientId": "瓶的 id", "theme": "主题", "bottleId": "soda", "jarShape": "pot", "createdAt": "...",
     "shapes": [ {"clientId": "形的 id", "name": "名字", "aspect": 1.33, "trace": Trace, "photoUrl": "上面拿到的 URL"} ]}
  ]}
  ```
  - 最多 30 个瓶、每个瓶最多 60 个形，整体 JSON ≤ 3 MB
  - 快照里不再用到的 jar-photos 照片可以删掉，或者留到测试结束再清，你看着办
  - → `{"ok": true}`

**好友列表**
- `GET BASE/friends` → 设置了资料的**其他**设备（不含自己）
  ```json
  {"friends": [
    {"friendId": "...", "name": "...", "color": "#FF8FB1", "updatedAt": "...",
     "jars": [ {"clientId": "...", "theme": "...", "bottleId": "...", "jarShape": "...", "shapes": [ ... 同上 ... ]} ]}
  ]}
  ```
  - 按最后活动时间排序，新的在前

**できごと（擦瓶子・送糖）**
- `POST BASE/friend-events`：`{"to": "对方的 friendId", "kind": "polish" | "candy", "jarClientId": "对方哪个瓶", "candy": "pink" | "star" | "pop"（只有 candy 时）}`
  - 服务器端的上限：同一发送者对同一个瓶 `polish` 每天 1 次；对同一个人 `candy` 每天 1 次（按日本时间 JST 算"一天"）。超过返回 409。
  - `to` 不存在返回 404，发给自己返回 400
  - → `201 {"id": "..."}`
- `GET BASE/friend-events` → 发给我的、还没确认收到的
  ```json
  {"events": [ {"id": "...", "from": "friendId", "fromName": "...", "fromColor": "#...", "kind": "candy", "candy": "pink", "jarClientId": "...", "createdAt": "..."} ]}
  ```
- `POST BASE/friend-events/ack`：`{"ids": ["...", "..."]}` → `{"ok": true}`，确认后不再返回

**管理（`X-Admin-Key`）**
- `GET BASE/admin/export` 里加上 profiles、jars、friend_events
- `GET BASE/admin/stats` 里加上这三类的条数

### 10.4 验收
用两个假设备（`X-Device-Id: test-a`、`test-b`）跑一遍：
1. 两边都 `PUT /me`
2. a 上传一张 jar-photo，再 `PUT /jars`
3. b `GET /friends` 能看到 a 和 a 的瓶
4. b 给 a 发 `polish` 和 `candy`；同一天再发一次，返回 409
5. a `GET /friend-events` 能看到两条，`ack` 后再取就是空的
6. a `DELETE /me` 后，b 的 `GET /friends` 里就没有 a 了

最后把测试数据删掉。

### 10.5 交回
跑通后告诉作者「好友接口好了」，把验收输出贴过来；如果和本节约定有不同的地方，也一并说明。

---

## 11. 追加：头像（2026-12-06 用户定：用自己收集里的一个形做头像）

> 给服务器那边的 Claude Code。在第 10 节的资料（profile）上**加一个可选字段 `avatar`**，其他不变。

### 11.1 数据
```ts
type Avatar = {
  shapeClientId: string;   // App 里形的 id
  name: string;            // 形的名字（≤ 40 字）
  aspect: number;          // 照片宽高比
  trace: Trace;            // 同第 4.1 节（≤ 200 KB）
  photoUrl: string;        // 先用第 10 节的 POST /jar-photos 上传照片拿到的 URL（必须是本服务器的 /photos/ 地址）
} | null;                  // null＝不用形，显示名字的第一个字＋颜色
```
头像是**快照**：之后测试者在 App 里删掉那个形，头像也不变；这张照片在资料删除（`DELETE /me`）前不要清掉，即使瓶子快照里已经不用它了。

### 11.2 接口的变化
- `PUT BASE/me`：body 可以带 `"avatar": Avatar`。不带这个键＝保持原样；`null`＝清除头像。
- `GET BASE/me`：返回里加 `avatar`（没有就是 `null`）。
- `GET BASE/friends`：每个 friend 加 `avatar`。
- `GET BASE/friend-events`：每条加 `fromAvatar`（发送者当前的头像，可以为 `null`）。
- `GET BASE/admin/export`：profiles 里包含 avatar。

### 11.3 验收
1. `test-a` 上传一张 jar-photo，`PUT /me` 带 avatar
2. `test-b` 的 `GET /friends` 能看到 a 的 avatar
3. a 再 `PUT /me` 只改名字（不带 avatar 键）→ avatar 还在；`"avatar": null` → 变成 null
4. 删除测试数据

跑通后告诉作者「头像好了」。

## 12. 追加：看过的人数（2026-12-07 用户定：月間ピックアップ改成「看到的人里有多少人描了」）
月間ピックアップ原来选"被描最多的投稿"，但被描的次数受系统怎么排卡片影响太大。改成看比例：**看到这张投稿的人里，有多少人描了**。描的人数 App 已经能从 `GET /feed` 的 `traces` 算出来（一台设备对一张照片只有一条），还缺**看过的人数**。

### 12.1 接口
- `POST BASE/views`：`{"photoKey": "post:<id>"}` → `{"ok": true}`
  - 记录"这台设备（`X-Device-Id`）看过这张投稿"。同一台设备对同一个 photoKey 只记一次（重复调用也返回 ok）。
  - 投稿人自己的设备看自己的投稿：返回 ok 但不记。
  - photoKey 不存在：404。目前只收 `post:` 开头的。
- `GET BASE/feed`：每条 post 加 `"viewers": <整数>`＝看过它的设备数（不含投稿人自己）。App 不显示这个数字，只用来选ピックアップ。
- `GET BASE/admin/export` 里加上 views（设备 ID、photoKey、时间）。
- 投稿被删除时，它的 views 一起删。

### 12.2 表（参考）
`views(device_id TEXT, photo_key TEXT, created_at TEXT, PRIMARY KEY(device_id, photo_key))`

### 12.3 验收
1. `test-a` 投稿一张，拿到 id
2. `test-b`、`test-c` 各 `POST /views {"photoKey": "post:<id>"}`，`test-b` 再调一次
3. `test-a` 自己也调一次
4. 任意设备 `GET /feed` → 这条 post 的 `viewers` 是 2
5. 删除测试数据

跑通后告诉作者「看过的人数好了」。

## 13. 追加：あめの種類と「からっぽの瓶」（2026-12-08）
### 13.1 あめの種類を固定しない
App のあめが 3 種から 11 種に増えた（交換所で交換できる）。`POST BASE/friend-events` の `candy` は **`pink`・`star`・`pop` に限らず受け付けてほしい**。
- 受け付ける形：英小文字・数字・`-` だけ、32 文字以内（例：`ame-kintaro`）。それ以外は 400。
- いまの 3 種しか通さない作りなら、上の形に直す。もともと文字列なら何もしなくてよい（その旨を返事に）。

### 13.2 まだ瓶がない人への `jarClientId: "default"`
瓶（コレクション）をまだつくっていない人にも、ともだちが「からっぽの瓶」をみがいたり、あめを入れたりできるようにした。そのとき App は `jarClientId` に **`"default"`** を送る。
- `jarClientId` が相手の瓶に実在するかを確かめている場合は、`"default"` も通してほしい。
- 受け取る側は、瓶ができるまで candy を ack しない（サーバーに残る）。いまの作りのままでよい（未 ack のものを返しつづける）。

### 13.3 验收
1. `POST /friend-events` に `{"kind":"candy","candy":"ame-kintaro","jarClientId":"default", ...}` → 201
2. `candy: "Ame Kintaro!"` → 400
3. 削除测试数据

跑通后告诉作者「あめと空き瓶 OK」。

> **2026-12-08 服务器已改好，Claude Code 复验通过**：`ame-kintaro`＋`default` → 201；`Ame Kintaro!` → 400；polish `default` → 201；收件方能取到、ack 后清空。测试数据已删。
