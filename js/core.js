/* K-Trip 核心：資料索引、儲存、共用工具、路由 */
(function () {
  "use strict";
  const KT = (window.KT = {});
  const RAW = window.KTRIP_DATA || { categories: [], groups: [], spots: [], areas: [] };

  /* ---------- 資料 ---------- */
  const data = {
    categories: RAW.categories,
    groups: RAW.groups,
    areas: RAW.areas || [],
    spots: RAW.spots,
    catById: {}, groupById: {}, spotById: {},
  };
  RAW.categories.forEach((c) => (data.catById[c.id] = c));
  RAW.groups.forEach((g) => (data.groupById[g.id] = g));
  RAW.spots.forEach((s) => {
    s.infos = s.infos || [];
    s.flags = s.flags || [];
    s.images = s.images || [];
    s.groupNames = s.groups.map((g) => (data.groupById[g] || { name: g }).name);
    s.mainCat = s.categories[0] || "none";
    // 搜尋用文字（中文名、韓文名、團體、類型、區域、備註）
    s._search = [
      s.nameZh, s.nameKo, s.region, s.area, s.addressKo,
      s.groupNames.join(" "),
      s.links.map((l) => l.type + " " + l.note).join(" "),
      s.categories.map((c) => (data.catById[c] || {}).name).join(" "),
    ].join(" ").toLowerCase();
    data.spotById[s.id] = s;
  });
  KT.data = data;

  /* ---------- 瀏覽器儲存（localStorage） ---------- */
  const PREFIX = "ktrip.";
  let storageOk = true;
  try { localStorage.setItem(PREFIX + "test", "1"); localStorage.removeItem(PREFIX + "test"); } catch (e) { storageOk = false; }
  KT.storageOk = storageOk;
  const memory = {};
  KT.load = function (key, fallback) {
    try {
      const v = storageOk ? localStorage.getItem(PREFIX + key) : memory[key];
      return v == null ? fallback : JSON.parse(v);
    } catch (e) { return fallback; }
  };
  KT.save = function (key, value) {
    const s = JSON.stringify(value);
    try { if (storageOk) localStorage.setItem(PREFIX + key, s); else memory[key] = s; }
    catch (e) { KT.toast("儲存失敗：瀏覽器儲存空間可能已滿"); }
    KT.emit("store:" + key);
  };

  /* ---------- 事件 ---------- */
  const handlers = {};
  KT.on = (ev, fn) => (handlers[ev] = handlers[ev] || []).push(fn);
  KT.emit = (ev, arg) => (handlers[ev] || []).forEach((fn) => fn(arg));

  /* ---------- 小工具 ---------- */
  KT.esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  };
  KT.$ = (sel, root) => (root || document).querySelector(sel);
  KT.$$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  KT.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  KT.na = (v, text) => (v ? KT.esc(v) : `<span class="na">${text || "未提供"}</span>`);
  KT.fmt = (n, d) => (isFinite(n) ? Number(n).toLocaleString("zh-TW", { maximumFractionDigits: d == null ? 0 : d }) : "—");
  KT.safeUrl = function (u) {
    return /^https:\/\//i.test(u || "") ? u : "";
  };

  let toastTimer;
  KT.toast = function (html) {
    const t = KT.$("#toast");
    t.innerHTML = html;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 3200);
  };

  KT.copy = function (text, label) {
    const done = () => KT.toast(`已複製${label ? "「" + KT.esc(label) + "」" : ""}`);
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done, () => fallback());
    } else fallback();
    function fallback() {
      const ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); done(); } catch (e) { KT.toast("無法自動複製，請手動選取文字"); }
      ta.remove();
    }
  };

  /* ---------- 日期 ---------- */
  KT.addDays = function (iso, n) {
    if (!iso) return "";
    const [y, m, d] = iso.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + n));
    return dt.toISOString().slice(0, 10);
  };
  KT.dateLabel = function (iso) {
    if (!iso) return "";
    const [y, m, d] = iso.split("-").map(Number);
    const wd = "日一二三四五六"[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
    return `${m}/${d}（${wd}）`;
  };

  /* ---------- 路由（網址 # 後面的部分） ---------- */
  const routes = [];
  KT.route = (pattern, render) => routes.push({ pattern, render });
  KT.parseHash = function () {
    const h = location.hash.replace(/^#\/?/, "");
    const [path, qs] = h.split("?");
    const parts = (path || "").split("/").filter(Boolean).map(decodeURIComponent);
    const query = {};
    new URLSearchParams(qs || "").forEach((v, k) => (query[k] = v));
    return { parts, query };
  };
  KT.go = (hash) => { if (location.hash === hash) KT.render(); else location.hash = hash; };
  KT.render = function () {
    const { parts, query } = KT.parseHash();
    const name = parts[0] || "home";
    const r = routes.find((x) => x.pattern === name) || routes.find((x) => x.pattern === "404");
    const view = KT.$("#view");
    KT.closeModal && KT.closeModal();
    try {
      r.render(view, parts.slice(1), query);
    } catch (e) {
      console.error(e);
      view.innerHTML = `<div class="wrap page"><div class="empty"><h3>這個頁面發生錯誤</h3><p>請重新整理，或回到首頁。</p><a class="btn" href="#/">回首頁</a></div></div>`;
    }
    KT.emit("route", name);
  };
})();
