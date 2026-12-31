import { DEFAULT_NAMES } from "../data/points.js";

/** 全站唯一的狀態物件。各集合都是 { 文件id: 資料 } 的形狀。 */
export const state = {
  // 身分
  auth: { signedIn: false, role: "", squadId: "", uid: "", email: "", supported: false },
  // 公開資料
  stages: {},
  squads: {},
  debuffs: {},
  flags: {},
  points: {},
  log: {},
  mode: { sealed: false, tense: false },
  clock: null,
  broadcast: null,
  counters: { cardsSold: 0, voltOwned: 0, voltTarget: 9 },
  names: { ...DEFAULT_NAMES },
  // 依身分才讀得到
  inventory: {},
  cardUses: {},
  danmaku: {},
  wallets: {},
  secretCards: {},
  eventsFired: {},
  scores: {},
  // 畫面
  selectedId: "p1",
  loaded: {},
};
