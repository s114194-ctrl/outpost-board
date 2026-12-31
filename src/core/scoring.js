import { polygonArea } from "./geometry.js";

export const TEAMS = ["r", "b"];
const opponent = (team) => (team === "r" ? "b" : "r");

/**
 * 分析單一陣營的連線與可圍出面積的連續鏈。
 * 據點依環狀順序排列；同陣營相鄰的據點才連線，
 * 中間若夾著對方據點就斷線。
 *
 * @param {string[]} owners 依據點順序的擁有者陣列（"r" | "b" | ""）
 * @param {"r"|"b"} team
 * @returns {{links:number[][], chains:number[][]}}
 */
export function analyzeTeam(owners, team) {
  const n = owners.length;
  const enemy = opponent(team);
  const idx = [];
  for (let i = 0; i < n; i++) if (owners[i] === team) idx.push(i);

  const m = idx.length;
  if (m < 2) return { links: [], chains: [] };

  const links = [];
  const ok = [];
  for (let k = 0; k < m; k++) {
    const a = idx[k];
    const b = idx[(k + 1) % m];
    let good = true;
    for (let j = (a + 1) % n; j !== b; j = (j + 1) % n) {
      if (owners[j] === enemy) {
        good = false;
        break;
      }
    }
    ok.push(good);
    if (good && m > 2) links.push([a, b]);
  }
  // 只有兩個點時，兩個方向是同一條線：任一側通就連一次
  if (m === 2 && (ok[0] || ok[1])) links.push([idx[0], idx[1]]);

  const chains = [];
  if (ok.every(Boolean)) {
    chains.push(idx.slice());
  } else {
    const start = ok.indexOf(false);
    let current = [];
    for (let t = 1; t <= m; t++) {
      const k = (start + t) % m;
      current.push(idx[k]);
      if (!ok[k]) {
        chains.push(current);
        current = [];
      }
    }
  }
  return { links, chains };
}

/**
 * 計算雙方分數。
 * @param {{x:number,y:number}[]} points 據點座標（環狀順序）
 * @param {string[]} owners 與 points 同順序
 */
export function computeScores(points, owners) {
  const total = polygonArea(points);
  const result = { total, teams: {} };
  for (const team of TEAMS) {
    const { links, chains } = analyzeTeam(owners, team);
    let area = 0;
    const polygons = [];
    for (const chain of chains) {
      if (chain.length >= 3) {
        area += polygonArea(chain.map((i) => points[i]));
        polygons.push(chain);
      }
    }
    result.teams[team] = {
      area,
      links,
      polygons,
      count: owners.filter((o) => o === team).length,
      ratio: total > 0 ? area / total : 0,
    };
  }
  return result;
}

/** 小於 10% 顯示一位小數，避免細長面積被四捨五入成 0%。 */
export function formatPercent(ratio) {
  const pct = ratio * 100;
  return (pct > 0 && pct < 10 ? pct.toFixed(1) : Math.round(pct)) + "%";
}
