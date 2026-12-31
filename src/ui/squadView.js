import { h, put } from "./dom.js";
import { countdown } from "./countdown.js";
import { SQUADS } from "../data/squads.js";
import { CARDS } from "../data/cards.js";
import { endsAt, isActive, clockLabel } from "../core/time.js";
import { stageName } from "../core/stages.js";
import { groupByStage, flattenScores } from "../core/board.js";
import { holdings, usesOf, holdingsText, MAX_HOLD } from "../core/cards.js";

const openTools = new Set();
let manageOpen = false;

function stagePicker(squad, cur, stages, actions, label = `${squad.name} 所在關卡`) {
  return h(
    "select",
    {
      id: `pick-${squad.id}`,
      class: "squad-pick",
      "aria-label": label,
      onchange: (e) => {
        e.target.blur();
        actions.setSquadStage(squad.id, Number(e.target.value));
      },
    },
    h("option", { value: "0", selected: cur === 0 }, "尚未出發"),
    stages.map((s, i) => {
      const n = i + 1;
      return h("option", { value: String(n), selected: n === cur }, s.name);
    })
  );
}

function debuffChips(squad, ctx) {
  const { state, caps, actions, now } = ctx;
  const chips = [];
  CARDS.forEach((card) => {
    const d = state.debuffs[`${squad.id}_${card.id}`];
    if (!d) return;
    const running = card.untilNextStage || isActive(d.startedAt, d.durationMs, now);
    if (!running) return;
    chips.push(
      h(
        "span",
        { class: "chip debuff" },
        card.name,
        " ",
        card.untilNextStage ? h("span", {}, "過下一關前") : countdown(endsAt(d.startedAt, d.durationMs), "結束"),
        caps.applyDebuff
          ? h("button", { class: "chip-x", "aria-label": `移除 ${card.name}`, onclick: () => actions.clearDebuff(squad.id, card.id) }, "×")
          : null
      )
    );
  });
  return chips.length ? h("div", { class: "chips" }, chips) : null;
}

function debuffControls(squad, ctx) {
  const { actions } = ctx;
  const sel = h(
    "select",
    { id: `card-${squad.id}`, dataset: { keep: "1" }, "aria-label": `幫 ${squad.name} 掛上狀態` },
    CARDS.map((c) => h("option", { value: c.id }, `${c.name}${c.minutes ? `（${c.minutes} 分鐘）` : "（過下一關前）"}`))
  );
  return h(
    "details",
    {
      class: "tools",
      open: openTools.has(squad.id),
      ontoggle: (e) => (e.target.open ? openTools.add(squad.id) : openTools.delete(squad.id)),
    },
    h("summary", {}, "直接掛上 Debuff"),
    h("div", { class: "btns row-gap" }, sel, h("button", { onclick: () => actions.applyDebuff(squad.id, sel.value) }, "掛上"))
  );
}

// ───────────── 工作人員：小隊卡牌檢視 ─────────────
let cardSquad = SQUADS[0].id;
let cardTarget = "";

