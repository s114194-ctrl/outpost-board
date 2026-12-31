/**
 * 以鞋帶公式計算多邊形面積。
 * @param {{x:number,y:number}[]} points 依順序排列的頂點
 */
export function polygonArea(points) {
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const q = points[(i + 1) % points.length];
    sum += p.x * q.y - q.x * p.y;
  }
  return Math.abs(sum) / 2;
}
