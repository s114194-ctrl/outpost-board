import { state } from "./state.js";
import { DEFAULT_NAMES } from "../data/points.js";
import { STAFF_ROLES } from "../core/permissions.js";
import { CARDS } from "../data/cards.js";
import { invId } from "../core/cards.js";

/**
 * 依身分與封盤狀態決定要監聽哪些集合。
 * 身分或封盤改變時會整批重新訂閱：被規則擋下的集合直接不訂閱，
 * 避免一般人收到權限錯誤。
 */
export function createSubscriptions(store, onChange) {
  let unsubs = [];
  let lastSealed = false;

  const stop = () => {
    unsubs.forEach((u) => u());
    unsubs = [];
  };

  const col = (name, opts) =>
    unsubs.push(
      store.watchCol(
        name,
        (map) => {
          state[name] = map;
          state.loaded[name] = true;
          onChange();
        },
        () => {
          state[name] = {};
          state.loaded[name] = true;
          onChange();
        },
        opts
      )
    );

  const doc = (c, id, apply) =>
    unsubs.push(
      store.watchDoc(
        c,
        id,
        (data) => {
          apply(data);
          state.loaded[`${c}/${id}`] = true;
          onChange();
        },
        () => {
          apply(null);
          state.loaded[`${c}/${id}`] = true;
          onChange();
        }
      )
    );

  function start() {
    stop();
    state.loaded = {};
    const { role, squadId } = state.auth;
    const staff = STAFF_ROLES.includes(role);
    const sealed = state.mode.sealed;

    col("stages");
    col("debuffs");
    col("flags");
    col("danmaku", { orderBy: "t", limit: 30 }); // 彈幕：所有人都看得到
    doc("config", "names", (d) => (state.names = { ...DEFAULT_NAMES, ...(d || {}) }));
    doc("game", "clock", (d) => (state.clock = d));
    doc("game", "broadcast", (d) => (state.broadcast = d));
    doc("game", "counters", (d) => (state.counters = { cardsSold: 0, voltOwned: 0, voltTarget: 9, ...(d || {}) }));
    doc("game", "mode", (d) => {
      state.mode = { sealed: false, tense: false, ...(d || {}) };
      if (state.mode.sealed !== lastSealed) {
        lastSealed = state.mode.sealed;
        setTimeout(start, 0); // 封盤狀態變了：重新訂閱
      }
    });

    if (staff || !sealed) {
      col("points");
      col("log", { orderBy: "t", limit: 30 });
    } else {
      state.points = {};
      state.log = {};
    }
    if (staff) {
      col("squads");
      col("scores");
      col("inventory");
      col("cardUses", { orderBy: "t", limit: 500 });
    } else if (role === "squad" && squadId) {
      // 小隊只能看自己的位置與成績
      doc("squads", squadId, (d) => (state.squads = d ? { [squadId]: d } : {}));
      doc("scores", squadId, (d) => (state.scores = d ? { [squadId]: d } : {}));
      // 小隊只能讀自己的卡牌：一張卡一份文件，逐份訂閱
      state.inventory = {};
      CARDS.forEach((c) => {
        const key = invId(squadId, c.id);
        doc("inventory", key, (d) => (d ? (state.inventory[key] = d) : delete state.inventory[key]));
      });
    } else {
      state.squads = {};
      state.scores = {};
    }
    if (role === "admin") {
      col("wallets");
      col("secretCards");
      col("eventsFired");
    } else if (role === "shop") {
      col("wallets");
    } else if (role === "gate" && sealed) {
      col("secretCards");
    } else if (role === "squad" && squadId) {
      doc("wallets", squadId, (d) => (state.wallets = d ? { [squadId]: d } : {}));
    }
    if (role !== "admin") state.eventsFired = {};
    if (!(role === "admin" || (role === "gate" && sealed))) state.secretCards = {};
    if (!(role === "admin" || role === "shop" || role === "squad")) state.wallets = {};
    if (!staff) state.cardUses = {};
    if (!staff && role !== "squad") state.inventory = {};
  }

  return { start, stop };
}
