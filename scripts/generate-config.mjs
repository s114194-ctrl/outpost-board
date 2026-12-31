// 部署時用：從環境變數產生 firebase-config.js。
// Vercel：Settings → Environment Variables 填入下面四個，Build Command 設為 `npm run build`，Output Directory 設為 `.`
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const names = {
  apiKey: "FIREBASE_API_KEY",
  authDomain: "FIREBASE_AUTH_DOMAIN",
  projectId: "FIREBASE_PROJECT_ID",
  appId: "FIREBASE_APP_ID",
};

const config = {};
const missing = [];
for (const [key, env] of Object.entries(names)) {
  const v = (process.env[env] || "").trim();
  if (!v) missing.push(env);
  config[key] = v;
}
if (missing.length) {
  console.error(`缺少環境變數：${missing.join(", ")}`);
  process.exit(1);
}

const out = resolve(dirname(fileURLToPath(import.meta.url)), "..", "firebase-config.js");
writeFileSync(out, `// 由 scripts/generate-config.mjs 在部署時產生，不要手動編輯。\nexport const firebaseConfig = ${JSON.stringify(config, null, 2)};\n`);
console.log("已產生 firebase-config.js");
