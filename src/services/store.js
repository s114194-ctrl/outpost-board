import { createLocalStore } from "./localStore.js";
import { createFirebaseStore } from "./firebaseStore.js";
import { isLocalHost } from "./env.js";

/** 正式網站缺少 Firebase 設定時丟出，畫面會顯示錯誤，不會退回示範模式。 */
export class NotConfiguredError extends Error {}

/**
 * 依有沒有 firebase-config.js 決定資料來源。
 * - 在自己的電腦上：沒有設定檔就進入示範模式，方便試玩。
 * - 在正式網站上：沒有設定檔或初始化失敗就直接報錯。示範模式可以自己切換成總召，
 *   絕對不能出現在對外的網站上。
 */
export async function createStore() {
  const local = isLocalHost(location.hostname);
  let config;
  try {
    ({ firebaseConfig: config } = await import("../../firebase-config.js"));
  } catch {
    if (local) return createLocalStore();
    throw new NotConfiguredError("缺少 firebase-config.js");
  }
  try {
    return await createFirebaseStore(config);
  } catch (e) {
    console.error("Firebase 初始化失敗", e);
    if (local) return createLocalStore();
    throw new NotConfiguredError("Firebase 初始化失敗");
  }
}
