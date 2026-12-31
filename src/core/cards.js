import { CARDS } from "../data/cards.js";

/** 單一小隊同一張卡最多持有幾張（和 firestore.rules 一致）。 */
export const MAX_HOLD = 99;

/** inventory 文件 id：小隊 id + 卡牌 id。 */
export const invId = (squadId, card) => `${squadId}_${card}`;

/** 某小隊目前持有的卡牌與數量。沒有紀錄的卡數量是 0。 */
export function holdings(inventory, squadId, cards = CARDS) {
  return cards.map((c) => ({
    card: c.id,
    name: c.name,
    count: Math.max(0, Number(inventory?.[invId(squadId, c.id)]?.count) || 0),
  }));
}

/**
 * 某小隊使用過的卡牌：每張卡用了幾次，加上逐筆明細（最新的在前面）。
 * 同一張卡用幾次就有幾筆，不會互相覆蓋。
 */
export function usesOf(cardUses, squadId, cards = CARDS) {
  const list = Object.entries(cardUses || {})
    .filter(([, u]) => u && u.squadId === squadId)
    .map(([id, u]) => ({ id, ...u }))
    .sort((a, b) => (b.t || 0) - (a.t || 0));
  const counts = Object.fromEntries(cards.map((c) => [c.id, 0]));
  list.forEach((u) => {
    if (u.card in counts) counts[u.card] += 1;
  });
  return { list, counts, total: list.length };
}

/** 一句話：我的卡牌（沒有持有的不列）。 */
export function holdingsText(inventory, squadId, cards = CARDS) {
  const own = holdings(inventory, squadId, cards).filter((r) => r.count > 0);
  return own.length ? own.map((r) => `${r.name} ×${r.count}`).join("、") : "目前沒有卡牌";
}
