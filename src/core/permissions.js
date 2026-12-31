export const STAFF_ROLES = ["admin", "shop", "gate"];

/** 依身分算出前端可以顯示哪些操作。真正的限制仍在 Firestore 規則。 */
export function capabilities(role, { sealed = false } = {}) {
  const admin = role === "admin";
  const shop = role === "shop";
  const gate = role === "gate";
  return {
    role,
    isStaff: STAFF_ROLES.includes(role),
    isAdmin: admin,
    editPoints: admin || gate,
    moveSquads: admin || gate,
    applyDebuff: admin || shop || gate,
    useShop: admin || shop,
    seeSecret: admin || (gate && sealed),
    useCards: admin || shop || gate, // 記錄小隊使用卡牌
    editCards: admin || shop, // 增減小隊持有的卡牌
    seeAllWallets: admin || shop,
  };
}

/** 一般檢視者在封盤時看不到據點與真實比分。 */
export const hiddenBySeal = (role, sealed) => sealed && !STAFF_ROLES.includes(role);
