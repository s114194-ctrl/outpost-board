/** 與資料庫無關的特殊值，由各個 store 換成真正的伺服器時間或遞增。 */
export const serverTime = () => ({ __ts: true });
export const increment = (n) => ({ __inc: n });
export const isTs = (v) => v && v.__ts === true;
export const isInc = (v) => v && v.__inc !== undefined;
