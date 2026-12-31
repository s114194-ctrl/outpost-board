/** 毫秒 → "mm:ss"，超過一小時 → "h:mm:ss"。 */
export function formatClock(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** 開始時間 + 時長 = 結束時間（毫秒）。沒有開始時間回傳 0。 */
export const endsAt = (startedAt, durationMs) => (startedAt == null ? 0 : startedAt + durationMs);

export const isActive = (startedAt, durationMs, now) => endsAt(startedAt, durationMs) > now;

/**
 * 解析最佳時間輸入："83"、"83.5"、"1:23"、"1:23.45" → 毫秒；格式錯誤回傳 null。
 */
export function parseBestTime(text) {
  const t = String(text ?? "").trim();
  const m = /^(?:(\d{1,3}):)?(\d{1,4})(?:\.(\d{1,3}))?$/.exec(t);
  if (!m) return null;
  const minutes = m[1] ? Number(m[1]) : 0;
  const seconds = Number(m[2]);
  if (m[1] && seconds >= 60) return null;
  const frac = m[3] ? Number(m[3].padEnd(3, "0")) : 0;
  const ms = (minutes * 60 + seconds) * 1000 + frac;
  return ms > 0 && ms <= 3600000 ? ms : null;
}

/** 毫秒 → "mm:ss"（有小數秒時顯示 "mm:ss.xx"）。 */
export function formatBest(ms) {
  if (ms == null) return "—";
  const whole = Math.floor(ms / 1000);
  const mm = String(Math.floor(whole / 60)).padStart(2, "0");
  const ss = String(whole % 60).padStart(2, "0");
  const cs = Math.round((ms % 1000) / 10);
  return cs ? `${mm}:${ss}.${String(cs).padStart(2, "0")}` : `${mm}:${ss}`;
}

/** 時間戳 → "HH:MM"（本地時間）。 */
export function clockLabel(ms) {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}
