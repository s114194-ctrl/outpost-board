import { h } from "./dom.js";
import { formatClock } from "../core/time.js";

/** 倒數文字。每秒由 startTicker 更新，不需要整頁重畫。 */
export function countdown(endMs, done = "已結束") {
  return h("span", { class: "cd", dataset: { end: String(endMs), done } }, "");
}

function tick() {
  const now = Date.now();
  let expired = false;
  document.querySelectorAll(".cd").forEach((el) => {
    const left = Number(el.dataset.end) - now;
    const over = left <= 0;
    el.textContent = over ? el.dataset.done : formatClock(left);
    if (over && el.dataset.over !== "1") expired = true;
    el.dataset.over = over ? "1" : "0";
  });
  if (expired) window.dispatchEvent(new Event("cd-expired"));
}

export function startTicker() {
  tick();
  return setInterval(tick, 1000);
}
export const tickNow = tick;