function renderCardView(root, ctx) {
  const { state, caps, actions } = ctx;
  const squad = SQUADS.find((s) => s.id === cardSquad) || SQUADS[0];
  if (cardTarget === squad.id) cardTarget = "";
  const hold = holdings(state.inventory, squad.id);
  const used = usesOf(state.cardUses, squad.id);
  const total = hold.reduce((n, r) => n + r.count, 0);

  const pick = h(
    "select",
    {
      id: "cv-squad",
      dataset: { keep: "1" },
      "aria-label": "指定小隊",
      onchange: (e) => {
        cardSquad = e.target.value;
        e.target.blur();
        actions.redraw();
      },
    },
    SQUADS.map((s) => h("option", { value: s.id, selected: s.id === squad.id }, `${s.name}（${state.names[s.team]}）`))
  );
  const target = caps.useCards
    ? h(
        "select",
        { id: "cv-target", dataset: { keep: "1" }, "aria-label": "使用對象", onchange: (e) => (cardTarget = e.target.value) },
        h("option", { value: "" }, "只記錄，不掛 Debuff"),
        SQUADS.filter((s) => s.id !== squad.id).map((s) => h("option", { value: s.id, selected: s.id === cardTarget }, `對 ${s.name} 掛上`))
      )
    : null;

  const rows = hold.map((r) =>
    h(
      "div",
      { class: "card-row" },
      h("span", { class: "card-name" }, r.name),
      h("span", { class: "card-have" }, `持有 ${r.count}`),
      h("span", { class: "card-used" }, `已用 ${used.counts[r.card]}`),
      h(
        "span",
        { class: "card-act" },
        caps.useCards
          ? h(
              "button",
              {
                disabled: r.count <= 0,
                title: r.count <= 0 ? "沒有這張卡" : "",
                onclick: () => actions.useCard(squad.id, r.card, document.getElementById("cv-target")?.value || ""),
              },
              "記錄使用"
            )
          : null,
        caps.editCards
          ? [
              h("button", { disabled: r.count <= 0, "aria-label": `${r.name} 減 1 張`, onclick: () => actions.adjustCard(squad.id, r.card, -1) }, "−"),
              h("button", { disabled: r.count >= MAX_HOLD, "aria-label": `${r.name} 加 1 張`, onclick: () => actions.adjustCard(squad.id, r.card, 1) }, "+"),
            ]
          : null
      )
    )
  );

  const detail = used.list.length
    ? h(
        "ul",
        { class: "log compact" },
        used.list.slice(0, 100).map((u) => {
          const name = CARDS.find((c) => c.id === u.card)?.name || u.card;
          const tgt = SQUADS.find((s) => s.id === u.target);
          return h("li", {}, h("time", {}, clockLabel(u.t)), ` 使用「${name}」`, tgt ? ` → ${tgt.name}` : "");
        })
      )
    : h("div", { class: "empty" }, "這隊還沒有使用過卡牌");

  put(
    root,
    h(
      "section",
      { class: `card-block team-${squad.team}` },
      h("h2", {}, "小隊卡牌檢視"),
      h("div", { class: "best-form" }, pick, target),
      h("div", { class: "w" }, `${squad.name}目前持有 ${total} 張，已使用 ${used.total} 次`),
      h("div", { class: "card-table" }, rows),
      h("h3", {}, "使用紀錄"),
      detail
    )
  );
}

function manageCard(squad, ctx) {
  const { state, stages, caps, actions } = ctx;
  const cur = state.squads[squad.id]?.stage || 0;
  const card = h("div", { class: `squad team-${squad.team}` });
  put(
    card,
    h("div", { class: "squad-name" }, `${squad.name}（${state.names[squad.team]}）　${stageName(stages, cur)}`),
    debuffChips(squad, ctx),
    caps.seeSecret && state.secretCards[squad.id]
      ? h("div", { class: "badge secret" }, "暗牌「你是我的攻據人」：通關後據點直接算給對方陣營")
      : null,
    caps.moveSquads ? stagePicker(squad, cur, stages, actions) : null,
    caps.applyDebuff ? debuffControls(squad, ctx) : null,
    caps.isAdmin
      ? h(
          "button",
          { class: "secret-btn", onclick: () => actions.toggleSecret(squad.id) },
          state.secretCards[squad.id] ? "移除攻據人暗牌" : "設為攻據人暗牌"
        )
      : null
  );
  return card;
}

function renderStaff(root, ctx) {
  const { state, stages } = ctx;

  const rows = groupByStage(stages, state.squads, SQUADS).map((r) =>
    h(
      "div",
      { class: "board-row" + (r.n === 0 ? " idle" : "") },
      h("div", { class: "board-stage" }, r.n ? `${r.n}. ${r.name}` : r.name, r.note ? h("small", {}, r.note) : null),
      h(
        "div",
        { class: "board-who" },
        r.squads.length
          ? r.squads.map((sq) =>
              h("span", { class: `chip team-${sq.team}`, title: sq.t ? `最後回報 ${clockLabel(sq.t)}` : "" }, sq.name, sq.t ? h("small", { class: "when" }, clockLabel(sq.t)) : null)
            )
          : h("span", { class: "none" }, "—")
      )
    )
  );
  put(root, h("section", { class: "card-block board" }, h("h2", {}, "各關卡目前的小隊"), rows));

  const scores = flattenScores(state.scores, stages, SQUADS).slice(0, 30);
  put(
    root,
    h(
      "section",
      { class: "card-block" },
      h("h2", {}, "成績回報"),
      scores.length
        ? h(
            "ul",
            { class: "log" },
            scores.map((r) =>
              h("li", {}, h("time", {}, clockLabel(r.t)), " ", h("span", { class: `chip team-${r.team}` }, r.squadName), ` ${r.stageName}：${r.value}`)
            )
          )
        : h("div", { class: "empty" }, "還沒有小隊回報成績")
    )
  );

  renderCardView(root, ctx);

  const manage = h(
    "details",
    { class: "card-block manage", open: manageOpen, ontoggle: (e) => (manageOpen = e.target.open) },
    h("summary", {}, "小隊管理（更正位置、Debuff、暗牌）"),
    h("div", { class: "squads" }, ["r", "b"].map((team) =>
      h(
        "section",
        { class: `squad-col ${team}` },
        h("h2", { class: "squad-team" }, state.names[team]),
        SQUADS.filter((s) => s.team === team).map((s) => manageCard(s, ctx))
      )
    ))
  );
  root.append(manage);
}

