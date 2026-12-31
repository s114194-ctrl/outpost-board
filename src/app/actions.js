import { state } from "./state.js";
import { serverTime as ts, increment } from "../services/sentinels.js";
import { POINTS } from "../data/points.js";
import { SQUADS } from "../data/squads.js";
import { DEFAULT_STAGES } from "../data/stages.js";
import { cardById } from "../data/cards.js";
import { invId, MAX_HOLD } from "../core/cards.js";
import { planReset, chunk, RESET_DELETE_COLLECTIONS } from "../core/reset.js";
import { cleanDanmaku, DANMAKU_COOLDOWN_MS } from "../core/danmaku.js";
import { isActive } from "../core/time.js";
import { applyDelta, COINS_MAX } from "../core/wallet.js";
import { stageList } from "../core/stages.js";
import {
  shouldFireDepression,
  shouldFireKnowledge,
} from "../core/events.js";

export const SHIELD_MS = 20 * 60 * 1000;
export const COOLDOWN_MS = 5 * 60 * 1000;

const teamName = (t) => (t === "r" ? state.names.r : t === "b" ? state.names.b : "");
const pointNo = (pid) => POINTS.findIndex((p) => p.id === pid) + 1;
const now = () => Date.now();

/**
 * 所有寫入都集中在這裡。每個動作回傳 Promise；失敗時丟出錯誤，
 * 由 run() 統一顯示「沒有權限」之類的訊息。
 */
