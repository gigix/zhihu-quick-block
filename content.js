/* 知乎快速拉黑 - content script
 * 在用户悬停卡片中注入一个红色“直接拉黑”按钮。
 * 点击后调用知乎自己的拉黑接口 POST /api/v4/members/{token}/actions/block
 *
 * 注入锚点（来自真站 DOM 实测）：
 *   div.HoverCard-item  —— 只存在于用户悬停卡片，内含 NumberBoard 数据和
 *   div.HoverCard-buttons（关注/发私信按钮）。悬停卡片不在 .Popover-content 里。
 * 用户链接为协议相对形式 //www.zhihu.com/people/{url_token}。
 */
(() => {
  "use strict";

  const BLOCKED_FLAG = "data-zhihu-quick-block-injected";
  const TOKEN_RE = /\/people\/([^/?#]+)/;
  const STORE_KEY = "zqb_blocked_tokens";

  // 已拉黑名单（本机 localStorage 持久化），按钮变成“已拉黑·点击解除”开关
  function loadBlocked() {
    try { return new Set(JSON.parse(localStorage.getItem(STORE_KEY) || "[]")); }
    catch (e) { return new Set(); }
  }
  function saveBlocked(set) {
    localStorage.setItem(STORE_KEY, JSON.stringify([...set]));
  }

  let scanScheduled = false;

  function scheduleScan() {
    if (scanScheduled) return;
    scanScheduled = true;
    setTimeout(() => {
      scanScheduled = false;
      scan();
    }, 100);
  }

  function scan() {
    // 一张悬停卡片可能有多个 .HoverCard-item（话题优秀答主、关注者动态等），
    // 但只有一个是“数据 + 关注/发私信按钮组”的主 item——只注入它，保证唯一。
    const cards = document.querySelectorAll(".HoverCard-item");
    for (const card of cards) {
      if (!card.querySelector(".HoverCard-buttons")) continue;
      if (card.querySelector(`[${BLOCKED_FLAG}]`)) continue;
      const link = card.querySelector('a[href*="/people/"]');
      if (!link) continue;
      injectButton(card, link);
    }
  }

  function getToken(link) {
    const href = link.getAttribute("href") || "";
    const m = href.match(TOKEN_RE);
    return m ? decodeURIComponent(m[1]) : null;
  }

  function makeToast(text, ok) {
    const old = document.getElementById("zqb-toast");
    if (old) old.remove();
    const t = document.createElement("div");
    t.id = "zqb-toast";
    t.textContent = text;
    t.style.cssText = [
      "position:fixed", "z-index:99999", "left:50%", "bottom:60px",
      "transform:translateX(-50%)", "padding:10px 22px", "border-radius:6px",
      "color:#fff", "font-size:14px", "box-shadow:0 2px 12px rgba(0,0,0,.25)",
      "background:" + (ok ? "#2e9e5b" : "#d32f2f")
    ].join(";");
    document.body.appendChild(t);
    setTimeout(() => { t.style.opacity = "0"; }, 1800);
    setTimeout(() => t.remove(), 2200);
  }

  async function toggleBlock(token, btn) {
    const blocked = loadBlocked();
    const willBlock = !blocked.has(token);
    btn.disabled = true;
    btn.textContent = willBlock ? "拉黑中…" : "解除中…";
    const method = willBlock ? "POST" : "DELETE";
    try {
      const resp = await fetch(
        `https://www.zhihu.com/api/v4/members/${encodeURIComponent(token)}/actions/block`,
        { method, credentials: "include", mode: "same-origin" }
      );
      if (resp.ok) {
        if (willBlock) { blocked.add(token); makeToast(`已拉黑 ${token}`, true); }
        else { blocked.delete(token); makeToast(`已解除拉黑 ${token}`, true); }
        saveBlocked(blocked);
        renderState(btn, token);
      } else {
        makeToast(`操作失败（HTTP ${resp.status}）`, false);
        renderState(btn, token);
      }
    } catch (e) {
      makeToast("操作失败：网络错误", false);
      renderState(btn, token);
    }
    btn.disabled = false;
  }

  function renderState(btn, token) {
    const isBlocked = loadBlocked().has(token);
    btn.textContent = isBlocked ? "已拉黑 · 点击解除" : "直接拉黑";
  }

  function injectButton(card, link) {
    const token = getToken(link);
    if (!token) return;

    const btn = document.createElement("button");
    btn.setAttribute(BLOCKED_FLAG, "1");
    btn.title = `拉黑 @${token}`;
    btn.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      toggleBlock(token, btn);
    });
    renderState(btn, token);

    // 放在“关注/发私信”按钮组旁边
    const group = card.querySelector(".HoverCard-buttons") || card;
    group.appendChild(btn);
  }

  const observer = new MutationObserver(scheduleScan);
  observer.observe(document.body, { childList: true, subtree: true });

  // 初次扫描
  scan();
})();
