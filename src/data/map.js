/** 場地底圖資料：草地、建築、文字標示。 */
export const VIEWBOX = "0 0 1000 515";

export const PATHWAY = { x: 40, y: 215, width: 610, height: 75 };
export const STONE = "M40 120H165V205L40 235Z";

export const GRASS = [
  "M165 30H350V210H165Z",
  "M350 135H555V205H350Z",
  "M330 290H625V350H330Z",
  "M780 50L850 28L965 40L985 95L955 165L895 178L790 135Z",
  "M688 140L780 138L790 178V360L750 335L745 270L715 200Z",
  "M640 400L700 380L790 372L900 400L1000 430V515H640Z",
];

export const BUILDINGS = [
  { x: 45, y: 78, w: 120, h: 42, label: "曼妮", lx: 105, ly: 108 },
  { x: 350, y: 38, w: 155, h: 97, label: "B棟", lx: 428, ly: 92 },
  { x: 505, y: 48, w: 150, h: 57, label: "早餐", lx: 580, ly: 85 },
  { x: 655, y: 45, w: 125, h: 90, label: "A棟", lx: 717, ly: 98 },
  { x: 790, y: 178, w: 105, h: 190, label: "E棟", lx: 842, ly: 280 },
  { x: 893, y: 105, w: 67, h: 70, label: "烤肉", lx: 926, ly: 148 },
  { x: 330, y: 350, w: 295, h: 100, label: "會議室", lx: 477, ly: 408 },
];

export const NOTES = [
  { text: "走道", x: 340, y: 260, anchor: "middle" },
  { text: "門口", x: 38, y: 262, anchor: "start" },
];
