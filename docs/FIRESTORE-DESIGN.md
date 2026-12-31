# Firestore 資料結構與權限設計（v2）

對應規則檔：`firestore.rules`（前端已改成對應這份規則）。如果線上還是舊版規則（只有 `admins` 名單），請在發布新版前先備份。

## 1. 設計重點

1. **權限靠規則，不靠隱藏按鈕。** 每個動作都由 Firestore Security Rules 擋，前端只是顯示。
2. **機密一定要放在獨立的文件或集合。** Firestore 規則是以「整份文件」為單位，沒辦法只藏某個欄位。所以暗牌、小隊錢包都各自獨立成集合，不跟公開資料混在一起。
3. **封盤用一個開關。** `game/mode.sealed = true` 時，`points` 與 `log` 對一般人變成不可讀，只有工作人員讀得到。一般人的畫面顯示「結算中」。
4. **所有倒數都用伺服器時間。** 防護罩、冷卻、Debuff 只存「開始時間」和「固定時長」：規則要求開始時間必須等於伺服器的 `request.time`，時長必須是固定值（防護罩 20 分鐘、冷卻 5 分鐘、各 Debuff 各自的分鐘數）。結束時間 = 開始 + 時長，由前端顯示、規則判斷時自己相加。這樣裝置時鐘不準或亂填都沒用。
5. **名稱與地點都存在資料庫。** 程式碼裡不再寫死關卡名稱。

## 2. 身分

身分存在 `users/{uid}`，只有 `admin` 能改，第一位 admin 要到 Firebase 控制台手動建立。

| 身分 | `users/{uid}` 內容 | 登入方式（建議） |
|---|---|---|
| `admin` 總召 | `{ role: 'admin' }` | Google 登入 |
| `shop` 商店 | `{ role: 'shop' }` | Google 登入 |
| `gate` 關主 | `{ role: 'gate' }` | Google 登入 |
| `squad` 小隊 | `{ role: 'squad', squadId: 's3' }` | Email/密碼，建 6 個小隊帳號 |

沒登入的人也能看公開資料（關卡名稱、小隊關卡、Debuff、倒數、據點，封盤時除外）。只有「看自己小隊的合唱幣」才需要小隊帳號。

## 3. 集合一覽

| 集合 / 文件 | 內容 | 誰能讀 | 誰能寫 |
|---|---|---|---|
| `users/{uid}` | 身分 | 本人、admin | admin |
| `stages/{s01…s10}` | 關卡名稱、地點備註、種類 | 所有人 | admin |
| `points/{p1…p7}` | 據點真實狀態 | 所有人（封盤時只限工作人員） | admin、gate |
| `squads/{s1…s6}` | 目前關卡與最後回報時間 | 工作人員、該小隊本人（小隊看不到其他小隊） | admin、gate、**該小隊自己回報** |
| `scores/{s1…s6}` | 各關成績回報 `byStage` | 工作人員、該小隊本人 | 工作人員、**該小隊自己回報** |
| `debuffs/{squadId_card}` | 技能卡狀態與結束時間 | 所有人 | admin、shop、gate；小隊只能刪自己的「正撐著」（換關時） |
| `inventory/{squadId_card}` | 小隊持有的某張卡的**數量** | 工作人員、該小隊本人 | admin、shop 增減；gate 只能一次減 1（使用）；admin 刪除 |
| `cardUses/{auto id}` | 卡牌**使用紀錄**，每次使用一筆 | 工作人員 | 工作人員建立（不可修改），admin 刪除 |
| `danmaku/{auto id}` | 彈幕文字 | 所有人 | 登入的帳號建立（不可修改），admin 刪除 |
| `wallets/{s1…s6}` | 合唱幣、背包 | admin、shop、該小隊本人 | admin、shop |
| `secretCards/{s1…s6}` | 「你是我的攻據人」暗牌 | admin；gate 僅限封盤期間 | admin |
| `log/{id}` | 戰況動態與 Undo 資料 | 所有人（封盤時只限工作人員） | 工作人員建立，只能改 `undone`；admin 可刪（重置遊戲） |
| `config/names` | 紅隊、藍隊名稱 | 所有人 | admin |
| `game/mode` | `sealed`、`tense`（緊張配色） | 所有人 | admin |
| `game/clock` | 全域倒數 | 所有人 | admin |
| `game/broadcast` | 臨時任務廣播 | 所有人 | admin |
| `game/counters` | 技能卡售出張數、一萬伏特進度 | 所有人 | admin、shop |
| `flags/{depression, knowledge}` | 一次性事件（經濟大蕭條、知識大考驗） | 所有人 | 工作人員建立，admin/shop 更新 |
| `eventsFired/{id}` | 70 / 110 分鐘等提醒是否按過 | admin | admin |