export function createActions(store, { setStatus, refresh }) {
  const uid = () => state.auth.uid || "unknown";
  const tried = new Set();
  const set = (col, id, data, merge = true) => ({ type: "set", col, id, data, merge });
  const del = (col, id) => ({ type: "del", col, id });

  async function run(fn, okMsg, deniedMsg) {
    try {
      await fn();
      if (okMsg) setStatus(okMsg);
    } catch (e) {
      const denied = e && (e.code === "permission-denied" || /permission/i.test(e.message || ""));
      setStatus(denied ? deniedMsg || "沒有權限執行這個操作。請確認登入的身分。" : "操作失敗，請再試一次。");
      console.error(e);
    }
  }

  function logOp(text, team = "", undo = null) {
    const data = { t: ts(), actor: uid(), text, team, undone: false };
    if (undo) data.undo = undo;
    return set("log", crypto.randomUUID(), data, false);
  }

  const pointBase = () => ({ t: now(), by: uid() });
  const pointBefore = (pid) => {
    const p = state.points[pid] || {};
    return { owner: p.owner || "", bestTimeMs: p.bestTimeMs ?? null };
  };

  const debuffOp = (sid, cardId) => {
    const card = cardById(cardId);
    const data = { squadId: sid, card: cardId, startedAt: ts(), durationMs: card.minutes * 60000, t: now() };
    if (card.untilNextStage) data.untilNextStage = true;
    return set("debuffs", `${sid}_${cardId}`, data, false);
  };

  let lastDanmakuAt = 0;

  return {
    redraw: () => refresh(),
    say: (msg) => setStatus(msg),

    // ───────── 據點 ─────────
    setOwner: (pid, owner) =>
      run(() => {
        const n = pointNo(pid);
        const text = owner ? `${teamName(owner)}佔領 ${n} 號據點` : `${n} 號據點改為無人佔領`;
        return store.batch([
          set("points", pid, { owner, ...pointBase() }),
          logOp(text, owner, { col: "points", id: pid, before: pointBefore(pid) }),
        ]);
      }),

    // 開啟防護罩只寫防護罩欄位，不帶 owner：用 merge 寫入，原本的佔領隊伍原封不動。
    // 資料庫規則也會檢查（開啟防護罩的同時 owner 不可改變）。
    startShield: (pid) =>
      run(() => {
        if (!state.points[pid]?.owner) return setStatus("要先有隊伍佔領這個據點，才能啟動防護罩。");
        return store.batch([
          set("points", pid, { shieldStartedAt: ts(), shieldMs: SHIELD_MS, ...pointBase() }),
          logOp(`${pointNo(pid)} 號據點啟動 20 分鐘防護罩`, state.points[pid].owner),
        ]).then(() => setStatus("防護罩已啟動"));
      }),

    // 1) 取消防護罩：只清掉防護罩欄位，佔領隊伍不變
    cancelShield: (pid) =>
      run(() => {
        const d = state.points[pid];
        if (!d || d.shieldStartedAt == null || !isActive(d.shieldStartedAt, d.shieldMs || 0, now())) {
          return setStatus("這個據點目前沒有防護罩。");
        }
        return store.batch([
          set("points", pid, { shieldStartedAt: null, shieldMs: null, ...pointBase() }),
          logOp(`${pointNo(pid)} 號據點取消防護罩`, d.owner || ""),
        ]).then(() => setStatus("已取消防護罩"));
      }),

    registerBest: (pid, ms, team, label) =>
      run(
        () =>
          store.batch([
            set("points", pid, { owner: team, bestTimeMs: ms, ...pointBase() }),
            logOp(`${label}新紀錄 ${(ms / 1000).toFixed(2)} 秒（${teamName(team)}）`, team, {
              col: "points",
              id: pid,
              before: pointBefore(pid),
            }),
          ]),
        "已登記最佳時間"
      ),

    resetBest: (pid, label) =>
      run(
        () =>
          store.batch([
            set("points", pid, { owner: "", bestTimeMs: null, ...pointBase() }),
            logOp(`使用歸零膏：${label}紀錄清空，回到中立`, "", {
              col: "points",
              id: pid,
              before: pointBefore(pid),
            }),
          ]),
        "已歸零"
      ),

    failChallenge: (pid, label) =>
      run(
        () =>
          store.batch([
            set("points", pid, { cdStartedAt: ts(), cdMs: COOLDOWN_MS, ...pointBase() }),
            logOp(`${label}挑戰失敗，冷卻 5 分鐘`),
          ]),
        "已啟動 5 分鐘冷卻"
      ),

    undoLast: () =>
      run(async () => {
        const entries = Object.entries(state.log)
          .filter(([, e]) => e.undo && !e.undone)
          .sort((a, b) => b[1].t - a[1].t);
        if (!entries.length) return setStatus("沒有可以復原的動作。");
        const [id, entry] = entries[0];
        const { col, id: docId, before } = entry.undo;
        await store.batch([
          set(col, docId, { ...before, t: now(), by: uid() }),
          set("log", id, { undone: true }),
        ]);
        setStatus(`已復原：${entry.text}`);
      }),

    // ───────── 小隊 ─────────
    setSquadStage: (sid, stage) =>
      run(() => {
        const cur = state.squads[sid]?.stage || 0;
        if (cur === stage) return;
        const ops = [set("squads", sid, { stage, t: now() })];
        if (state.debuffs[`${sid}_zhengcheng`]) ops.push(del("debuffs", `${sid}_zhengcheng`));
        return store.batch(ops);
      }),

    // 同一張卡可以重複掛：再掛一次就是重新開始倒數
    applyDebuff: (sid, cardId) => run(() => store.batch([debuffOp(sid, cardId)])),

    clearDebuff: (sid, cardId) => run(() => store.remove("debuffs", `${sid}_${cardId}`)),

    // ───────── 小隊卡牌：持有數量與使用紀錄 ─────────
    // 持有：inventory/{小隊}_{卡牌} = { squadId, card, count, t }，同一張卡存的是數量，不會互相覆蓋。
    // 使用：每次使用新增一筆 cardUses/{亂數 id}，同一張卡用幾次就有幾筆，並自動把持有數量減 1。
    adjustCard: (sid, cardId, delta) =>
      run(() => {
        const cur = Number(state.inventory[invId(sid, cardId)]?.count) || 0;
        const r = applyDelta(cur, delta, { min: 0, max: MAX_HOLD, name: "卡牌" });
        if (!r.ok) return setStatus(`${r.reason}：目前持有 ${cur} 張。`);
        return store.set("inventory", invId(sid, cardId), { squadId: sid, card: cardId, count: increment(delta), t: now() }, { merge: true });
      }),

    /** 記錄某隊使用一張卡；target 有填就同時幫對方掛上這張卡的 Debuff。 */
    useCard: (sid, cardId, target = "") =>
      run(() => {
        const card = cardById(cardId);
        const squad = SQUADS.find((s) => s.id === sid);
        const have = Number(state.inventory[invId(sid, cardId)]?.count) || 0;
        if (!card || !squad) return;
        if (have <= 0) return setStatus(`${squad.name} 沒有「${card.name}」可以使用。`);
        const tgt = SQUADS.find((s) => s.id === target && s.id !== sid);
        const ops = [
          set("inventory", invId(sid, cardId), { squadId: sid, card: cardId, count: increment(-1), t: now() }),
          set("cardUses", crypto.randomUUID(), { squadId: sid, card: cardId, target: tgt ? tgt.id : "", t: ts(), by: uid() }, false),
          logOp(`${squad.name}使用「${card.name}」${tgt ? `，對象 ${tgt.name}` : ""}`, squad.team),
        ];
        if (tgt) ops.push(debuffOp(tgt.id, cardId));
        return store.batch(ops).then(() => setStatus(`已記錄：${squad.name}使用「${card.name}」`));
      }),

    toggleSecret: (sid) =>
      run(() =>
        state.secretCards[sid]
          ? store.remove("secretCards", sid)
          : store.set("secretCards", sid, { kind: "attacker", t: now() }, false)
      ),

    /** 小隊輔回報某一關的成績；同一關再回報會覆蓋。 */
    reportScore: (sid, stageId, value) =>
      run(() => {
        const v = String(value ?? "").trim().slice(0, 30);
        if (!v) return setStatus("請先輸入成績。");
        return store.set(
          "scores",
          sid,
          { byStage: { [stageId]: { value: v, t: now() } }, t: now() },
          { merge: true }
        ).then(() => setStatus("成績已回報"));
      }),

    // ───────── 商店 ─────────
    adjustCoins: (sid, delta) =>
      run(() => {
        const w = state.wallets[sid];
        if (!w) return setStatus("這隊還沒有錢包，請總召先按「初始化資料」。");
        const r = applyDelta(w.coins, delta, { min: 0, max: COINS_MAX });
        if (!r.ok) return setStatus(`${r.reason}：目前 ${w.coins} 合唱幣，無法${delta < 0 ? "扣" : "加"} ${Math.abs(delta)}。`);
        return store.set("wallets", sid, { coins: increment(delta), t: now() }, { merge: true });
      }, "", "餘額不足，或沒有權限執行這個操作。"),
    adjustBag: (sid, delta) =>
      run(() => {
        const w = state.wallets[sid];
        if (!w) return setStatus("這隊還沒有錢包，請總召先按「初始化資料」。");
        const r = applyDelta(w.bagUsed, delta, { min: 0, max: w.bagCap, name: "背包" });
        if (!r.ok) return setStatus(`${r.reason}：背包目前 ${w.bagUsed} / ${w.bagCap}。`);
        return store.set("wallets", sid, { bagUsed: increment(delta), t: now() }, { merge: true });
      }),
    setBagCap: (sid, cap) =>
      run(() => store.set("wallets", sid, { bagCap: cap, t: now() }, { merge: true })),
    adjustCounter: (key, delta) =>
      run(() => {
        const r = applyDelta(state.counters[key] || 0, delta, { min: 0, max: 999, name: "張數" });
        if (!r.ok) return setStatus(r.reason);
        return store.set("game", "counters", { [key]: increment(delta), t: now() }, { merge: true });
      }),
    setVoltTarget: (n) =>
      run(() => store.set("game", "counters", { voltTarget: n, t: now() }, { merge: true })),
    adjustDonation: (delta) =>
      run(() => {
        const r = applyDelta(state.flags.depression?.donated || 0, delta, { min: 0, name: "捐贈金額" });
        if (!r.ok) return setStatus(r.reason);
        return store.set("flags", "depression", { donated: increment(delta) }, { merge: true });
      }),

    // ───────── 總召 ─────────
    setMode: (patch) =>
      run(() =>
        store.set("game", "mode", { sealed: state.mode.sealed, tense: state.mode.tense, ...patch, t: now() }, { merge: true })
      ),
    startClock: (minutes) =>
      run(
        () => store.set("game", "clock", { startedAt: ts(), durationMs: minutes * 60000, paused: false, t: now() }),
        "倒數已開始"
      ),
    resetClock: () =>
      run(() => {
        const d = state.clock?.durationMs || 9000000;
        return store.set("game", "clock", { startedAt: null, durationMs: d, paused: false, t: now() });
      }),
    sendBroadcast: (text) => run(() => store.set("game", "broadcast", { text: text.slice(0, 200), t: now() }), "已廣播"),
    ackReminder: (id, broadcastText) =>
      run(async () => {
        const ops = [set("eventsFired", id, { t: now() }, false)];
        if (broadcastText) ops.push(set("game", "broadcast", { text: broadcastText.slice(0, 200), t: now() }, false));
        await store.batch(ops);
      }),
    saveStage: (id, patch) =>
      run(() => {
        const base = stageList(state.stages).find((s) => s.id === id);
        const data = { order: base.order, kind: base.kind, name: patch.name ?? base.name, note: patch.note ?? base.note };
        if (base.pointId) data.pointId = base.pointId;
        return store.set("stages", id, data, false);
      }, "已儲存"),
    renameTeam: (team, name) => run(() => store.set("config", "names", { [team]: name.slice(0, 12) }, { merge: true })),

    /** 第一次使用：把預設資料寫進資料庫。只補不存在的，不覆蓋已有資料。 */
    seed: () =>
      run(async () => {
        const ops = [];
        DEFAULT_STAGES.forEach((s) => {
          if (!state.stages[s.id]) {
            const { id, ...data } = s;
            ops.push(set("stages", id, data, false));
          }
        });
        SQUADS.forEach((s) => {
          if (!state.squads[s.id]) ops.push(set("squads", s.id, { stage: 0 }, false));
          if (!state.wallets[s.id]) ops.push(set("wallets", s.id, { coins: 0, bagUsed: 0, bagCap: 5, t: now() }, false));
        });
        POINTS.forEach((p) => {
          if (!state.points[p.id]) ops.push(set("points", p.id, { owner: "", ...pointBase() }, false));
        });
        ops.push(set("game", "mode", { sealed: false, tense: false, t: now() }, true));
        ops.push(set("game", "counters", { cardsSold: 0, voltOwned: 0, voltTarget: 9, t: now() }, true));
        if (!state.clock) ops.push(set("game", "clock", { startedAt: null, durationMs: 9000000, paused: false, t: now() }, false));
        ops.push(set("config", "names", { r: state.names.r, b: state.names.b }, false));
        await store.batch(ops);
        setStatus("初始化完成");
      }),

    // ───────── 彈幕 ─────────
    /** 所有登入的帳號都能發。前端先擋空白、超過 40 字與 3 秒內連發；規則在伺服器端再擋一次。 */
    sendDanmaku: async (raw) => {
      if (!state.auth.signedIn) {
        setStatus("請先登入再發彈幕。");
        return false;
      }
      const c = cleanDanmaku(raw);
      if (!c.ok) {
        setStatus(c.reason);
        return false;
      }
      if (now() - lastDanmakuAt < DANMAKU_COOLDOWN_MS) {
        setStatus("發太快了，請稍等幾秒。");
        return false;
      }
      lastDanmakuAt = now();
      try {
        await store.set(
          "danmaku",
          crypto.randomUUID(),
          { text: c.text, t: ts(), by: uid(), role: state.auth.role || "", squadId: state.auth.squadId || "" },
          false
        );
        return true;
      } catch (e) {
        lastDanmakuAt = 0;
        setStatus("彈幕送不出去，請確認已登入。");
        console.error(e);
        return false;
      }
    },

    clearDanmaku: () =>
      run(async () => {
        const ids = await store.listIds("danmaku");
        for (const part of chunk(ids, 400)) await store.batch(part.map((id) => del("danmaku", id)));
      }, "彈幕已清除"),

    // ───────── 整個遊戲重置（只有總召）─────────
    /**
     * 恢復到遊戲剛開始的樣子。保留：帳號身分、關卡名稱與地點、隊名、背包上限、倒數時長、一萬伏特目標。
     * 先寫入初始值，再分批刪除紀錄（Firestore 一個批次最多 500 筆）；中途失敗可以再按一次。
     */
    resetGame: () =>
      run(async () => {
        if (state.auth.role !== "admin") return setStatus("只有總召可以重置整個遊戲。");
        const ids = {};
        for (const col of RESET_DELETE_COLLECTIONS) ids[col] = await store.listIds(col);
        const { writes, deletes } = planReset({
          ids,
          now: now(),
          wallets: state.wallets,
          counters: state.counters,
          clock: state.clock,
        });
        await store.batch(writes);
        for (const part of chunk(deletes, 400)) await store.batch(part);
        tried.clear(); // 重置後，經濟大蕭條與知識大考驗可以再觸發
        setStatus("遊戲已重置，所有紀錄都清空了。");
      }, "", "只有總召可以重置整個遊戲。"),

    // ───────── 自動觸發（工作人員的頁面偵測到條件就建立一次性旗標）─────────
    autoTriggers() {
      if (!["admin", "shop", "gate"].includes(state.auth.role)) return;
      const L = state.loaded;
      if (L["game/counters"] && L.flags && !tried.has("depression") && shouldFireDepression(state.counters, state.flags)) {
        tried.add("depression");
        store
          .set("flags", "depression", { firedAt: ts(), startedAt: ts(), donated: 0 }, false)
          .catch(() => {});
      }
      if (L.points && L.flags) {
        const owners = POINTS.map((p) => state.points[p.id]?.owner || "");
        if (!tried.has("knowledge") && shouldFireKnowledge(owners, state.flags)) {
          tried.add("knowledge");
          store.set("flags", "knowledge", { firedAt: ts() }, false).catch(() => {});
        }
      }
    },
  };
}

export { isActive };
