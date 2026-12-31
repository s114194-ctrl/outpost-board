export const DANMAKU_MAX = 40;
export const DANMAKU_COOLDOWN_MS = 3000;

const ROLE_LABEL = { admin: "總召", shop: "商店", gate: "關主" };

/** 整理並檢查彈幕文字：多個空白合成一個、去掉控制字元、不可空白、最多 40 字。 */
export function cleanDanmaku(raw) {
  const text = String(raw ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!text) return { ok: false, reason: "請先輸入文字。" };
  if ([...text].length > DANMAKU_MAX) return { ok: false, reason: `最多 ${DANMAKU_MAX} 個字。` };
  return { ok: true, text };
}

/** 發送者標籤：工作人員顯示身分，小隊顯示小隊名稱，其他人不加標籤。 */
export function senderLabel(msg, squads) {
  if (ROLE_LABEL[msg.role]) return ROLE_LABEL[msg.role];
  if (msg.role === "squad") return squads.find((s) => s.id === msg.squadId)?.name || "小隊";
  return "";
}
