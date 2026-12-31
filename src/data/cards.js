/**
 * 技能卡 Debuff。minutes 必須和 firestore.rules 的 cardMs() 一致，
 * 因為規則會強制檢查時長，只改這裡不改規則會寫入失敗。
 * 同一張卡可以被同一隊重複持有、重複使用：持有數量存在 inventory，每次使用存一筆 cardUses。
 */
export const CARDS = [
  { id: "apt", name: "APT", minutes: 15 },
  { id: "sanjiaomao", name: "三腳貓", minutes: 30 },
  { id: "nobody", name: "諾巴迪的喉糖", minutes: 5 },
  { id: "sixseven", name: "六七 Six Seven", minutes: 15 },
  { id: "zhengcheng", name: "正撐著", minutes: 0, untilNextStage: true },
];

export const cardById = (id) => CARDS.find((c) => c.id === id);
