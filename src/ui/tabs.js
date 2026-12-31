const VIEWS = ["territory", "squads", "shop", "admin"];

let allowed = ["territory", "squads"];

function current() {
  const name = location.hash.slice(1);
  return allowed.includes(name) ? name : "territory";
}

function apply() {
  const name = current();
  VIEWS.forEach((v) => {
    const tab = document.getElementById("tab-" + v);
    tab.hidden = !allowed.includes(v);
    tab.setAttribute("aria-selected", String(v === name));
    document.getElementById("view-" + v).hidden = v !== name;
  });
  return name;
}

/** 分頁切換；網址 hash 記住目前分頁。回傳目前分頁名稱。 */
export function initTabs() {
  VIEWS.forEach((v) =>
    document.getElementById("tab-" + v).addEventListener("click", () => {
      location.hash = v;
    })
  );
  window.addEventListener("hashchange", () => window.dispatchEvent(new Event("tab-changed")));
  return apply();
}

/** 依身分更新可見的分頁。 */
export function setAllowedTabs(list) {
  allowed = list;
  return apply();
}

export const activeTab = current;