「封盤時」那兩列有個細節：公開讀取靠 `get(game/mode)` 判斷。總召一切換封盤，一般人的即時監聽會收到「沒有權限」錯誤並中斷，前端要在這時清掉畫面並顯示「結算中」，再監聽 `game/mode`，開獎後重新訂閱 `points`。

## 4. 各文件的欄位

### `stages/s01`（關卡名稱與地點，admin 可直接編輯）
```json
{ "order": 1, "kind": "point", "pointId": "p1", "name": "八方來踩", "note": "地點待定" }
```
- `s01`～`s07`：`kind: "point"`，`pointId` 為 `p1`～`p7`。
- `s08`～`s10`：`kind: "money"`（字字數機、對號入洞、團結一詞），沒有 `pointId`。
- 小隊關卡下拉選單、據點地圖標籤、關主面板都讀這份，所以改一次全站同步。
- 預設值：第 1～6 關填你給的名稱，第 7 關填 `據點 7`，地點備註先填「地點待定」。
- 據點在地圖上的座標仍留在程式碼 `src/data/points.js`（它決定面積計算，不是顯示文字）。

### `points/p1…p7`
```json
{
  "owner": "r",                      // "", "r", "b"
  "t": 1735000000000, "by": "<uid>",
  "shieldStartedAt": <Timestamp|null>, "shieldMs": 1200000,  // 攻擊吧！防護罩：開始 = 伺服器時間，時長固定 20 分鐘
  "bestTimeMs": 83450,                                        // 只有八方來踩（p1）使用，null = 無紀錄
  "cdStartedAt": <Timestamp|null>, "cdMs": 300000             // 挑戰失敗冷卻：固定 5 分鐘
}
```
- 防護罩啟用中：gate 不能換陣營；**admin 與 gate 都可以取消防護罩**（把 `shieldStartedAt`、`shieldMs` 設為 null）。
- 開啟防護罩時佔領隊伍必須維持原樣：規則要求開啟的同一次寫入裡 `owner` 不得改變，而且必須是紅或藍（沒人佔領的據點不能開）。
- 歸零膏：把 `owner` 設 `""`、`bestTimeMs` 設 `null`，一次寫入。

### `scores/s1…s6`（小隊輔回報成績）
```json
{ "byStage": { "s01": { "value": "83.5 秒", "t": 1735000000000 }, "s03": { "value": "勝", "t": 1735000100000 } }, "t": 1735000100000 }
```
- 每隊一份文件，小隊只能讀寫自己那份；同一關再回報會覆蓋。
- 成績目前是自由文字（最多 30 字），因為各關的計分方式還沒統一。格式確定後可以改成數字並自動排名。
- 規則只能檢查 `byStage` 是個不超過 20 筆的 map，檢查不了裡面每筆的內容。

### `squads/s1…s6`
```json
{ "stage": 4, "t": 1735000000000 }   // stage：0 = 尚未出發；t = 最後一次回報位置的時間
```
小隊不是照順序闖關，所以沒有「上一關」，也沒有任何前後關卡的限制：小隊輔可以隨時選任何一關回報。工作人員的大框框會顯示每隊的位置和最後回報時間。

### `debuffs/s3_apt`
```json
{ "squadId": "s3", "card": "apt", "startedAt": <Timestamp>, "durationMs": 900000, "t": 1735000000000 }
```
| card | 效果 | 規則強制的時效 |
|---|---|---|
| `apt` | APT | 15 分鐘 |
| `sanjiaomao` | 三腳貓 | 30 分鐘 |
| `nobody` | 諾巴迪的喉糖 | 5 分鐘 |
| `sixseven` | 六七 Six Seven | 15 分鐘 |
| `zhengcheng` | 正撐著 | 無時限，欄位 `untilNextStage: true`，換關時由前端刪除 |

時效寫死在規則裡，所以之後要改分鐘數必須同時改規則檔。這是刻意的取捨，換來的是沒人能把倒數改長。

### `wallets/s1…s6`
```json
{ "coins": 120, "bagUsed": 2, "bagCap": 5, "t": 1735000000000 }
```
- 用 `increment(±n)` 增減 `coins`。前端先檢查「餘額 >= 扣款金額」，不夠就顯示「餘額不足」並擋下，扣款按鈕也會停用；規則再檢查一次結果必須在 0～1,000,000 之間。
- 背包上限 `bagCap` 只有 admin 能改。
- 「錢坤大挪移」「共產主義」用 `writeBatch()` 一次寫 6 筆。

