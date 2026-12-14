/* K-Trip 共用元件：圖示、景點卡片、收藏、導覽、對話框 */
(function () {
  "use strict";
  const { esc, data } = KT;

  /* ---------- 圖示（線條風格 SVG） ---------- */
  const P = {
    home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 010 6.8M18 14.8c1.8.7 3 2.4 3.5 5.2"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    heart: '<path d="M12 20s-7.5-4.6-9.3-9.2C1.4 7.5 3.6 4.5 6.8 4.5c2 0 3.4 1.1 4.2 2.5.8-1.4 2.2-2.5 4.2-2.5 3.2 0 5.4 3 4.1 6.3C19.5 15.4 12 20 12 20z"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    tool: '<path d="M14.5 6.5a4 4 0 00-5.3 5.3L4 17l3 3 5.2-5.2a4 4 0 005.3-5.3l-2.5 2.5-2.5-.5-.5-2.5z"/>',
    pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0114 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    tv: '<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M8 2.5l4 3.5 4-3.5"/>',
    film: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    building: '<path d="M4 21V5l8-2v18M12 8l8 2v11M2 21h20"/><path d="M7 8h2M7 12h2M7 16h2M15 13h2M15 17h2"/>',
    star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9 6.8 19.6l1-5.8L3.5 9.7l5.9-.8z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    up: '<path d="M6 15l6-6 6 6"/>',
    down: '<path d="M6 9l6 6 6-6"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 00-1-1H5a1 1 0 00-1 1v10a1 1 0 001 1h3"/>',
    map: '<path d="M9 4L3 6.5v13.5L9 17.5l6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>',
    alert: '<path d="M12 3.5l9.5 16.5h-19z"/><path d="M12 10v4.5M12 17.5v.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5v.01"/>',
    filter: '<path d="M4 5h16l-6.5 8v5.5l-3 1.5V13z"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    swap: '<path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>',
    wallet: '<rect x="3" y="6" width="18" height="14" rx="2.5"/><path d="M3 10h18M16 15h2"/>',
    train: '<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M8 21l2-4M16 21l-2-4M9 14h.01M15 14h.01"/>',
    coin: '<circle cx="12" cy="12" r="8.5"/><path d="M9 9.5c.5-1.2 1.6-1.8 3-1.8 1.7 0 3 .9 3 2.2 0 2.9-6 1.5-6 4.3 0 1.3 1.3 2.2 3 2.2 1.4 0 2.5-.6 3-1.8M12 6v1.7M12 16.4V18"/>',
    print: '<path d="M7 9V3h10v6M7 17H4v-7h16v7h-3"/><rect x="7" y="14" width="10" height="7"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
    note: '<path d="M5 4h14v16H5zM8 9h8M8 13h8M8 17h5"/>',
  };
  KT.icon = (name, cls) => `<svg class="ic${cls ? " " + cls : ""}" viewBox="0 0 24 24" aria-hidden="true">${P[name] || ""}</svg>`;
  KT.catIcon = { variety: "tv", mv: "film", same: "camera", official: "building" };

  KT.kakaoIcon = '<svg class="ic ic-kakao" viewBox="0 0 24 24" aria-hidden="true"><path fill="#191600" d="M12 3C6.5 3 2 6.6 2 11c0 2.8 1.9 5.3 4.7 6.7l-1 3.6c-.1.3.3.6.6.4l4.2-2.8c.5.1 1 .1 1.5.1 5.5 0 10-3.6 10-8S17.5 3 12 3z"/></svg>';

  /* ---------- 標籤 ---------- */
  KT.catChip = (cid) => {
    const c = data.catById[cid];
    return c ? `<span class="chip chip-${cid} chip-dot">${esc(c.short)}</span>` : "";
  };
  KT.flagChips = (s, compact) => s.flags.map((f) => {
    const label = f === "可能重複" ? "可能重複" : f === "類型待確認" ? "類型待確認" : "資料待確認";
    return compact && label === "類型待確認" ? "" : `<span class="chip chip-warn" title="${esc(f)}">${label}</span>`;
  }).join("");

  /* ---------- 封面（沒有照片時用設計封面，不放假照片） ---------- */
  const ART = {
    variety: '<svg class="cover-art" viewBox="0 0 160 100" preserveAspectRatio="xMaxYMid slice"><rect x="96" y="22" width="54" height="40" rx="8" fill="none" stroke="#fff" stroke-width="3"/><path d="M112 14l11 8 11-8" stroke="#fff" stroke-width="3" fill="none"/><circle cx="123" cy="42" r="8" fill="#fff"/></svg>',
    mv: '<svg class="cover-art" viewBox="0 0 160 100" preserveAspectRatio="xMaxYMid slice"><circle cx="124" cy="40" r="26" fill="none" stroke="#fff" stroke-width="3"/><path d="M116 28l20 12-20 12z" fill="#fff"/></svg>',
    same: '<svg class="cover-art" viewBox="0 0 160 100" preserveAspectRatio="xMaxYMid slice"><path d="M124 64s-24-14-24-30c0-8 6-13 12-13 5 0 9 3 12 8 3-5 7-8 12-8 6 0 12 5 12 13 0 16-24 30-24 30z" fill="none" stroke="#fff" stroke-width="3"/></svg>',
    official: '<svg class="cover-art" viewBox="0 0 160 100" preserveAspectRatio="xMaxYMid slice"><path d="M104 70V22l20-6v54M124 30l22 6v34M98 70h54" fill="none" stroke="#fff" stroke-width="3"/><path d="M111 32h6M111 44h6M111 56h6M131 44h6M131 56h6" stroke="#fff" stroke-width="3"/></svg>',
    none: '<svg class="cover-art" viewBox="0 0 160 100" preserveAspectRatio="xMaxYMid slice"><path d="M124 70s-18-16-18-30a18 18 0 0136 0c0 14-18 30-18 30z" fill="none" stroke="#fff" stroke-width="3"/><circle cx="124" cy="40" r="6" fill="#fff"/></svg>',
  };
  KT.cover = function (s, opts) {
    opts = opts || {};
    const cid = s.mainCat;
    const img = s.images && s.images[0] && KT.safeUrl(s.images[0]);
    const tag = opts.noTag ? "" : `<span class="cover-tag">${esc(s.groupNames.join(" · "))}</span>`;
    if (img) return `<div class="cover ${opts.cls || ""}"><img src="${esc(img)}" alt="${esc(s.nameZh)}" loading="lazy">${tag}</div>`;
    const title = s.nameKo || s.nameZh;
    return `<div class="cover cover-${cid} ${opts.cls || ""}" aria-hidden="true">${ART[cid] || ART.none}${tag}<span class="cover-ko"${s.nameKo ? ' lang="ko"' : ""}>${esc(title)}</span></div>`;
  };

  /* 卡片上「為什麼粉絲會想去」的一句話 */
  KT.whyLine = function (s) {
    const l = s.links.find((x) => x.note) || s.links[0];
    const parts = [];
    if (l.type) parts.push(l.type);
    if (l.note) parts.push(l.note);
    return parts.join("｜");
  };

  /* ---------- 景點卡片 ---------- */
  KT.card = function (s) {
    const fav = KT.isFav(s.id);
    const where = s.area ? (s.region && s.region !== s.area ? `${s.area}・${s.region}` : s.area) : s.region || "地區未提供";
    return `<article class="card">
      <a class="card-link" href="#/spot/${encodeURIComponent(s.id)}" aria-label="${esc(s.nameZh)}，查看詳細資訊"></a>
      ${KT.cover(s)}
      <button class="card-fav${fav ? " on" : ""}" data-fav="${esc(s.id)}" aria-pressed="${fav}" aria-label="${fav ? "取消收藏" : "收藏"}${esc(s.nameZh)}">${KT.icon("heart")}</button>
      <div class="card-body">
        <h3 class="card-title">${esc(s.nameZh)}</h3>
        <div class="card-sub">${KT.icon("pin")}<span>${esc(where)}</span></div>
        <p class="card-why">${esc(KT.whyLine(s))}</p>
        <div class="card-chips">${s.categories.map(KT.catChip).join("")}${KT.flagChips(s, true)}</div>
      </div>
    </article>`;
  };
  KT.cards = (list) => `<div class="grid">${list.map(KT.card).join("")}</div>`;

  /* ---------- 收藏（localStorage） ---------- */
  let favs = KT.load("favorites", []);
  favs = favs.filter((x) => x && x.id && (!KT.data || !KT.data.spotById || KT.data.spotById[x.id]));
  KT.favs = () => favs.slice();
  KT.isFav = (id) => favs.some((f) => f.id === id);
  KT.toggleFav = function (id) {
    const s = data.spotById[id];
    if (KT.isFav(id)) {
      favs = favs.filter((f) => f.id !== id);
      KT.toast(`已取消收藏「${esc(s ? s.nameZh : "")}」`);
    } else {
      favs.unshift({ id, at: Date.now() });
      KT.toast(`已收藏「${esc(s ? s.nameZh : "")}」<a href="#/favorites">查看想去清單</a>`);
    }
    KT.save("favorites", favs);
    // 同步更新畫面上所有同一景點的收藏按鈕
    KT.$$(`[data-fav="${CSS.escape(id)}"]`).forEach(KT.paintFav);
  };
  KT.paintFav = function (btn) {
    const on = KT.isFav(btn.dataset.fav);
    btn.classList.toggle("on", on);
    btn.setAttribute("aria-pressed", on);
    const s = data.spotById[btn.dataset.fav];
    if (btn.classList.contains("card-fav")) btn.setAttribute("aria-label", (on ? "取消收藏" : "收藏") + (s ? s.nameZh : ""));
    else {
      btn.classList.toggle("is-on", on);
      const label = btn.querySelector(".lbl");
      if (label) label.textContent = on ? "已收藏" : "收藏";
    }
  };
  // 其他分頁修改了收藏時同步
  window.addEventListener("storage", (e) => {
    if (e.key === "ktrip.favorites") { favs = KT.load("favorites", []); KT.emit("store:favorites"); }
    if (e.key === "ktrip.trips") { KT.emit("store:trips-external"); }
  });

  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-fav]");
    if (b) { e.preventDefault(); e.stopPropagation(); KT.toggleFav(b.dataset.fav); }
  });

  /* ---------- 導覽列 ---------- */
  const NAV = [
    { r: "home", href: "#/", label: "首頁", icon: "home" },
    { r: "plan", href: "#/plan", label: "規劃行程", tab: "規劃", icon: "calendar" },
    { r: "trip", href: "#/trip", label: "我的行程", tab: "行程", icon: "map", badge: "trip" },
    { r: "explore", href: "#/explore", label: "景點資料庫", tab: "景點", icon: "search" },
    { r: "tools", href: "#/tools", label: "旅遊工具", tab: "工具", icon: "tool" },
  ];
  const ALIAS = { result: "plan", results: "plan", group: "explore", groups: "explore", spot: "explore", category: "explore", favorites: "explore", about: "home" };
  KT.renderNav = function () {
    KT.$("#mainnav").innerHTML = NAV.map((n) =>
      `<a href="${n.href}" data-r="${n.r}">${n.label}${n.badge ? ` <span class="badge" data-badge="${n.badge}"></span>` : ""}</a>`).join("");
    KT.$("#tabbar").innerHTML = NAV.map((n) =>
      `<a href="${n.href}" data-r="${n.r}">${KT.icon(n.icon)}<span>${n.tab || n.label}</span>${n.badge ? `<span class="badge" data-badge="${n.badge}"></span>` : ""}</a>`).join("");
    KT.paintBadges();
  };
  KT.paintBadges = function () {
    const n = KT.myTripCount ? KT.myTripCount() : 0;
    KT.$$('[data-badge="trip"]').forEach((b) => { b.textContent = n || ""; b.dataset.n = n; });
  };
  KT.on("store:favorites", KT.paintBadges);
  KT.on("route", (name) => {
    const cur = ALIAS[name] || name;
    KT.$$("#mainnav a, #tabbar a").forEach((a) => {
      const on = a.dataset.r === cur;
      a.classList.toggle("on", on);
      if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
  });

  /* ---------- 對話框 ---------- */
  let lastFocus = null;
  KT.openModal = function (html, onMount) {
    const m = KT.$("#modal");
    lastFocus = document.activeElement;
    m.innerHTML = `<div class="dialog" role="dialog" aria-modal="true">${html}</div>`;
    m.hidden = false;
    if (onMount) onMount(m.firstElementChild);
    const f = m.querySelector("input, select, textarea, button");
    if (f) f.focus();
  };
  /* 確認對話框（取代瀏覽器內建 confirm，在預覽環境也能用） */
  KT.confirm = function (msg, onYes, yesLabel) {
    KT.openModal(`<h2>請確認</h2><p style="margin:10px 0 0">${esc(msg)}</p>
      <div class="dialog-actions"><button class="btn btn-ghost" data-close>取消</button><button class="btn btn-danger" id="cfYes">${esc(yesLabel || "確定")}</button></div>`, (dlg) => {
      dlg.querySelector("#cfYes").addEventListener("click", () => { KT.closeModal(); onYes(); });
    });
  };
  KT.inFrame = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
  KT.closeModal = function () {
    const m = KT.$("#modal");
    if (m.hidden) return;
    m.hidden = true; m.innerHTML = "";
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  };
  document.addEventListener("click", (e) => {
    if (e.target.id === "modal" || e.target.closest("[data-close]")) KT.closeModal();
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") KT.closeModal(); });

  /* ---------- 分類統計 ---------- */
  KT.countBy = function (list, fn) {
    const m = {};
    list.forEach((s) => [].concat(fn(s)).forEach((k) => { if (k) m[k] = (m[k] || 0) + 1; }));
    return m;
  };
  KT.catBar = function (list) {
    const c = KT.countBy(list, (s) => s.categories);
    const total = Object.values(c).reduce((a, b) => a + b, 0) || 1;
    return `<div class="catbar" title="${data.categories.map((x) => x.short + " " + (c[x.id] || 0)).join("、")}">${data.categories.map((x) =>
      c[x.id] ? `<i class="b-${x.id}" style="width:${(c[x.id] / total) * 100}%"></i>` : "").join("")}</div>`;
  };
})();
