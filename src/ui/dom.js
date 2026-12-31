/** 建立 DOM 元素的小工具。文字一律用 textContent，不拼 HTML 字串。 */
export function h(tag, props = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === false || v == null) continue;
    if (k === "class") node.className = v;
    else if (k === "dataset") Object.assign(node.dataset, v);
    else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else if (v === true) node.setAttribute(k, "");
    else node.setAttribute(k, v);
  }
  for (const c of kids.flat()) {
    if (c == null || c === false) continue;
    node.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return node;
}

/**
 * 加子元素。null / false 會被略過；直接用 parent.append(null) 會把「null」當成文字畫出來。
 */
export function put(parent, ...kids) {
  parent.append(...kids.flat().filter((k) => k != null && k !== false));
}

/**
 * 重畫一個區塊，同時保留輸入框的內容與焦點。
 * 下拉選單開著的時候不重畫（會被收起來），回傳 false，稍後由呼叫端補畫。
 */
export function keepForm(root, draw) {
  const active = document.activeElement;
  const inside = active && root.contains(active);
  if (inside && active.tagName === "SELECT") return false;

  const saved = [...root.querySelectorAll("input[id], textarea[id], select[data-keep][id]")].map((e) => [
    e.id,
    e.type === "checkbox" ? e.checked : e.value,
  ]);
  const focusId = inside ? active.id : "";
  const caret = inside && active.selectionStart != null ? [active.selectionStart, active.selectionEnd] : null;

  draw();

  saved.forEach(([id, v]) => {
    const e = document.getElementById(id);
    if (!e) return;
    if (e.type === "checkbox") e.checked = v;
    else e.value = v;
  });
  if (focusId) {
    const e = document.getElementById(focusId);
    if (e) {
      e.focus();
      if (caret && e.setSelectionRange) {
        try {
          e.setSelectionRange(...caret);
        } catch {}
      }
    }
  }
  return true;
}
