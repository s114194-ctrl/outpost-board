export const REMINDERS = [
  { id: "t70", title: "尋人啟事", hint: "開始後 70 分鐘，請廣播「尋人啟事」。", atMin: 70 },
  { id: "t110", title: "舒服雷", hint: "開始後 110 分鐘，提醒各隊有沒有帶「Just 避雷」。", atMin: 110 },
  {
    id: "t15",
    title: "名偵探柯南：沉默的 15 分鐘",
    hint: "倒數最後 15 分鐘，小人價格翻倍，可切換緊張配色。",
    lastMin: 15,
  },
];

/** 目前已到時間、但總召還沒確認的提醒。 */
export function dueReminders({ startedAt, durationMs, now, fired = {} }) {
  if (startedAt == null || !durationMs) return [];
  const elapsedMin = (now - startedAt) / 60000;
  const remainingMin = (startedAt + durationMs - now) / 60000;
  return REMINDERS.filter((r) => {
    if (fired[r.id]) return false;
    if (r.atMin !== undefined) return elapsedMin >= r.atMin && remainingMin > 0;
    return remainingMin <= r.lastMin && remainingMin > 0;
  });
}

export const DEPRESSION_CARDS = 15;
export const DEPRESSION_TARGET = 4000;
export const DEPRESSION_CLOSED_MS = 15 * 60 * 1000;

/** 技能卡售出滿 15 張，且還沒觸發過「經濟大蕭條」。 */
export const shouldFireDepression = (counters, flags) =>
  (counters?.cardsSold || 0) >= DEPRESSION_CARDS && !flags?.depression;

/** 7 個據點第一次全部被佔領，且還沒觸發過「知識大考驗」。 */
export const shouldFireKnowledge = (owners, flags) =>
  owners.length > 0 && owners.every((o) => o === "r" || o === "b") && !flags?.knowledge;

/** 復業捐贈達標＝商店復興成功，此時歇業倒數必須消失。 */
export const isRestored = (flag) => !!flag && (flag.donated || 0) >= DEPRESSION_TARGET;