### `secretCards/s1…s6`
```json
{ "kind": "attacker", "t": 1735000000000 }
```
小隊、一般人、shop 都讀不到。

### `inventory/s1_apt`（持有數量）
```json
{ "squadId": "s1", "card": "apt", "count": 2, "t": 1735000000000 }
```
- 一張卡一份文件，內容是**數量**，所以同一隊可以持有同一張卡很多張，不會互相覆蓋。沒有文件等於 0 張。
- 增減用 `increment(±n)`；規則限制 `count` 在 0～99、文件 id 必須等於 `squadId_card`。
- 商店與總召可以增減；關主只能「使用」，也就是 `count` 剛好減 1。

### `cardUses/{auto id}`（使用紀錄）
```json
{ "squadId": "s1", "card": "apt", "target": "s4", "t": <伺服器時間>, "by": "<uid>" }
```
- 每次使用新增一筆，**同一張卡用幾次就有幾筆**。`target` 是被掛 Debuff 的小隊，只記錄時為空字串。
- 前端「記錄使用」會用同一個 `writeBatch()` 做四件事：持有數量減 1、新增使用紀錄、寫一行戰況動態、（有選對象時）幫對象掛上 Debuff。持有 0 張時按鈕停用。
- 關主畫面「小隊卡牌檢視」：選一個小隊，列出每張卡的「持有／已用」與逐筆使用明細。

### `danmaku/{auto id}`（彈幕）
```json
{ "text": "加油！", "t": <伺服器時間>, "by": "<uid>", "role": "squad", "squadId": "s2" }
```
- 所有人可讀；登入的帳號都可發。`role`、`squadId` 規則會對照 `users/{uid}`，所以沒人能冒充總召或別的小隊。
- 文字 1～40 字、不可全是空白。規則擋不了發送頻率，前端有 3 秒冷卻；洗版時總召可以按「清除所有彈幕」。
- 前端只訂閱最新 30 筆，新訊息從右向左跑；剛開頁面時只補播最近 30 秒內的。

### `log/{auto id}`
```json
{
  "t": <Timestamp>, "actor": "<uid>", "team": "r",
  "text": "紅隊佔領 3 號據點",
  "undo": { "path": "points/p3", "before": { "owner": "" } },
  "undone": false
}
```
- `t` 必須等於伺服器時間，`actor` 必須是自己，文字限 80 字。
- Undo：讀最新一筆 `undone == false` 的紀錄，把 `undo.before` 寫回 `undo.path`，再把該筆標成 `undone: true`，用 `writeBatch()` 一起做。只有 admin 能刪除紀錄（重置整個遊戲時）。

### `game/*`
```json
// game/mode
{ "sealed": false, "tense": false, "t": 0 }
// game/clock
{ "startedAt": <Timestamp>, "durationMs": 9000000, "paused": false, "t": 0 }
// game/broadcast
{ "text": "臨時任務：…", "t": 0 }
// game/counters
{ "cardsSold": 0, "voltOwned": 0, "voltTarget": 9, "t": 0 }
```
- 全域倒數與提醒：總召的頁面依 `startedAt` 與 `durationMs` 計算，到 70 分鐘、110 分鐘、剩 15 分鐘時跳出提醒，按下後在 `eventsFired` 記一筆，避免重複提醒。
- 技能卡售出滿 15 張、7 個據點第一次全被佔領：由前端偵測到時建立 `flags/depression`、`flags/knowledge`。建立後不能被一般工作人員重複觸發。

### 重置整個遊戲（admin）
前端「總召 → 重置整個遊戲」：先展開確認、輸入「重置」才送出。做的事：
- **寫入初始值**（一個批次）：`points` 全部無人佔領、`squads` 回到尚未出發、`wallets` 歸零（保留 `bagCap`）、`game/counters` 歸零（保留 `voltTarget`）、`game/clock` 停止（保留總時長）、`game/broadcast` 清空、`game/mode` 解除封盤。
- **刪除紀錄**（每 400 筆一批，因為 Firestore 一個批次最多 500 筆）：`log`、`flags`、`eventsFired`、`debuffs`、`scores`、`secretCards`、`inventory`、`cardUses`、`danmaku`。
- **不動**：`users`、`stages`、`config/names`。
- 前端用 `getDocs` 列出要刪的文件 id，所以 admin 必須讀得到這些集合（規則已允許）。寫入和刪除不是同一個批次，中途失敗再按一次即可。

