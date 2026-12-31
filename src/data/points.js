/**
 * 據點資料，陣列順序就是環狀順序（最後一個接回第一個）。
 * 新增或調整據點只需要改這個檔案。
 * labelDy：標籤相對預設位置的垂直位移，用來避開地圖文字。
 */
export const POINTS = [
  { id: "p1", name: "左上草地", x: 257, y: 120, special: "bestTime" },
  { id: "p2", name: "B棟下草地", x: 452, y: 172 },
  { id: "p3", name: "A棟右草地", x: 880, y: 100, labelDy: -70 },
  { id: "p4", name: "E棟旁草地", x: 735, y: 290 },
  { id: "p5", name: "右下空地", x: 830, y: 450 },
  { id: "p6", name: "會議室前草地", x: 477, y: 327 },
  { id: "p7", name: "石地", x: 95, y: 185 },
];

export const DEFAULT_NAMES = { r: "紅隊", b: "藍隊" };
