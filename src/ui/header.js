import { h } from "./dom.js";
import { countdown } from "./countdown.js";
import { endsAt } from "../core/time.js";
import { dueReminders, isRestored, DEPRESSION_TARGET, DEPRESSION_CLOSED_MS } from "../core/events.js";

const $ = (id) => document.getElementById(id);

/** 頁首：全域倒數、總召廣播、事件橫幅、總召的時間提醒。 */
export function renderHeader({ state, caps, actions, now }) {
  const root = $("hdr");
  root.replaceChildren();
  const { clock, broadcast, flags, counters, mode } = state;

  // 全域倒數
  if (clock?.startedAt) {
    const end = endsAt(clock.startedAt, clock.durationMs);
    root.append(h("div", { class: "clockbar" }, "遊戲剩餘時間　", countdown(end, "時間到")));
  }

  // 廣播
  if (broadcast?.text) root.append(h("div", { class: "banner broadcast" }, h("strong", {}, "廣播　"), broadcast.text));

  // 經濟大蕭條：捐贈達標＝商店復興成功，歇業倒數立刻消失，改顯示「商店已復業」
  const dep = flags.depression;
  if (dep) {
    const donated = dep.donated || 0;
    const restored = isRestored(dep);
    const pct = Math.min(100, Math.round((donated / DEPRESSION_TARGET) * 100));
    const bar = h("div", { class: "progress", role: "img", "aria-label": `復業捐贈 ${donated} / ${DEPRESSION_TARGET}` }, h("span", { style: `width:${pct}%` }));
    root.append(
      h(
        "div",
        { class: "banner depression" + (restored ? " restored" : "") },
        h("strong", {}, restored ? "商店已復業　" : "經濟大蕭條　"),
        restored ? "捐贈達標，商店復興成功！" : ["商店歇業倒數 ", countdown(endsAt(dep.startedAt, DEPRESSION_CLOSED_MS), "歇業中")],
        h("div", { class: "donate-line" }, `復業捐贈 $${donated} / $${DEPRESSION_TARGET}`),
        bar,
        caps.useShop && !restored
          ? h(
              "div",
              { class: "btns row-gap" },
              [100, 500, 1000].map((n) => h("button", { onclick: () => actions.adjustDonation(n) }, `+${n}`)),
              h("button", { disabled: donated < 100, onclick: () => actions.adjustDonation(-100) }, "-100")
            )
          : null
      )
    );
  }
  if (flags.knowledge) {
    root.append(h("div", { class: "banner knowledge" }, h("strong", {}, "知識大考驗　"), "7 個據點已全部被佔領，觸發知識大考驗！"));
  }

  // 總召才看得到的時間提醒
  if (caps.isAdmin) {
    dueReminders({ startedAt: clock?.startedAt, durationMs: clock?.durationMs, now, fired: state.eventsFired }).forEach((r) => {
      root.append(
        h(
          "div",
          { class: "banner reminder" },
          h("strong", {}, `提醒：${r.title}　`),
          r.hint,
          h(
            "div",
            { class: "btns row-gap" },
            h("button", { onclick: () => actions.ackReminder(r.id, `${r.title}！`) }, "廣播並標記已處理"),
            h("button", { onclick: () => actions.ackReminder(r.id) }, "只標記已處理"),
            r.id === "t15" && !mode.tense ? h("button", { onclick: () => actions.setMode({ tense: true }) }, "開啟緊張配色") : null
          )
        )
      );
    });
  }
}
