import { PATHWAY, STONE, GRASS, BUILDINGS, NOTES, VIEWBOX } from "../data/map.js";

const SVG_NS = "http://www.w3.org/2000/svg";

function el(name, attrs = {}, text) {
  const node = document.createElementNS(SVG_NS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (text !== undefined) node.textContent = text;
  return node;
}

const teamColor = (t) => (t === "r" ? "var(--red)" : "var(--blue)");

/**
 * 繪製整張地圖。所有文字都用 textContent，不拼 HTML 字串。
 * @param {SVGElement} svg
 * @param {{points, owners:string[], selectedId:string, scores}} view
 */
export function renderMap(svg, { points, owners, selectedId, scores, labels = {}, shielded = new Set() }) {
  svg.setAttribute("viewBox", VIEWBOX);
  svg.replaceChildren();

  svg.append(
    el("rect", { class: "pathway", ...PATHWAY }),
    el("path", { class: "reg stone", d: STONE })
  );
  GRASS.forEach((d) => svg.append(el("path", { class: "reg", d })));
  BUILDINGS.forEach((b) => {
    svg.append(
      el("rect", { class: "bld", x: b.x, y: b.y, width: b.w, height: b.h }),
      el("text", { x: b.lx, y: b.ly }, b.label)
    );
  });
  NOTES.forEach((n) =>
    svg.append(
      el("text", { class: "small", x: n.x, y: n.y, style: `text-anchor:${n.anchor}` }, n.text)
    )
  );

  svg.append(
    el("polygon", {
      class: "ring",
      points: points.map((p) => `${p.x},${p.y}`).join(" "),
    })
  );

  for (const [team, s] of Object.entries(scores.teams)) {
    const color = teamColor(team);
    s.polygons.forEach((chain) =>
      svg.append(
        el("polygon", {
          points: chain.map((i) => `${points[i].x},${points[i].y}`).join(" "),
          fill: color,
          "fill-opacity": ".38",
          stroke: "none",
        })
      )
    );
    s.links.forEach(([a, b]) =>
      svg.append(
        el("line", {
          x1: points[a].x,
          y1: points[a].y,
          x2: points[b].x,
          y2: points[b].y,
          stroke: color,
          "stroke-width": 7,
          "stroke-linecap": "round",
        })
      )
    );
  }

  points.forEach((p, i) => {
    const owner = owners[i];
    if (shielded.has(p.id)) {
      svg.append(el("circle", { class: "shield-ring", cx: p.x, cy: p.y, r: 36 }));
    }
    svg.append(
      el("circle", {
        class: `pt ${owner} ${selectedId === p.id ? "sel" : ""}`.trim(),
        "data-p": p.id,
        cx: p.x,
        cy: p.y,
        r: 24,
      }),
      el("text", { class: `ptn ${owner ? "w" : ""}`.trim(), x: p.x, y: p.y + 8 }, String(i + 1)),
      el("text", { class: "ptl", x: p.x, y: p.y + 46 + (p.labelDy || 0) }, labels[p.id] || p.name)
    );
  });
}
