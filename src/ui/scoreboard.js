import { formatPercent } from "../core/scoring.js";

const $ = (id) => document.getElementById(id);

export function renderScoreboard({ names, scores }) {
  for (const team of ["r", "b"]) {
    const key = team.toUpperCase();
    const s = scores.teams[team];
    $("name" + key).textContent = names[team];
    $("c" + key).textContent = formatPercent(s.ratio);
    $("p" + key).textContent = `佔 ${s.count} 個據點`;
  }
}

/** 點隊名可改名。 */
export function bindRename(onRename) {
  $("nameR").addEventListener("click", () => onRename("r"));
  $("nameB").addEventListener("click", () => onRename("b"));
}
