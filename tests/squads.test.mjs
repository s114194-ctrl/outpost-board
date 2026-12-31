import test from "node:test";
import assert from "node:assert/strict";
import { SQUADS } from "../src/data/squads.js";
import { DEFAULT_STAGES } from "../src/data/stages.js";
import { stageList, stageName, stageOfPoint } from "../src/core/stages.js";

test("六個小隊，紅藍各三個", () => {
  assert.equal(SQUADS.length, 6);
  assert.equal(SQUADS.filter((s) => s.team === "r").length, 3);
  assert.equal(SQUADS.filter((s) => s.team === "b").length, 3);
});

test("共 10 關：7 個據點關卡 + 3 個賺錢關卡", () => {
  assert.equal(DEFAULT_STAGES.length, 10);
  assert.equal(DEFAULT_STAGES.filter((s) => s.kind === "point").length, 7);
  assert.equal(DEFAULT_STAGES.filter((s) => s.kind === "money").length, 3);
});

test("stageList：資料庫的名稱與地點優先於預設值", () => {
  const list = stageList({ s02: { name: "改過的名字", note: "體育館" } });
  assert.equal(list[1].name, "改過的名字");
  assert.equal(list[1].note, "體育館");
  assert.equal(list[0].name, "八方來踩");
});

test("stageName：0 是尚未出發", () => {
  const list = stageList({});
  assert.equal(stageName(list, 0), "尚未出發");
  assert.equal(stageName(list, 1), "八方來踩");
});

test("stageOfPoint：據點對應到關卡", () => {
  assert.equal(stageOfPoint(stageList({}), "p3").name, "尺度大開");
});

import { groupByStage, flattenScores } from "../src/core/board.js";

test("groupByStage：每個關卡一列，最後是尚未出發", () => {
  const stages = stageList({});
  const rows = groupByStage(stages, { s1: { stage: 3, t: 111 }, s2: { stage: 3 }, s4: { stage: 0 } }, SQUADS);
  assert.equal(rows.length, 11);
  assert.deepEqual(rows[2].squads.map((s) => s.id), ["s1", "s2"]);
  assert.equal(rows[2].squads[0].t, 111); // 最後回報時間
  assert.equal(rows[2].squads[1].t, 0); // 沒回報過
  const idle = rows[rows.length - 1];
  assert.equal(idle.name, "尚未出發");
  assert.deepEqual(idle.squads.map((s) => s.id), ["s3", "s4", "s5", "s6"]); // 沒有資料的也算尚未出發
});

test("flattenScores：最新在前，略過空值", () => {
  const stages = stageList({});
  const list = flattenScores(
    {
      s1: { byStage: { s01: { value: "83.5 秒", t: 100 }, s02: { value: "", t: 300 } } },
      s4: { byStage: { s03: { value: "勝", t: 200 } } },
    },
    stages,
    SQUADS
  );
  assert.deepEqual(list.map((r) => r.value), ["勝", "83.5 秒"]);
  assert.equal(list[0].stageName, "尺度大開");
  assert.equal(list[0].squadName, "第 4 小隊");
});
