import { h, put } from "./dom.js";
import { countdown } from "./countdown.js";
import { endsAt, isActive, parseBestTime, formatBest, clockLabel } from "../core/time.js";

const $ = (id) => document.getElementById(id);

const ownerLabel = (o, names) => (o === "r" ? names.r : o === "b" ? names.b : "無人佔領");

/**
 * 據點操作面板：佔領、「攻擊吧！」防護罩，以及八方來踩的專屬欄位。
 * @param {object} v { point, index, stage, data, names, caps, actions, now }
 */
export function renderPanel(root, v) {
  const { point, index, stage, data = {}, names, caps, actions, now } = v;
  const label = stage?.name || point.name;
  const owner = data.owner || "";
  const shieldOn = isActive(data.shieldStartedAt, data.shieldMs || 0, now);
  const cooldownOn = isActive(data.cdStartedAt, data.cdMs || 0, now);
  const locked = shieldOn && !caps.isAdmin; // 防護罩中，除了總召都不能換陣營

  root.replaceChildren();
  put(root, h("div", { class: "t" }, `據點 ${index + 1}：${label}`));
  if (stage?.note) root.append(h("div", { class: "note-line" }, `地點：${stage.note}`));
  put(root, h("div", { class: "w" }, `目前：${ownerLabel(owner, names)}`));

  if (shieldOn) {
    put(root, 
      h("div", { class: "badge shield" }, "防護罩中，不可挑戰　剩 ", countdown(endsAt(data.shieldStartedAt, data.shieldMs)))
    );
  }

  if (!caps.editPoints) return;

  put(root, 
    h(
      "div",
      { class: "btns" },
      ["r", "b"].map((t) =>
        h(
          "button",
          { class: owner === t ? t : "", disabled: locked, onclick: () => actions.setOwner(point.id, t) },
          names[t]
        )
      ),
      h("button", { disabled: locked, onclick: () => actions.setOwner(point.id, "") }, "清空")
    ),
    h(
      "div",
      { class: "btns row-gap" },
      h(
        "button",
        {
          class: "accent",
          disabled: shieldOn || !owner,
          title: owner ? "" : "要先有人佔領才能啟動防護罩",
          onclick: () => actions.startShield(point.id),
        },
        "攻擊吧！啟動 20 分鐘防護罩"
      ),
      shieldOn ? h("button", { class: "danger", onclick: () => actions.cancelShield(point.id) }, "取消防護罩") : null
    )
  );

  if (point.special === "bestTime") renderBestTime(root, v, { cooldownOn });
}

function renderBestTime(root, v, { cooldownOn }) {
  const { point, stage, data = {}, names, actions } = v;
  const label = stage?.name || point.name;
  const best = data.bestTimeMs ?? null;

  const box = h("div", { class: "special" });
  put(box, 
    h("div", { class: "t" }, `${label}　最佳時間`),
    h("div", { class: "best" }, formatBest(best)),
    best != null && data.owner ? h("div", { class: "w" }, `保持者：${data.owner === "r" ? names.r : names.b}`) : null
  );
  if (cooldownOn) {
    put(box, 
      h("div", { class: "badge cool" }, "挑戰失敗冷卻中　剩 ", countdown(endsAt(data.cdStartedAt, data.cdMs)))
    );
  }
  put(box, 
    h(
      "div",
      { class: "best-form" },
      h("input", { id: "best-time", type: "text", inputmode: "decimal", placeholder: "時間，例如 83.5 或 1:23.5", "aria-label": "挑戰時間" }),
      h(
        "select",
        { id: "best-team", dataset: { keep: "1" }, "aria-label": "挑戰陣營" },
        h("option", { value: "r" }, names.r),
        h("option", { value: "b" }, names.b)
      ),
      h(
        "button",
        {
          disabled: cooldownOn,
          onclick: () => {
            const ms = parseBestTime($("best-time").value);
            if (ms == null) return v.setStatus("時間格式不對，請輸入秒數（83.5）或 分:秒（1:23.5）。");
            if (best != null && ms >= best) return v.setStatus(`沒有破紀錄：目前最佳是 ${formatBest(best)}。`);
            actions.registerBest(point.id, ms, $("best-team").value, label);
            $("best-time").value = "";
          },
        },
        "登記"
      )
    ),
    h(
      "div",
      { class: "btns row-gap" },
      h("button", { disabled: cooldownOn, onclick: () => actions.failChallenge(point.id, label) }, "挑戰失敗（冷卻 5 分鐘）"),
      h("button", { class: "danger", onclick: () => actions.resetBest(point.id, label) }, "歸零膏")
    )
  );
  put(root, box);
}

/** 復原按鈕與戰況動態。 */
export function renderLogArea({ log, caps, actions }) {
  const undo = $("undoRow");
  undo.replaceChildren();
  if (caps.editPoints) {
    const hasUndo = Object.values(log).some((e) => e.undo && !e.undone);
    undo.append(h("button", { class: "undo", disabled: !hasUndo, onclick: () => actions.undoLast() }, "復原上一步"));
  }

  const list = $("log");
  list.replaceChildren();
  Object.values(log)
    .sort((a, b) => b.t - a.t)
    .slice(0, 12)
    .forEach((e) =>
      list.append(
        h("li", { class: e.undone ? "undone" : "" }, h("time", {}, clockLabel(e.t)), " ", e.text, e.undone ? "（已復原）" : "")
      )
    );
  if (!list.children.length) list.append(h("li", { class: "empty" }, "還沒有動態"));
}
