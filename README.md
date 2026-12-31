# 據點佔領戰況板

多據點佔領計分 + 小隊關卡追蹤 + 商店記帳。四種身分，即時同步。

## 資料夾結構

```
outpost-board/
├── index.html                  頁面骨架
├── css/style.css               樣式（含深色模式、緊張配色）
├── firestore.rules             資料庫安全規則（權限都在這裡強制執行）
├── firebase-config.example.js  設定範本（可進 git）
├── firebase-config.js          你的真實設定（不進 git，自行建立）
├── docs/FIRESTORE-DESIGN.md    資料結構、權限矩陣、規則檢查清單
├── src/
│   ├── main.js                 進入點：依身分畫出各分頁
│   ├── app/
│   │   ├── state.js            全站狀態
│   │   ├── subscriptions.js    依身分與封盤決定要監聽哪些資料
│   │   └── actions.js          所有寫入動作（佔領、防護罩、記帳…）
│   ├── core/                   純邏輯，沒有畫面也沒有資料庫，可單獨測試
│   │   ├── geometry.js  scoring.js   面積與計分規則
│   │   ├── time.js  events.js        倒數、時間提醒、計數器觸發
│   │   ├── stages.js  permissions.js 關卡合併、身分權限
│   │   ├── cards.js  reset.js        卡牌持有／使用統計、整個遊戲重置的計畫
│   │   ├── danmaku.js  wallet.js     彈幕文字檢查、餘額檢查
│   ├── data/
│   │   ├── points.js  map.js         據點座標（環狀順序）、底圖
│   │   ├── squads.js                 小隊名單與所屬大隊
│   │   ├── stages.js                 關卡「預設值」（實際名稱存在資料庫）
│   │   └── cards.js                  技能卡 Debuff
│   ├── ui/                     各分頁畫面、倒數、登入列
│   └── services/               store.js 選擇資料來源；firebaseStore / localStore
├── tests/                      npm test
└── scripts/                    提交前金鑰掃描
```

## 身分與權限

| 身分 | 能做什麼 |
|---|---|
| `admin` 總召 | 全部：封盤／開獎、倒數、廣播、暗牌、關卡名稱與地點、隊名、初始化、清除彈幕、**重置整個遊戲** |
| `shop` 商店 | 合唱幣、背包、技能卡售出、一萬伏特進度、增減各隊持有的卡牌、掛 Debuff |
| `gate` 關主 | 據點佔領、攻擊吧！防護罩、八方來踩、復原、小隊所在關卡、檢視各隊持有／已使用的卡牌並記錄使用、掛 Debuff；封盤時可看暗牌 |
| `squad` 小隊（小隊輔） | 只看得到**自己**：自己回報目前在哪一關、回報各關成績、看自己的 Debuff、合唱幣與背包；看不到其他小隊 |
| 訪客 | 唯讀公開資料（據點、關卡名稱、廣播）；看不到小隊位置；封盤時看不到地圖與比分 |

前端只是依身分顯示按鈕；真正的限制在 `firestore.rules`。

## 快速試玩（不用 Firebase）

```bash
npm start            # 或 python3 -m http.server 8080
# 開啟 http://localhost:8080
```

沒有 `firebase-config.js` 時進入**示範模式**：資料只存在你的瀏覽器，頁面上方有下拉選單可以切換成任何身分，一個人就能試完所有功能。示範模式會照規則的邏輯模擬誰能看、誰能改，但**不能代替**在 Firebase 模擬器測試真正的規則。

不能直接雙擊 `index.html`，頁面用了 ES modules，要透過本機伺服器開。

## 連上即時同步（Firebase）