## 5. 已知限制

- **沒有後端，所以無法自動校驗跨文件的規則。** 例如「共產主義」是否真的把六隊平均分配，規則只能檢查每筆數字合理，檢查不了整批的意義。要完全保證，需要 Cloud Functions（要升級到 Blaze 方案）。
- **工作人員是被信任的。** 規則防的是「沒權限的人」和「誤操作」，擋不住拿到 gate 帳號又惡意操作的人。
- **`get()` 次數有上限。** 每次判斷身分會讀 `users/{uid}`，封盤判斷還會讀 `game/mode`。一次寫 6 筆的 batch 估計會落在每次請求 20 次的上限內，但我沒辦法在這裡實測，請在模擬器確認。
- **Debuff 時效寫在規則裡。** 改分鐘數要改規則並重新發布。

## 6. 上線前的規則檢查清單

我這裡沒辦法跑 Firebase Emulator，下面這些請在模擬器或正式專案各測一次：

1. 沒登入：能讀 `stages`、`debuffs`、`game/*`；不能讀 `squads`、`scores`；不能寫任何東西；不能讀 `wallets`、`secretCards`、`inventory`、`cardUses`；能讀 `danmaku`，但不能發。
2. `squad`（s3）：能讀、寫 `wallets/s3`（寫要失敗）、`squads/s3`、`scores/s3`；讀 `wallets/s4`、`squads/s4`、`scores/s4` 都要失敗；改 `squads/s3` 成功、改 `squads/s4` 失敗。
3. `shop`：`wallets` 的 `coins` 用 `increment(-5)` 成功；`increment` 到負數失敗；改 `bagCap` 失敗。
3a. `gate`：對有佔領者的據點啟動防護罩成功、同一次寫入把 `owner` 改成對方失敗；防護罩中取消成功。
4. 6 筆 `writeBatch` 同時更新 `wallets` 成功。
5. `gate`：改 `points/p3.owner` 成功；防護罩啟用中改 owner 失敗；啟動防護罩時 `shieldMs` 填 20 分鐘以外的值、或 `shieldStartedAt` 填自己的時間（不是伺服器時間）失敗。
6. 開封盤：用沒登入的瀏覽器重新讀 `points`，應該失敗；用 `gate` 帳號仍可讀。
7. `secretCards`：沒登入、`squad`、`shop` 讀取皆失敗；`gate` 在未封盤時失敗、封盤時成功；`admin` 都成功。
8. `debuffs`：`endsAt` 填錯分鐘數失敗；`apt` 填正確 15 分鐘成功。
9. `log`：`t` 填非伺服器時間失敗；`gate` 嘗試刪除失敗；`admin` 刪除成功。
10. `inventory`：`shop` 把 `count` 加 1 成功、減到 -1 失敗；`gate` 減 1 成功、加 1 失敗、一次減 2 失敗；`squad`（s1）讀 `s1_apt` 成功、讀 `s2_apt` 失敗；文件 id 與 `squadId_card` 不符失敗。
11. `cardUses`：`gate` 建立成功（`t` 為伺服器時間、`by` 為自己）；`t` 填自己的時間失敗；`squad` 讀取與建立都失敗；任何人更新失敗；只有 `admin` 能刪除。
12. `danmaku`：沒登入建立失敗；登入帳號建立成功；`role` 填 `admin` 但實際是 `squad` 失敗；文字 41 字、空白、純空白失敗；`t` 非伺服器時間失敗；更新失敗；只有 `admin` 能刪除。
13. 重置：`admin` 能寫入 `points`、`wallets`、`squads`、`game/*` 的初始值，並刪除 `log`、`flags`、`eventsFired`、`debuffs`、`scores`、`secretCards`、`inventory`、`cardUses`、`danmaku`；`gate`、`shop` 刪除這些都失敗。

## 7. 前端對應（已完成）

1. 登入與身分（`users`），依身分顯示不同操作面板。
2. 關卡名稱與地點讀自 `stages`，加 admin 編輯畫面。
3. 據點戰況：封盤、防護罩、八方來踩、Log 與 Undo。
4. 小隊關卡：小隊自己回報位置、Debuff 倒數、小隊卡牌檢視（持有／使用紀錄）。
5. 商店記帳面板：合唱幣、技能卡、兩個一鍵功能。
6. 全域倒數、事件提醒、計數器觸發。
7. 彈幕跑馬燈、整個遊戲重置、戰況動態固定高度（約 8 行，超過可捲動）。
