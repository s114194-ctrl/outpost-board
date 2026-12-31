export const COINS_MAX = 1000000;

/**
 * 加減一個數值並檢查範圍。回傳 { ok, value, reason }。
 * 前端先擋一次並顯示訊息；資料庫規則還會再擋一次（0 ~ 上限），避免多人同時操作時漏網。
 * @param {number} current 目前數值
 * @param {number} delta 要增減的量（負數是扣款）
 * @param {{min?:number, max?:number, name?:string}} opts
 */
export function applyDelta(current, delta, { min = 0, max = Infinity, name = "餘額" } = {}) {
  if (!Number.isFinite(current) || !Number.isFinite(delta)) return { ok: false, value: current, reason: "數字不正確" };
  const next = current + delta;
  if (next < min) return { ok: false, value: current, reason: name === "餘額" ? "餘額不足" : `${name}不能小於 ${min}` };
  if (next > max) return { ok: false, value: current, reason: `${name}不能超過 ${max}` };
  return { ok: true, value: next, reason: "" };
}