// ───────────── 小隊輔：只看得到自己 ─────────────
let selectedScoreStage = "";

function renderOwn(root, ctx) {
  const { state, stages, actions } = ctx;
  const sid = state.auth.squadId;
  const squad = SQUADS.find((s) => s.id === sid);
  if (!squad) {
    put(root, h("div", { class: "empty" }, "這個帳號還沒有指定小隊，請聯絡總召。"));
    return;
  }
  const sq = state.squads[sid] || {};
  const cur = sq.stage || 0;
  const wallet = state.wallets[sid];

  const card = h("section", { class: `card-block team-${squad.team}` });
  put(
    card,
    h("h2", {}, `${squad.name}（${state.names[squad.team]}）`),
    h("div", { class: "squad-stage" + (cur === 0 ? " idle" : "") }, stageName(stages, cur)),
    cur && stages[cur - 1]?.note ? h("div", { class: "note-line" }, `地點：${stages[cur - 1].note}`) : null,
    sq.t ? h("div", { class: "prev" }, `最後回報：${clockLabel(sq.t)}`) : h("div", { class: "prev" }, "尚未回報位置"),
    debuffChips(squad, ctx),
    wallet ? h("div", { class: "wallet" }, `合唱幣 ${wallet.coins}　背包 ${wallet.bagUsed} / ${wallet.bagCap}`) : null,
    h("div", { class: "w" }, `我的卡牌：${holdingsText(state.inventory, sid)}`),
    h("h3", {}, "回報目前位置"),
    stagePicker(squad, cur, stages, actions, "回報目前所在關卡")
  );
  root.append(card);

  const mine = flattenScores(state.scores, stages, [squad]);
  const reportable = stages.filter((s) => s.id);
  const activeStage = selectedScoreStage || (cur ? stages[cur - 1]?.id : reportable[0]?.id) || "";
  const existing = state.scores[sid]?.byStage?.[activeStage];

  const form = h(
    "section",
    { class: "card-block" },
    h("h2", {}, "回報成績"),
    existing
      ? h("div", { class: "prev warn" }, `此關目前紀錄：${existing.value}（再送出會覆蓋）`)
      : h("div", { class: "note-line" }, "輸入成績後送出（例如 83.5 秒、勝、12 分）。"),
    h(
      "div",
      { class: "best-form" },
      h(
        "select",
        {
          id: "score-stage",
          dataset: { keep: "1" },
          "aria-label": "要回報的關卡",
          onchange: (e) => {
            selectedScoreStage = e.target.value;
            actions.redraw();
          },
        },
        stages.map((s) => h("option", { value: s.id, selected: s.id === activeStage }, s.name))
      ),
      h("input", { id: "score-value", type: "text", maxlength: "30", placeholder: existing ? `原紀錄：${existing.value}` : "成績", "aria-label": "成績" }),
      h(
        "button",
        {
          onclick: () => {
            const input = document.getElementById("score-value");
            actions.reportScore(sid, document.getElementById("score-stage").value, input.value);
            input.value = "";
          },
        },
        "送出"
      )
    ),
    mine.length
      ? h("ul", { class: "log" }, mine.map((r) => h("li", {}, h("time", {}, clockLabel(r.t)), ` ${r.stageName}：${r.value}`)))
      : null
  );
  root.append(form);
}

export function renderSquads(root, ctx) {
  root.replaceChildren();
  const role = ctx.state.auth.role;
  if (role === "squad") return renderOwn(root, ctx);
  if (ctx.caps.isStaff) return renderStaff(root, ctx);
  put(root, h("div", { class: "empty" }, "請先登入以查看小隊關卡。"));
}
