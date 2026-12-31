import { isTs, isInc } from "./sentinels.js";

const SDK = "https://www.gstatic.com/firebasejs/10.14.1";

/**
 * Firebase 版本：Firestore 即時同步 + Google／Email 登入。
 * 身分來自 users/{uid}（role、squadId），權限由 firestore.rules 強制執行。
 *
 * @param {object} firebaseConfig 來自 firebase-config.js（不進 git）
 */
export async function createFirebaseStore(firebaseConfig) {
  const [{ initializeApp }, fs, au] = await Promise.all([
    import(`${SDK}/firebase-app.js`),
    import(`${SDK}/firebase-firestore.js`),
    import(`${SDK}/firebase-auth.js`),
  ]);

  const app = initializeApp(firebaseConfig);
  const db = fs.getFirestore(app);
  const auth = au.getAuth(app);
  let errorHandler = () => {};

  // Timestamp → 毫秒（遞迴）；寫入時把特殊值換成伺服器時間與遞增
  const fromDb = (v) => {
    if (v && typeof v.toMillis === "function") return v.toMillis();
    if (Array.isArray(v)) return v.map(fromDb);
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fromDb(x)]));
    return v;
  };
  const toDb = (v) => {
    if (isTs(v)) return fs.serverTimestamp();
    if (isInc(v)) return fs.increment(v.__inc);
    if (Array.isArray(v)) return v.map(toDb);
    if (v && typeof v === "object")
      return Object.fromEntries(
        Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, toDb(x)])
      );
    return v;
  };

  const ref = (col, id) => fs.doc(db, col, id);

  return {
    mode: "firebase",
    supportsAuth: true,

    watchCol(col, cb, err, opts = {}) {
      let q = fs.collection(db, col);
      if (opts.orderBy) q = fs.query(q, fs.orderBy(opts.orderBy, "desc"), fs.limit(opts.limit || 50));
      return fs.onSnapshot(
        q,
        (snap) => {
          const map = {};
          snap.docs.forEach((d) => (map[d.id] = fromDb(d.data({ serverTimestamps: "estimate" }))));
          cb(map);
        },
        (e) => (err ? err(e) : errorHandler(e))
      );
    },

    watchDoc(col, id, cb, err) {
      return fs.onSnapshot(
        ref(col, id),
        (snap) => cb(snap.exists() ? fromDb(snap.data({ serverTimestamps: "estimate" })) : null),
        (e) => (err ? err(e) : errorHandler(e))
      );
    },

    set: (col, id, data, opts = {}) =>
      fs.setDoc(ref(col, id), toDb(data), opts.merge ? { merge: true } : undefined),

    remove: (col, id) => fs.deleteDoc(ref(col, id)),

    /** 列出某個集合所有文件的 id（重置遊戲時用，只有 admin 讀得到的集合也包含在內）。 */
    async listIds(col) {
      const snap = await fs.getDocs(fs.collection(db, col));
      return snap.docs.map((d) => d.id);
    },

    batch(ops) {
      const b = fs.writeBatch(db);
      ops.forEach(({ type, col, id, data, merge }) => {
        if (type === "del") b.delete(ref(col, id));
        else b.set(ref(col, id), toDb(data), merge ? { merge: true } : {});
      });
      return b.commit();
    },

    onAuth(cb) {
      au.onAuthStateChanged(auth, async (user) => {
        if (!user) return cb({ signedIn: false, role: "", squadId: "", supported: true });
        let role = "";
        let squadId = "";
        try {
          const snap = await fs.getDoc(ref("users", user.uid));
          if (snap.exists()) ({ role = "", squadId = "" } = snap.data());
        } catch {}
        cb({ signedIn: true, uid: user.uid, email: user.email, role, squadId, supported: true });
      });
    },

    onError(cb) {
      errorHandler = cb;
    },

    signInGoogle: () => au.signInWithPopup(auth, new au.GoogleAuthProvider()),
    signInEmail: (email, pw) => au.signInWithEmailAndPassword(auth, email, pw),
    signOut: () => au.signOut(auth),
  };
}
