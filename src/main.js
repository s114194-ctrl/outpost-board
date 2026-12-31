import { POINTS } from "./data/points.js";
import { computeScores } from "./core/scoring.js";
import { capabilities, hiddenBySeal } from "./core/permissions.js";
import { stageList, stageOfPoint } from "./core/stages.js";
import { isActive } from "./core/time.js";
import { state } from "./app/state.js";
import { createSubscriptions } from "./app/subscriptions.js";
import { createActions } from "./app/actions.js";
import { createStore, NotConfiguredError } from "./services/store.js";
import { keepForm } from "./ui/dom.js";
import { renderMap } from "./ui/mapView.js";
import { renderScoreboard, bindRename } from "./ui/scoreboard.js";
import { renderPanel, renderLogArea } from "./ui/panel.js";
import { renderSquads } from "./ui/squadView.js";
import { renderShop } from "./ui/shopView.js";
import { renderAdmin } from "./ui/adminView.js";
import { renderHeader } from "./ui/header.js";
import { renderAuthBar, setStatus } from "./ui/authBar.js";
import { initTabs, setAllowedTabs } from "./ui/tabs.js";
import { startTicker, tickNow } from "./ui/countdown.js";
import { initDanmaku, updateDanmaku } from "./ui/danmaku.js";

const $ = (id) => document.getElementById(id);

let store = null;
let actions = null;
let subs = null;
let stale = false; // 有下拉選單開著時略過的畫面，等收起來再補畫

function guarded(root, draw) {
  if (!keepForm(root, draw)) stale = true;
}

function render() {
  if (!store || !actions) return;
  const now = Date.now();
  const { role } = state.auth;
  const sealed = state.mode.sealed;
  const caps = capabilities(role, { sealed });
  const stages = stageList(state.stages);

  document.documentElement.dataset.tense = state.mode.tense ? "1" : "";

  const tabs = ["territory", "squads"];
  if (caps.useShop) tabs.push("shop");
  if (caps.isAdmin) tabs.push("admin");
  const active = setAllowedTabs(tabs);

  renderAuthBar(store, state.auth, {
    signInGoogle: () => store.signInGoogle().catch(() => setStatus("登入失敗，請再試一次。")),
    signInEmail: (e, p) => store.signInEmail(e, p).catch(() => setStatus("帳號或密碼不對。")),
    signOut: () => store.signOut(),
  });
  guarded($("hdr"), () => renderHeader({ state, caps, actions, now }));

  const ctx = { state, stages, caps, actions, now };

  if (active === "territory") {
    const hidden = hiddenBySeal(role, sealed);
    $("sealed-msg").hidden = !hidden;
    $("territory-body").hidden = hidden;
    if (!hidden) renderTerritory(ctx);
  }
  if (active === "squads") guarded($("squads"), () => renderSquads($("squads"), ctx));
  if (active === "shop" && caps.useShop) guarded($("shop"), () => renderShop($("shop"), ctx));
  if (active === "admin" && caps.isAdmin) guarded($("admin"), () => renderAdmin($("admin"), ctx));

  if (state.loaded.stages && $("status").textContent === "連線中…") {
    setStatus(store.mode === "firebase" ? "已連線 · 更新會即時同步給所有人" : "示範模式 · 資料只存在這個瀏覽器（尚未設定 firebase-config.js）");
  }
  updateDanmaku(state);
  tickNow();
  actions.autoTriggers();
}

function renderTerritory({ state, stages, caps, now }) {
  const owners = POINTS.map((p) => state.points[p.id]?.owner || "");
  const scores = computeScores(POINTS, owners);
  const labels = {};
  const shielded = new Set();
  POINTS.forEach((p) => {
    const st = stageOfPoint(stages, p.id);
    if (st) labels[p.id] = st.name;
    const d = state.points[p.id];
    if (d && isActive(d.shieldStartedAt, d.shieldMs || 0, now)) shielded.add(p.id);
  });

  renderMap($("map"), { points: POINTS, owners, selectedId: state.selectedId, scores, labels, shielded });
  renderScoreboard({ names: state.names, scores });

  const index = POINTS.findIndex((p) => p.id === state.selectedId);
  const point = POINTS[index];
  guarded($("panel"), () =>
    renderPanel($("panel"), {
      point,
      index,
      stage: stageOfPoint(stages, point.id),
      data: state.points[point.id] || {},
      names: state.names,
      caps,
      actions,
      now,
      setStatus,
    })
  );
  renderLogArea({ log: state.log, caps, actions });
}

async function start() {
  initTabs();
  $("map").addEventListener("click", (e) => {
    const t = e.target.closest("[data-p]");
    if (t) {
      state.selectedId = t.dataset.p;
      render();
    }
  });
  bindRename((team) => {
    if (!state.auth.role || state.auth.role !== "admin") return setStatus("只有總召可以改隊名（到「總召」分頁）。");
    const v = prompt("陣營名稱", state.names[team]);
    if (v) actions.renameTeam(team, v.trim());
  });

  window.addEventListener("cd-expired", render);
  window.addEventListener("tab-changed", render);
  document.addEventListener("focusout", () =>
    setTimeout(() => {
      if (stale) {
        stale = false;
        render();
      }
    }, 0)
  );
  setInterval(render, 15000); // 讓時間提醒、倒數結束後的按鈕狀態保持最新
  startTicker();

  setStatus("連線中…");
  try {
    store = await createStore();
  } catch (e) {
    if (!(e instanceof NotConfiguredError)) throw e;
    document.querySelector("main").replaceChildren();
    const msg = document.createElement("p");
    msg.textContent = "網站尚未設定完成：缺少資料庫連線設定。請聯絡總召或網站管理員。";
    msg.style.padding = "24px 16px";
    document.querySelector("main").append(msg);
    return;
  }
  actions = createActions(store, { setStatus, refresh: render });
  initDanmaku(actions);
  subs = createSubscriptions(store, render);
  store.onError(() => setStatus("同步發生錯誤，請重新整理。"));
  store.onAuth((auth) => {
    state.auth = auth;
    subs.start();
    render();
  });
}

start();
