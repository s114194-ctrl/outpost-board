import test from "node:test";
import assert from "node:assert/strict";
import { computeScores, analyzeTeam, formatPercent } from "../src/core/scoring.js";
import { polygonArea } from "../src/core/geometry.js";
import { POINTS } from "../src/data/points.js";

const none = () => POINTS.map(() => "");

test("面積：單位正方形為 1", () => {
  const sq = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }];
  assert.equal(polygonArea(sq), 1);
});

test("沒有人佔領時雙方都是 0", () => {
  const s = computeScores(POINTS, none());
  assert.equal(s.teams.r.area, 0);
  assert.equal(s.teams.b.area, 0);
});

test("全部由紅隊佔領時拿到 100%", () => {
  const s = computeScores(POINTS, POINTS.map(() => "r"));
  assert.ok(Math.abs(s.teams.r.ratio - 1) < 1e-9);
});

test("只有 2 個點只連一條線、沒有面積", () => {
  const o = none();
  o[0] = "r";
  o[1] = "r";
  const a = analyzeTeam(o, "r");
  assert.equal(a.links.length, 1);
  const s = computeScores(POINTS, o);
  assert.equal(s.teams.r.area, 0);
});

test("中間被對方據點隔開就斷線", () => {
  const o = none();
  o[0] = "r";
  o[1] = "b";
  o[2] = "r";
  const a = analyzeTeam(o, "r");
  // 1 和 3 之間有藍隊的 2，但另一側繞回去經過 4~7 沒有藍隊，所以仍然連一條線
  assert.equal(a.links.length, 1);
  assert.deepEqual(a.links[0], [0, 2]);
});

test("兩個據點兩側都被對方隔開時不連線", () => {
  const o = ["r", "b", "r", "b", "", "", ""];
  assert.equal(analyzeTeam(o, "r").links.length, 0);
});

test("使用者回報的情況：藍 7,1,2,3 對紅 4,5,6，藍隊有細長面積", () => {
  const owners = ["b", "b", "b", "r", "r", "r", "b"];
  const s = computeScores(POINTS, owners);
  assert.ok(s.teams.b.area > 0, "藍隊面積應大於 0");
  assert.ok(s.teams.r.area > 0, "紅隊面積應大於 0");
  assert.match(formatPercent(s.teams.b.ratio), /^\d\.\d%$/);
});

test("formatPercent：小於 10% 顯示一位小數，其餘整數", () => {
  assert.equal(formatPercent(0), "0%");
  assert.equal(formatPercent(0.004), "0.4%");
  assert.equal(formatPercent(0.194), "19%");
});