1. 到 Firebase 控制台建立專案，新增 Web 應用程式。
2. **Authentication** 開啟兩種登入：**Google**（工作人員）和 **電子郵件／密碼**（小隊）。
3. 建立 **Firestore**，把 `firestore.rules` 的內容貼到「規則」並發布。
4. 複製設定檔並填入你的值：`cp firebase-config.example.js firebase-config.js`
5. 建立帳號與身分：
   - 工作人員：用 Google 登入網頁一次，到 Authentication → 使用者 複製 uid。
   - 小隊：在 Authentication 手動新增 6 組 Email／密碼，各自複製 uid。
   - 到 Firestore 建立 `users/<uid>` 文件：
     - 總召：`role: "admin"`
     - 商店：`role: "shop"`；關主：`role: "gate"`
     - 小隊：`role: "squad"`，`squadId: "s1"`（s1～s6）
   - 第一位 admin 一定要手動建立；之後其他人也可以由總召在控制台加。
6. 用總召登入，到「總召」分頁按**初始化資料**（建立關卡、小隊、錢包、據點的預設資料，不會覆蓋已有資料）。
7. 部署到 Vercel：`firebase-config.js` 不在 git 裡，所以要靠環境變數在部署時產生。
   - 在 Vercel 專案 Settings → Environment Variables 填入 `FIREBASE_API_KEY`、`FIREBASE_AUTH_DOMAIN`、`FIREBASE_PROJECT_ID`、`FIREBASE_APP_ID`（值就是 Firebase 設定裡的四個欄位）。
   - Build Command 設為 `npm run build`，Output Directory 設為 `.`。
   - 並把正式網域加入 Firebase Authentication 的「授權網域」。
   - **正式網站缺少設定時會直接顯示錯誤，不會退回示範模式。** 示範模式可以自己切換成總召，只允許在 localhost 使用。

## 金鑰保護

| 保護 | 做法 |
|---|---|
| 設定檔不進 git | `firebase-config.js`、`.env`、`*.key`、服務帳戶 JSON 全部列在 `.gitignore` |
| 提交前攔截 | `npm run install-hooks` 後，每次 commit 會掃描並拒絕金鑰與設定檔 |
| 真正的存取控制 | `firestore.rules`：身分表、封盤、機密分開存放、伺服器時間計時 |

網頁前端的 Firebase `apiKey` 本來就會出現在瀏覽器裡，它是專案識別碼，不是密碼。保護資料靠的是安全規則。建議到 Google Cloud 控制台把這把金鑰的「應用程式限制」設成只允許你的網域。**絕對不能進 git 的是服務帳戶金鑰**，這個專案不需要它。

如果金鑰已經推上 GitHub：重新產生金鑰並加網域限制；只刪檔案沒用，git 歷史還在，必要時用 `git filter-repo` 清歷史或建新 repo。

## 測試

```bash
npm test
```

涵蓋計分規則、時間與倒數、時間提醒、計數器觸發、身分權限、關卡合併。

## 修改

- 關卡名稱與地點：總召後台直接改（存在資料庫）。`src/data/stages.js` 只是初始化用的預設值。
- 工作人員的「小隊關卡」頁預設只顯示一個大框框（每個關卡現在有哪些小隊）和成績回報清單；換關、技能卡、暗牌收在「小隊管理」裡。
- 新增或移動據點：改 `src/data/points.js`，陣列順序就是環狀順序。
- 小隊數量與歸屬：改 `src/data/squads.js`，並同步調整 `firestore.rules` 與建立對應的錢包。
- 技能卡與時長：改 `src/data/cards.js`，**同時**改 `firestore.rules` 的 `cardMs()`，規則會強制檢查時長。
- 卡牌沒有「每隊限用一次」的限制：同一隊可以持有同一張卡很多張（`inventory` 存數量），每次使用都新增一筆 `cardUses` 紀錄。
- 彈幕：所有登入的帳號都能發（40 字內、3 秒冷卻），頁面最上方的跑馬燈會即時顯示；字數上限改 `src/core/danmaku.js`，並同步改規則裡的 `isText(..., 40)`。
- 戰況動態的高度：`css/style.css` 的 `.log.compact`，預設約 8 行。
- 重置整個遊戲：總召分頁最下面，要輸入「重置」才會執行；保留與清空的清單在 `src/core/reset.js`。
