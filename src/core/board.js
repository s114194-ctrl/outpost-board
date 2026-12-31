/**
 * 工作人員看的「誰在哪一關」。回傳每個關卡一列，最後一列是尚未出發。
 * @param {{id:string,name:string,note?:string}[]} stages 依順序排列的關卡
 * @param {Record<string,{stage?:number}>} squadsState 各小隊目前位置
 * @param {{id:string,name:string,team:string}[]} squadList
 */
export function groupByStage(stages, squadsState, squadList) {
  const rows = stages.map((s, i) => ({ n: i + 1, name: s.name, note: s.note || "", squads: [] }));
  const idle = { n: 0, name: "尚未出發", note: "", squads: [] };
  squadList.forEach((sq) => {
    const n = squadsState[sq.id]?.stage || 0;
    // t = 這隊最後一次回報位置的時間（毫秒），沒回報過是 0
    (n >= 1 && n <= rows.length ? rows[n - 1] : idle).squads.push({ ...sq, t: squadsState[sq.id]?.t || 0 });
  });
  return [...rows, idle];
}

/** 把各隊回報的成績攤平成一份清單，最新的在前面。 */
export function flattenScores(scoresState, stages, squadList) {
  const out = [];
  squadList.forEach((sq) => {
    const by = scoresState[sq.id]?.byStage || {};
    Object.entries(by).forEach(([stageId, rec]) => {
      if (!rec || rec.value == null || rec.value === "") return;
      const stage = stages.find((s) => s.id === stageId);
      out.push({
        squadId: sq.id,
        squadName: sq.name,
        team: sq.team,
        stageId,
        stageName: stage ? stage.name : stageId,
        value: String(rec.value),
        t: rec.t || 0,
      });
    });
  });
  return out.sort((a, b) => b.t - a.t);
}
