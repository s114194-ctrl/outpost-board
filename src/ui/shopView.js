import { h } from "./dom.js";
import { SQUADS } from "../data/squads.js";
import { CARDS } from "../data/cards.js";
import { holdings, MAX_HOLD } from "../core/cards.js";
import { DEPRESSION_CARDS } from "../core/events.js";
import { applyDelta, COINS_MAX } from "../core/wallet.js";

const STEPS = [1, 5, 10];

/** 增減按鈕。會讓結果超出範圍的按鈕直接停用（例如餘額不夠扣）。 */
function stepper(label, onChange, check = () => true) {
  const btn = (n, text) => h("button", { disabled: !check(n), title: check(n) ? "" : "超出可調整範圍", onclick: () => onChange(n) }, text);
  return h(
    "div",
    { class: "stepper" },
    h("span", { class: "k" }, label),
    STEPS.slice().reverse().map((n) => btn(-n, `-${n}`)),
    STEPS.map((n) => btn(n, `+${n}`))
  );
}

/** 商店記帳：合唱幣、背包、技能卡售出、一萬伏特、各隊持有的卡牌。 */
export function renderShop(root, { state, actions, caps }) {
  root.replaceChildren();
  const c = state.counters;

  root.append(
    h(
      "section",
      { class: "card-block" },
      h("h2", {}, "技能卡售出"),
      h("div", { class: "big" }, `${c.cardsSold || 0} 張`, h("small", {}, `　滿 ${DEPRESSION_CARDS} 張觸發經濟大蕭條`)),
      stepper("張數", (d) => actions.adjustCounter("cardsSold", d), (d) => applyDelta(c.cardsSold || 0, d, { max: 999 }).ok),
      h("h2", {}, "「一萬伏特！」集卡"),
      h("div", { class: "big" }, `${c.voltOwned || 0} / ${c.voltTarget || 9}`),
      h("div", { class: "progress" }, h("span", { style: `width:${Math.min(100, Math.round(((c.voltOwned || 0) / (c.voltTarget || 9)) * 100))}%` })),
      stepper("張數", (d) => actions.adjustCounter("voltOwned", d), (d) => applyDelta(c.voltOwned || 0, d, { max: 999 }).ok)
    )
  );

  SQUADS.forEach((sq) => {
    const w = state.wallets[sq.id];
    const hold = holdings(state.inventory, sq.id, CARDS);
    root.append(
      h(
        "section",
        { class: `card-block team-${sq.team}` },
        h("h2", {}, `${sq.name}（${state.names[sq.team]}）`),
        w
          ? [
              h("div", { class: "big" }, `${w.coins} 合唱幣`),
              stepper("合唱幣", (d) => actions.adjustCoins(sq.id, d), (d) => applyDelta(w.coins, d, { max: COINS_MAX }).ok),
              h("div", { class: "w" }, `背包 ${w.bagUsed} / ${w.bagCap}`),
              stepper("背包", (d) => actions.adjustBag(sq.id, d), (d) => applyDelta(w.bagUsed, d, { max: w.bagCap, name: "背包" }).ok),
            ]
          : h("div", { class: "empty" }, "還沒有這隊的錢包。請總召到「總召」分頁按「初始化資料」。"),
        h("h3", {}, "持有卡牌"),
        h(
          "div",
          { class: "card-table" },
          hold.map((r) =>
            h(
              "div",
              { class: "card-row" },
              h("span", { class: "card-name" }, r.name),
              h("span", { class: "card-have" }, `持有 ${r.count}`),
              h(
                "span",
                { class: "card-act" },
                h("button", { disabled: r.count <= 0, "aria-label": `${sq.name} ${r.name} 減 1 張`, onclick: () => actions.adjustCard(sq.id, r.card, -1) }, "−"),
                h("button", { disabled: r.count >= MAX_HOLD, "aria-label": `${sq.name} ${r.name} 加 1 張`, onclick: () => actions.adjustCard(sq.id, r.card, 1) }, "+")
              )
            )
          )
        )
      )
    );
  });

  root.append(
    h(
      "section",
      { class: "card-block" },
      h("h2", {}, "一鍵功能"),
      h("div", { class: "btns" }, h("button", { disabled: true }, "錢坤大挪移"), h("button", { disabled: true }, "共產主義")),
      h("div", { class: "note-line" }, "這兩個功能的結算規則還沒確認，確認後會用一次寫入 6 隊的方式實作。")
    )
  );
}
