import { h } from "./dom.js";
import { SQUADS } from "../data/squads.js";
import { senderLabel, DANMAKU_MAX } from "../core/danmaku.js";

const $ = (id) => document.getElementById(id);

const SPEED = 110; // 每秒移動幾個像素（所有彈幕同速，同一排不會互相追上）
const GAP = 56; // 同一排前後兩則彈幕之間的最小距離（像素）
const LANES = 2;
const MAX_WAIT_MS = 15000; // 排隊超過這麼久就略過，避免洗版時越積越多
const RECENT_MS = 30000; // 剛打開頁面時，只補播最近 30 秒內的彈幕

const laneFreeAt = Array(LANES).fill(0);
const seen = new Set();
let primed = false;

const reduceMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** 在跑馬燈區新增一則彈幕：從右邊滑進來、往左滑出，結束後自己移除。 */
function spawn(msg) {
  const track = $("dm-track");
  if (!track) return;
  const label = senderLabel(msg, SQUADS);
  const item = h("span", { class: "dm-item" }, label ? h("b", {}, `${label}：`) : null, msg.text);

  if (reduceMotion()) {
    item.classList.add("static"); // 不想看動態的人：固定顯示最新一則
    track.replaceChildren(item);
    return;
  }

  item.style.visibility = "hidden";
  track.append(item);
  const width = item.offsetWidth;
  const trackWidth = track.clientWidth;
  const now = Date.now();

  let lane = 0;
  for (let i = 1; i < LANES; i++) if (laneFreeAt[i] < laneFreeAt[lane]) lane = i;
  const start = Math.max(now, laneFreeAt[lane]);
  if (start - now > MAX_WAIT_MS) return item.remove();
  laneFreeAt[lane] = start + ((width + GAP) / SPEED) * 1000;

  item.style.setProperty("--lane", String(lane));
  item.style.visibility = "";
  const distance = trackWidth + width;
  const anim = item.animate(
    [{ transform: "translateX(0)" }, { transform: `translateX(${-distance}px)` }],
    { duration: (distance / SPEED) * 1000, delay: start - now, easing: "linear", fill: "both" }
  );
  anim.onfinish = () => item.remove();
}

/**
 * 每次畫面更新時呼叫：顯示還沒播過的新彈幕，並依登入狀態開關輸入框。
 * @param {{danmaku:object, loaded:object, auth:object}} state
 */
export function updateDanmaku(state) {
  const form = $("dm-form");
  if (form) {
    form.hidden = false;
    const ok = !!state.auth.signedIn;
    $("dm-input").disabled = !ok;
    form.querySelector("button").disabled = !ok;
    $("dm-input").placeholder = ok ? `發彈幕（最多 ${DANMAKU_MAX} 字）` : "登入後可以發彈幕";
  }
  if (!state.loaded.danmaku) return;

  const entries = Object.entries(state.danmaku).sort((a, b) => (a[1].t || 0) - (b[1].t || 0));
  const now = Date.now();
  entries.forEach(([id, m]) => {
    if (seen.has(id)) return;
    seen.add(id);
    if (document.hidden) return; // 分頁在背景時不播，避免回來後一次全部湧出
    if (!primed && now - (m.t || 0) > RECENT_MS) return;
    spawn(m);
  });
  primed = true;
}

/** 綁定輸入框送出。 */
export function initDanmaku(actions) {
  $("dm-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const input = $("dm-input");
    const ok = await actions.sendDanmaku(input.value);
    if (ok) input.value = "";
    input.focus();
  });
}
