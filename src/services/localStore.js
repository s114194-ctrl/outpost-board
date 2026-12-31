import { isTs, isInc } from "./sentinels.js";

const KEY = "outpost-board-demo-v2";
const STAFF = ["admin", "shop", "gate"];

/**
 * 示範模式：沒有設定 Firebase 時使用，資料只存在這個瀏覽器。
 * 介面與 firebaseStore 相同，並且照 firestore.rules 的邏輯模擬「誰能讀、誰能寫」，
 * 還提供切換身分的下拉選單，方便一個人試玩所有身分。
 * 注意：這只是模擬，不能代替在 Firebase 模擬器測試真正的規則。
 */
export function createLocalStore() {
  let docs = {};
  let identity = { role: "admin", squadId: "" };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "null");
    if (saved) ({ docs, identity } = { docs: saved.docs || {}, identity: saved.identity || identity });
  } catch {}

  const watchers = new Set();
  const authListeners = [];
  const persist = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ docs, identity }));
    } catch {}
  };

  const sealed = () => docs.game?.mode?.sealed === true;
  const staff = () => STAFF.includes(identity.role);
  const uid = () => `demo-${identity.role}${identity.squadId}`;

  function canRead(col, id) {
    const r = identity.role;
    switch (col) {
      case "users": return r === "admin" || id === uid();
      case "points": case "log": return staff() || !sealed();
      case "wallets":
        if (r === "admin" || r === "shop") return true;
        return id !== null && r === "squad" && identity.squadId === id;
      case "secretCards": return r === "admin" || (r === "gate" && sealed());
      case "squads": case "scores":
        return staff() || (id !== null && r === "squad" && identity.squadId === id);
      case "cardUses": return staff();
      case "inventory":
        if (staff()) return true;
        return id !== null && r === "squad" && String(id).startsWith(identity.squadId + "_");
      case "eventsFired": return r === "admin";
      default: return true;
    }
  }

  function canWrite(col, id, type) {
    const mine = identity.role === "squad" && identity.squadId === id;
    const r = identity.role;
    switch (col) {
      case "users": case "stages": case "eventsFired": case "config": return r === "admin";
      case "points": return r === "admin" || r === "gate";
      case "squads": return r === "admin" || r === "gate" || mine;
      case "scores": return staff() || mine;
      case "wallets": return r === "admin" || r === "shop";
      case "secretCards": return r === "admin";
      case "debuffs":
        if (type === "del" && r === "squad") return id === `${identity.squadId}_zhengcheng`;
        return staff();
      case "inventory": return r === "admin" || r === "shop" || (r === "gate" && type !== "del");
      case "cardUses": return type === "del" ? r === "admin" : staff();
      case "danmaku": return type === "del" ? r === "admin" : r !== "visitor";
      case "log": return type === "del" ? r === "admin" : staff();
      case "flags": return staff();
      case "game": return id === "counters" ? r === "admin" || r === "shop" : r === "admin";
      default: return false;
    }
  }

  const deny = () => Object.assign(new Error("permission-denied"), { code: "permission-denied" });

  function resolve(data, existing = {}) {
    const out = {};
    for (const [k, v] of Object.entries(data)) {
      if (isTs(v)) out[k] = Date.now();
      else if (isInc(v)) out[k] = (Number(existing[k]) || 0) + v.__inc;
      else if (v && typeof v === "object" && !Array.isArray(v)) out[k] = resolve(v, existing[k] || {});
      else out[k] = v;
    }
    return out;
  }

  const isPlain = (v) => v && typeof v === "object" && !Array.isArray(v);
  function deepMerge(prev, next) {
    const out = { ...prev };
    for (const [k, v] of Object.entries(next)) out[k] = isPlain(v) && isPlain(prev[k]) ? deepMerge(prev[k], v) : v;
    return out;
  }

  function applyOp({ type, col, id, data, merge }) {
    if (!canWrite(col, id, type)) throw deny();
    docs[col] = docs[col] || {};
    if (type === "del") {
      delete docs[col][id];
    } else {
      const prev = docs[col][id] || {};
      docs[col][id] = merge ? deepMerge(prev, resolve(data, prev)) : resolve(data, prev);
    }
  }

  function snapshotOf(w) {
    if (w.kind === "doc") {
      if (!canRead(w.col, w.id)) return { denied: true };
      return { data: docs[w.col]?.[w.id] ? { ...docs[w.col][w.id] } : null };
    }
    if (!canRead(w.col, null)) return { denied: true };
    let map = { ...(docs[w.col] || {}) };
    if (w.opts?.orderBy) {
      const f = w.opts.orderBy;
      const sorted = Object.entries(map).sort((a, b) => (b[1][f] || 0) - (a[1][f] || 0));
      map = Object.fromEntries(sorted.slice(0, w.opts.limit || sorted.length));
    }
    return { data: map };
  }

  function notify() {
    persist();
    watchers.forEach((w) => {
      const r = snapshotOf(w);
      if (r.denied) w.err && w.err(deny());
      else w.cb(r.data);
    });
  }

  function addWatcher(w) {
    watchers.add(w);
    setTimeout(() => {
      if (!watchers.has(w)) return;
      const r = snapshotOf(w);
      if (r.denied) w.err && w.err(deny());
      else w.cb(r.data);
    }, 0);
    return () => watchers.delete(w);
  }

  const currentAuth = () => ({
    signedIn: identity.role !== "visitor",
    uid: uid(),
    email: identity.role === "visitor" ? "" : `示範：${identity.role}${identity.squadId ? " " + identity.squadId : ""}`,
    role: identity.role === "visitor" ? "" : identity.role,
    squadId: identity.squadId || "",
    supported: true,
    demo: true,
  });

  return {
    mode: "local",
    supportsAuth: true,
    watchCol: (col, cb, err, opts) => addWatcher({ kind: "col", col, cb, err, opts }),
    watchDoc: (col, id, cb, err) => addWatcher({ kind: "doc", col, id, cb, err }),
    async set(col, id, data, opts = {}) {
      applyOp({ type: "set", col, id, data, merge: !!opts.merge });
      notify();
    },
    async remove(col, id) {
      applyOp({ type: "del", col, id });
      notify();
    },
    async listIds(col) {
      return Object.keys(docs[col] || {});
    },
    async batch(ops) {
      const backup = JSON.stringify(docs);
      try {
        ops.forEach(applyOp);
      } catch (e) {
        docs = JSON.parse(backup);
        throw e;
      }
      notify();
    },
    onAuth(cb) {
      authListeners.push(cb);
      cb(currentAuth());
    },
    onError() {},
    setDemoIdentity(role, squadId = "") {
      identity = { role, squadId };
      persist();
      authListeners.forEach((cb) => cb(currentAuth()));
      notify();
    },
    demoIdentity: () => ({ ...identity }),
    async signInGoogle() {},
    async signInEmail() {},
    async signOut() {
      this.setDemoIdentity("visitor");
    },
  };
}
