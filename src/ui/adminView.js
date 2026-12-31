import { h } from "./dom.js";
import { stageList } from "../core/stages.js";

const $ = (id) => document.getElementById(id);

/** 重置要先「展開確認」，並輸入「重置」才送出，避免誤觸。 */
let resetArmed = false;
const RESET_WORD = "重置";

/** 總召後台：封盤、倒數、廣播、關卡名稱與地點、隊名、初始化。 */
export function renderAdmin(root, { state, actions }) {
  root.replaceChildren();
  const { mode, clock, broadcast, counters } = state;

  root.append(
    h(
      "section",
      { class: "card-block" },
      h("h2", {}, "封盤／開獎"),
      h("div", { class: "w" }, mode.sealed ? "目前封盤中：一般人看不到地圖與真實比分，只會顯示「結算中」。" : "目前公開：所有人都看得到地圖與比分。"),
      h(
        "div",
        { class: "btns" },
        h("button", { class: mode.sealed ? "" : "danger", onclick: () => actions.setMode({ sealed: !mode.sealed }) }, mode.sealed ? "開獎（公開戰況）" : "封盤"),
        h("button", { onclick: () => actions.setMode({ tense: !mode.tense }) }, mode.tense ? "關閉緊張配色" : "開啟緊張配色")
      )
    ),
    h(
      "section",
      { class: "card-block" },
      h("h2", {}, "全域倒數"),
      h("div", { class: "w" }, clock?.startedAt ? "進行中" : "尚未開始"),
      h(
        "div",
        { class: "best-form" },
        h("input", { id: "clock-min", type: "number", min: "1", max: "480", value: String(Math.round((clock?.durationMs || 9000000) / 60000)), "aria-label": "總時長（分鐘）" }),
        h("span", { class: "k" }, "分鐘"),
        h("button", { onclick: () => actions.startClock(Math.max(1, Number($("clock-min").value) || 150)) }, "開始倒數"),
        h("button", { onclick: () => actions.resetClock() }, "重設")
      )
    ),
    h(
      "section",
      { class: "card-block" },
      h("h2", {}, "臨時任務廣播"),
      h("input", { id: "bc-text", type: "text", maxlength: "200", placeholder: "輸入要廣播給所有人的文字", value: "" }),
      h(
        "div",
        { class: "btns row-gap" },
        h("button", { onclick: () => $("bc-text").value.trim() && actions.sendBroadcast($("bc-text").value.trim()) }, "送出廣播"),
        h("button", { onclick: () => actions.sendBroadcast("") }, "清除廣播")
      ),
      broadcast?.text ? h("div", { class: "w" }, `目前：${broadcast.text}`) : null
    )
  );

  // 關卡名稱與地點備註
  const stageBlock = h("section", { class: "card-block" }, h("h2", {}, "關卡名稱與地點"));
  stageList(state.stages).forEach((s) => {
    stageBlock.append(
      h(
        "div",
        { class: "stage-edit" },
        h("span", { class: "k" }, `${s.order}${s.kind === "money" ? "（賺錢）" : ""}`),
        h("input", { id: `sn-${s.id}`, type: "text", maxlength: "20", value: s.name, "aria-label": `第 ${s.order} 關名稱` }),
        h("input", { id: `sl-${s.id}`, type: "text", maxlength: "60", value: s.note, placeholder: "地點備註", "aria-label": `第 ${s.order} 關地點` }),
        h(
          "button",
          { onclick: () => actions.saveStage(s.id, { name: $(`sn-${s.id}`).value.trim() || s.name, note: $(`sl-${s.id}`).value.trim() }) },
          "儲存"
        )
      )
    );
  });
  root.append(stageBlock);

  root.append(
    h(
      "section",
      { class: "card-block" },
      h("h2", {}, "隊名與設定"),
      h(
        "div",
        { class: "best-form" },
        h("input", { id: "nm-r", type: "text", maxlength: "12", value: state.names.r, "aria-label": "紅隊名稱" }),
        h("button", { onclick: () => actions.renameTeam("r", $("nm-r").value.trim() || state.names.r) }, "改紅隊名"),
        h("input", { id: "nm-b", type: "text", maxlength: "12", value: state.names.b, "aria-label": "藍隊名稱" }),
        h("button", { onclick: () => actions.renameTeam("b", $("nm-b").value.trim() || state.names.b) }, "改藍隊名")
      ),
      h(
        "div",
        { class: "best-form" },
        h("span", { class: "k" }, "一萬伏特目標張數"),
        h("input", { id: "volt-target", type: "number", min: "1", max: "99", value: String(counters.voltTarget || 9), "aria-label": "一萬伏特目標張數" }),
        h("button", { onclick: () => actions.setVoltTarget(Math.max(1, Number($("volt-target").value) || 9)) }, "儲存")
      ),
      h("div", { class: "note-line" }, "第一次使用請按「初始化資料」，會補上關卡、小隊、錢包與據點的預設資料（不會覆蓋已有資料）。"),
      h("button", { onclick: () => actions.seed() }, "初始化資料")
    ),
    h(
      "section",
      { class: "card-block" },
      h("h2", {}, "彈幕管理"),
      h("div", { class: "note-line" }, "有人洗版或亂講話時，可以一次清掉所有彈幕。"),
      h("button", { onclick: () => actions.clearDanmaku() }, "清除所有彈幕")
    ),
    renderReset(actions)
  );
}

function renderReset(actions) {
  const box = h(
    "section",
    { class: "card-block danger-zone" },
    h("h2", {}, "重置整個遊戲"),
    h(
      "div",
      { class: "w" },
      "會清空：據點佔領與防護罩、最佳時間、小隊位置與成績、合唱幣與背包、卡牌持有與使用紀錄、Debuff、暗牌、戰況動態、彈幕、倒數、廣播、封盤與事件旗標。"
    ),
    h("div", { class: "note-line" }, "不會動：帳號身分、關卡名稱與地點、隊名、背包上限、倒數總時長、一萬伏特目標張數。重置後無法復原。")
  );
  if (!resetArmed) {
    box.append(
      h("div", { class: "btns row-gap" }, h("button", { class: "danger", onclick: () => { resetArmed = true; actions.redraw(); } }, "重置整個遊戲…"))
    );
    return box;
  }
  box.append(
    h("div", { class: "w" }, `請輸入「${RESET_WORD}」兩個字，再按確認。`),
    h(
      "div",
      { class: "best-form" },
      h("input", { id: "reset-confirm", type: "text", maxlength: "4", autocomplete: "off", placeholder: RESET_WORD, "aria-label": "輸入重置確認" }),
      h(
        "button",
        {
          class: "danger",
          onclick: async () => {
            if ($("reset-confirm").value.trim() !== RESET_WORD) return actions.say(`要輸入「${RESET_WORD}」才能重置。`);
            resetArmed = false;
            await actions.resetGame();
            actions.redraw();
          },
        },
        "確認重置"
      ),
      h("button", { onclick: () => { resetArmed = false; actions.redraw(); } }, "取消")
    )
  );
  return box;
}
