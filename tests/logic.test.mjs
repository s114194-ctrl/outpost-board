import test from "node:test";
import assert from "node:assert/strict";
import { formatClock, parseBestTime, formatBest, endsAt, isActive } from "../src/core/time.js";
import { dueReminders, shouldFireDepression, shouldFireKnowledge } from "../src/core/events.js";
import { capabilities, hiddenBySeal } from "../src/core/permissions.js";

test("formatClock", () => {
  assert.equal(formatClock(65000), "01:05");
  assert.equal(formatClock(3725000), "1:02:05");
  assert.equal(formatClock(-5), "00:00");
});

test("parseBestTime", () => {
  assert.equal(parseBestTime("83"), 83000);
  assert.equal(parseBestTime("83.5"), 83500);
  assert.equal(parseBestTime("1:23"), 83000);
  assert.equal(parseBestTime("1:23.45"), 83450);
  assert.equal(parseBestTime("abc"), null);
  assert.equal(parseBestTime("1:75"), null);
  assert.equal(parseBestTime("0"), null);
});

test("formatBest", () => {
  assert.equal(formatBest(null), "—");
  assert.equal(formatBest(83000), "01:23");
  assert.equal(formatBest(83450), "01:23.45");
});

test("防護罩／冷卻：開始時間 + 時長", () => {
  assert.equal(endsAt(1000, 500), 1500);
  assert.equal(endsAt(null, 500), 0);
  assert.equal(isActive(1000, 500, 1400), true);
  assert.equal(isActive(1000, 500, 1500), false);
  assert.equal(isActive(null, 500, 1400), false);
});

const MIN = 60000;
test("時間提醒：70 / 110 分鐘與最後 15 分鐘", () => {
  const base = { startedAt: 0, durationMs: 150 * MIN };
  const ids = (min, fired = {}) => dueReminders({ ...base, now: min * MIN, fired }).map((r) => r.id);
  assert.deepEqual(ids(69), []);
  assert.deepEqual(ids(70), ["t70"]);
  assert.deepEqual(ids(111), ["t70", "t110"]);
  assert.deepEqual(ids(111, { t70: true }), ["t110"]);
  assert.deepEqual(ids(136), ["t70", "t110", "t15"]);
  assert.deepEqual(ids(151), []); // 結束後不再提醒
  assert.deepEqual(dueReminders({ startedAt: null, durationMs: 1, now: 5, fired: {} }), []);
});

test("計數器觸發", () => {
  assert.equal(shouldFireDepression({ cardsSold: 14 }, {}), false);
  assert.equal(shouldFireDepression({ cardsSold: 15 }, {}), true);
  assert.equal(shouldFireDepression({ cardsSold: 20 }, { depression: {} }), false);
  assert.equal(shouldFireKnowledge(["r", "b", "r", "r", "b", "b", "r"], {}), true);
  assert.equal(shouldFireKnowledge(["r", "b", "", "r", "b", "b", "r"], {}), false);
  assert.equal(shouldFireKnowledge(["r", "b", "r", "r", "b", "b", "r"], { knowledge: {} }), false);
});

test("權限", () => {
  assert.equal(capabilities("squad").isStaff, false);
  assert.equal(capabilities("squad").editPoints, false);
  assert.equal(capabilities("gate").editPoints, true);
  assert.equal(capabilities("gate").useShop, false);
  assert.equal(capabilities("shop").useShop, true);
  assert.equal(capabilities("shop").moveSquads, false);
  assert.equal(capabilities("gate", { sealed: false }).seeSecret, false);
  assert.equal(capabilities("gate", { sealed: true }).seeSecret, true);
  assert.equal(capabilities("shop", { sealed: true }).seeSecret, false);
  assert.equal(capabilities("admin").seeSecret, true);
});

test("封盤：一般人看不到，工作人員看得到", () => {
  assert.equal(hiddenBySeal("", true), true);
  assert.equal(hiddenBySeal("squad", true), true);
  assert.equal(hiddenBySeal("gate", true), false);
  assert.equal(hiddenBySeal("squad", false), false);
});

import { isLocalHost } from "../src/services/env.js";
test("示範模式只允許在本機", () => {
  assert.equal(isLocalHost("localhost"), true);
  assert.equal(isLocalHost("127.0.0.1"), true);
  assert.equal(isLocalHost(""), true);
  assert.equal(isLocalHost("my-site.vercel.app"), false);
  assert.equal(isLocalHost("evil-localhost.com"), false);
});

import { applyDelta } from "../src/core/wallet.js";
import { isRestored } from "../src/core/events.js";

test("錢包：餘額不可小於 0", () => {
  assert.equal(applyDelta(10, -10).ok, true);
  assert.equal(applyDelta(10, -10).value, 0);
  const r = applyDelta(5, -6);
  assert.equal(r.ok, false);
  assert.equal(r.reason, "餘額不足");
  assert.equal(r.value, 5); // 失敗時不變
  assert.equal(applyDelta(0, -1).ok, false);
});

test("錢包：上限與壞資料", () => {
  assert.equal(applyDelta(1000000, 1, { max: 1000000 }).ok, false);
  assert.equal(applyDelta(4, 1, { max: 5, name: "背包" }).ok, true);
  assert.equal(applyDelta(5, 1, { max: 5, name: "背包" }).ok, false);
  assert.equal(applyDelta(undefined, 1).ok, false);
  assert.equal(applyDelta(1, NaN).ok, false);
});

test("商店復興：捐贈達 4000 才算成功", () => {
  assert.equal(isRestored(null), false);
  assert.equal(isRestored({ donated: 3999 }), false);
  assert.equal(isRestored({ donated: 4000 }), true);
  assert.equal(isRestored({ donated: 5200 }), true);
});
