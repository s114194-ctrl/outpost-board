import test from "node:test";
import assert from "node:assert/strict";
import { holdings, usesOf, holdingsText, invId } from "../src/core/cards.js";
import { planReset, chunk, RESET_DELETE_COLLECTIONS } from "../src/core/reset.js";
import { cleanDanmaku, senderLabel } from "../src/core/danmaku.js";
import { capabilities } from "../src/core/permissions.js";
import { CARDS } from "../src/data/cards.js";

test("同一張卡可以持有多張，沒有紀錄的算 0", () => {
  const inv = { [invId("s1", "apt")]: { count: 3 }, [invId("s1", "nobody")]: { count: 1 } };
  const h = holdings(inv, "s1");
  assert.equal(h.find((r) => r.card === "apt").count, 3);
  assert.equal(h.find((r) => r.card === "sanjiaomao").count, 0);
  assert.equal(holdings(inv, "s2").every((r) => r.count === 0), true);
  assert.equal(holdingsText(inv, "s1"), "APT ×3、諾巴迪的喉糖 ×1");
  assert.equal(holdingsText(inv, "s2"), "目前沒有卡牌");
});

test("同一張卡用多次：每次一筆，次數與明細都對", () => {
  const uses = {
    a: { squadId: "s1", card: "apt", target: "s4", t: 100 },
    b: { squadId: "s1", card: "apt", target: "", t: 300 },
    c: { squadId: "s1", card: "sixseven", target: "s5", t: 200 },
    d: { squadId: "s2", card: "apt", target: "", t: 400 },
  };
  const u = usesOf(uses, "s1");
  assert.equal(u.total, 3);
  assert.equal(u.counts.apt, 2);
  assert.equal(u.counts.sixseven, 1);
  assert.deepEqual(u.list.map((x) => x.id), ["b", "c", "a"]); // 最新的在前面
});

test("卡牌沒有「每隊限用一次」的設定", () => {
  assert.equal(CARDS.some((c) => "once" in c), false);
});

test("重置：保留設定、清掉紀錄，且每筆都帶完整欄位", () => {
  const ids = Object.fromEntries(RESET_DELETE_COLLECTIONS.map((c) => [c, [`${c}1`, `${c}2`]]));
  const { writes, deletes } = planReset({
    ids,
    now: 123,
    wallets: { s1: { bagCap: 8 } },
    counters: { voltTarget: 10 },
    clock: { durationMs: 6000000 },
  });
  const w = (col, id) => writes.find((x) => x.col === col && x.id === id).data;
  assert.equal(w("wallets", "s1").bagCap, 8);
  assert.equal(w("wallets", "s2").bagCap, 5);
  assert.equal(w("wallets", "s1").coins, 0);
  assert.equal(w("game", "counters").voltTarget, 10);
  assert.equal(w("game", "clock").durationMs, 6000000);
  assert.equal(w("game", "clock").startedAt, null);
  assert.equal(w("game", "mode").sealed, false);
  assert.equal(w("points", "p1").owner, "");
  assert.equal(w("squads", "s3").stage, 0);
  assert.equal(deletes.length, RESET_DELETE_COLLECTIONS.length * 2);
  // 不可動到身分、關卡、隊名
  const touched = new Set([...writes, ...deletes].map((x) => x.col));
  ["users", "stages", "config"].forEach((c) => assert.equal(touched.has(c), false));
  ["log", "danmaku", "cardUses", "inventory", "flags", "debuffs", "scores"].forEach((c) => assert.equal(touched.has(c), true));
});

test("chunk 分批不超過上限", () => {
  const parts = chunk(Array.from({ length: 1001 }, (_, i) => i), 400);
  assert.deepEqual(parts.map((p) => p.length), [400, 400, 201]);
});

test("彈幕：空白、過長會被擋，空白會整理", () => {
  assert.equal(cleanDanmaku("   ").ok, false);
  assert.equal(cleanDanmaku("").ok, false);
  assert.equal(cleanDanmaku(null).ok, false);
  assert.equal(cleanDanmaku("字".repeat(41)).ok, false);
  assert.equal(cleanDanmaku("字".repeat(40)).ok, true);
  assert.equal(cleanDanmaku("  加油   加油\n ").text, "加油 加油");
});

test("彈幕發送者標籤依身分，小隊顯示小隊名", () => {
  const squads = [{ id: "s2", name: "第 2 小隊" }];
  assert.equal(senderLabel({ role: "admin" }, squads), "總召");
  assert.equal(senderLabel({ role: "gate" }, squads), "關主");
  assert.equal(senderLabel({ role: "squad", squadId: "s2" }, squads), "第 2 小隊");
  assert.equal(senderLabel({ role: "" }, squads), "");
});

test("卡牌權限：關主可記錄使用但不能增減持有；商店可增減", () => {
  assert.equal(capabilities("gate").useCards, true);
  assert.equal(capabilities("gate").editCards, false);
  assert.equal(capabilities("shop").editCards, true);
  assert.equal(capabilities("squad").useCards, false);
  assert.equal(capabilities("").useCards, false);
});
