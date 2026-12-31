/**
 * 關卡的「預設值」。真正使用的名稱與地點備註存在 Firestore 的 stages 集合，
 * 總召可以在後台直接修改；這裡只在資料庫還是空的時候當預設，以及「初始化」時寫入。
 * 第 1～7 關是據點關卡（對應據點 p1～p7），第 8～10 關是賺錢關卡。
 */
export const DEFAULT_STAGES = [
  { id: "s01", order: 1, kind: "point", pointId: "p1", name: "八方來踩", note: "地點待定" },
  { id: "s02", order: 2, kind: "point", pointId: "p2", name: "言聽記從", note: "地點待定" },
  { id: "s03", order: 3, kind: "point", pointId: "p3", name: "尺度大開", note: "地點待定" },
  { id: "s04", order: 4, kind: "point", pointId: "p4", name: "我們不一樣", note: "地點待定" },
  { id: "s05", order: 5, kind: "point", pointId: "p5", name: "戴耳機讀唇語", note: "地點待定" },
  { id: "s06", order: 6, kind: "point", pointId: "p6", name: "七心協力", note: "地點待定" },
  { id: "s07", order: 7, kind: "point", pointId: "p7", name: "據點 7", note: "地點待定" },
  { id: "s08", order: 8, kind: "money", name: "字字數機", note: "地點待定" },
  { id: "s09", order: 9, kind: "money", name: "對號入洞", note: "地點待定" },
  { id: "s10", order: 10, kind: "money", name: "團結一詞", note: "地點待定" },
];
