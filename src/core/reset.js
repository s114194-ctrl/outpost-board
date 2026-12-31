import { POINTS } from "../data/points.js";
import { SQUADS } from "../data/squads.js";

/** 重置時要整批刪掉的集合（遊戲過程產生的紀錄）。 */
export const RESET_DELETE_COLLECTIONS = [
  "log",
  "flags",
  "eventsFired",
  "debuffs",
  "scores",
  "secretCards",
  "inventory",
  "cardUses",
  "danmaku",
];

export const chunk = (arr, size) => {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
};

const set = (col, id, data) => ({ type: "set", col, id, data, merge: false });
const del = (col, id) => ({ type: "del", col, id });

/**
 * 算出重置要做哪些寫入。純函式，不碰資料庫。
 * 保留：users（帳號身分）、stages（關卡名稱與地點）、config/names（隊名）、
 *      背包上限 bagCap、倒數總時長、一萬伏特目標張數。
 * @param {{ids: Record<string,string[]>, now:number, wallets?:object, counters?:object, clock?:object}} input
 * @returns {{writes: object[], deletes: object[]}} writes 是少量的初始值寫入，deletes 是要刪除的文件
 */
export function planReset({ ids, now, wallets = {}, counters = {}, clock = null }) {
  const writes = [
    ...POINTS.map((p) => set("points", p.id, { owner: "", t: now, by: "reset" })),
    ...SQUADS.map((s) => set("squads", s.id, { stage: 0 })),
    ...SQUADS.map((s) =>
      set("wallets", s.id, { coins: 0, bagUsed: 0, bagCap: Number(wallets[s.id]?.bagCap) || 5, t: now })
    ),
    set("game", "counters", { cardsSold: 0, voltOwned: 0, voltTarget: Number(counters.voltTarget) || 9, t: now }),
    set("game", "clock", { startedAt: null, durationMs: Number(clock?.durationMs) || 9000000, paused: false, t: now }),
    set("game", "broadcast", { text: "", t: now }),
    set("game", "mode", { sealed: false, tense: false, t: now }),
  ];
  const deletes = RESET_DELETE_COLLECTIONS.flatMap((col) => (ids[col] || []).map((id) => del(col, id)));
  return { writes, deletes };
}
