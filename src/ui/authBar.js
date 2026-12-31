import { h, keepForm } from "./dom.js";

const $ = (id) => document.getElementById(id);

const ROLE_LABEL = { admin: "總召", shop: "商店", gate: "關主", squad: "小隊", "": "訪客" };

export function setStatus(text) {
  $("status").textContent = text;
}

const DEMO_CHOICES = [
  ["admin", "", "總召 admin"],
  ["shop", "", "商店 shop"],
  ["gate", "", "關主 gate"],
  ...["s1", "s2", "s3", "s4", "s5", "s6"].map((s) => ["squad", s, `小隊 ${s.slice(1)}`]),
  ["visitor", "", "訪客（沒登入）"],
];

/**
 * 登入列。
 * - 示範模式：用下拉選單切換身分，方便一個人試玩全部功能。
 * - Firebase：工作人員用 Google 登入，小隊用 Email／密碼登入。
 */
export function renderAuthBar(store, auth, actions) {
  const bar = $("authbar");
  keepForm(bar, () => {
    bar.replaceChildren();
    if (!auth.supported) return;

    if (auth.demo) {
      const cur = store.demoIdentity();
      const select = h(
        "select",
        {
          id: "demo-role",
          "aria-label": "切換示範身分",
          onchange: (e) => {
            const [role, squad] = e.target.value.split("|");
            store.setDemoIdentity(role, squad);
          },
        },
        DEMO_CHOICES.map(([role, squad, label]) =>
          h("option", { value: `${role}|${squad}`, selected: role === cur.role && squad === (cur.squadId || "") }, label)
        )
      );
      bar.append(h("span", { class: "who" }, "示範身分："), select);
      return;
    }

    const who = auth.signedIn
      ? `${auth.email}（${ROLE_LABEL[auth.role] || "沒有身分，請聯絡總召"}${auth.squadId ? " " + auth.squadId : ""}）`
      : "訪客（僅供檢視）";
    bar.append(h("span", { class: "who" }, who));

    if (auth.signedIn) {
      bar.append(h("button", { class: "auth-btn", onclick: () => actions.signOut() }, "登出"));
      return;
    }
    bar.append(
      h("button", { class: "auth-btn", onclick: () => actions.signInGoogle() }, "工作人員登入（Google）"),
      h(
        "form",
        {
          class: "login-form",
          onsubmit: (e) => {
            e.preventDefault();
            actions.signInEmail($("login-email").value.trim(), $("login-pw").value);
          },
        },
        h("input", { id: "login-email", type: "email", placeholder: "小隊帳號 Email", autocomplete: "username", required: true }),
        h("input", { id: "login-pw", type: "password", placeholder: "密碼", autocomplete: "current-password", required: true }),
        h("button", { class: "auth-btn", type: "submit" }, "小隊登入")
      )
    );
  });
}
