import { DEFAULT_STAGES } from "../data/stages.js";

/** 把資料庫的 stages 與預設值合併，依 order 排序。資料庫有的欄位優先。 */
export function stageList(dbStages = {}) {
  return DEFAULT_STAGES.map((d) => ({ ...d, ...(dbStages[d.id] || {}) })).sort(
    (a, b) => a.order - b.order
  );
}

/** 小隊的進度值：0 尚未出發，N 代表第 N 個關卡。 */
export function stageName(list, n) {
  return n > 0 && list[n - 1] ? list[n - 1].name : "尚未出發";
}

/** 據點 pointId 對應的關卡（名稱、地點備註）。 */
export function stageOfPoint(list, pointId) {
  return list.find((s) => s.pointId === pointId);
}
