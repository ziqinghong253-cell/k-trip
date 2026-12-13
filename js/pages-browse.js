/* K-Trip 頁面：首頁、團體探索、團體、找景點、資料說明 */
(function () {
  "use strict";
  const { esc, data, icon } = KT;

  /* ---------- 搜尋 ---------- */
  const squash = (s) => s.toLowerCase().replace(/[\s·・\-_()（）「」]/g, "");
  KT.matchQuery = function (s, q) {
    if (!q) return true;
    const hay = s._search, hay2 = squash(s._search);
    return q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w) || hay2.includes(squash(w)));
  };

  /* 精選：資料完整（有 Kakao、費用、備註）且沒有待確認標記，每團輪流挑 */
  function featured(n) {
    const ok = data.spots.filter((s) => s.kakaoUrl && s.cost && s.links.some((l) => l.note) && !s.flags.length);
    const byG = {};
    ok.forEach((s) => (byG[s.groups[0]] = byG[s.groups[0]] || []).push(s));
    const out = [];
    let i = 0;
    while (out.length < n && Object.values(byG).some((a) => a.length > i)) {
      data.groups.forEach((g) => { const a = byG[g.id]; if (a && a[i] && out.length < n) out.push(a[i]); });
      i++;
    }
    return out;
  }

  /* 首頁插圖：首爾天際線（N 首爾塔、韓屋屋簷、漢江） */
  const HERO_ART = `<svg viewBox="0 0 520 400" role="img" aria-label="首爾天際線插圖：N首爾塔、韓屋與漢江">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity=".18"/><stop offset="1" stop-color="#FFFFFF" stop-opacity=".04"/></linearGradient>
      <linearGradient id="river" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7CA2C9" stop-opacity=".55"/><stop offset="1" stop-color="#B2D0EA" stop-opacity=".8"/></linearGradient>
    </defs>
    <rect x="10" y="10" width="500" height="380" rx="36" fill="url(#sky)" stroke="rgba(255,255,255,.25)"/>
    <circle cx="400" cy="92" r="36" fill="#FFFFFF" opacity=".9"/>
    <path d="M10 268 C 90 200, 150 210, 210 172 C 260 140, 300 150, 340 182 C 390 220, 450 200, 510 230 L510 330 L10 330 Z" fill="#7CA2C9" opacity=".55"/>
    <path d="M10 292 C 100 250, 170 262, 250 236 C 330 210, 420 250, 510 248 L510 340 L10 340 Z" fill="#3F7FB3" opacity=".7"/>
    <g fill="#FFFFFF">
      <rect x="236" y="150" width="8" height="34" rx="2"/>
      <path d="M226 150 h28 l-4 -10 h-20 z"/>
      <rect x="238" y="96" width="4" height="46"/>
      <rect x="232" y="128" width="16" height="10" rx="3"/>
      <circle cx="240" cy="92" r="4"/>
    </g>
    <g fill="#FFFFFF" opacity=".92">
      <rect x="70" y="262" width="26" height="40"/><rect x="100" y="248" width="20" height="54"/><rect x="124" y="270" width="30" height="32"/>
      <rect x="340" y="250" width="22" height="52"/><rect x="366" y="236" width="28" height="66"/><rect x="398" y="258" width="18" height="44"/><rect x="420" y="268" width="30" height="34"/>
    </g>
    <g>
      <path d="M150 292 q 40 -28 80 -30 q 40 2 80 30 z" fill="#FFFFFF"/>
      <path d="M140 296 q 12 -6 20 -4 h 140 q 8 -2 20 4 l -6 6 h -168 z" fill="#FFFFFF"/>
      <rect x="168" y="302" width="124" height="26" fill="#E8F0F8"/>
      <rect x="182" y="308" width="16" height="20" fill="#7CA2C9"/><rect x="222" y="308" width="16" height="20" fill="#7CA2C9"/><rect x="262" y="308" width="16" height="20" fill="#7CA2C9"/>
    </g>
    <path d="M10 330 H510 V354 a36 36 0 0 1 -36 36 H46 a36 36 0 0 1 -36 -36 Z" fill="url(#river)"/>
    <path d="M60 352 h60 M180 364 h80 M320 350 h70 M420 368 h50" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" opacity=".7"/>
    <g transform="translate(410 300)"><circle r="20" fill="#FFFFFF"/><path d="M0 9 s-11 -6.5 -11 -13.5 c0 -3.6 2.7 -6 5.6 -6 2.4 0 4.2 1.4 5.4 3.4 1.2 -2 3 -3.4 5.4 -3.4 2.9 0 5.6 2.4 5.6 6 0 7 -11 13.5 -11 13.5z" fill="#E74587"/></g>
    <g transform="translate(96 214)"><circle r="17" fill="#FFFFFF"/><path d="M-6 -6 l13 6 l-13 6 z" fill="#00558C"/></g>
  </svg>`;

  KT.heroArt = HERO_ART;

  function groupGrid() {
    return `<div class="group-grid">${data.groups.map((g) => {
      const list = data.spots.filter((s) => s.groups.includes(g.id));
      return `<a class="group-card" href="#/group/${encodeURIComponent(g.id)}" data-initial="${esc(g.name.slice(0, 1).toUpperCase())}">
        <span class="group-name">${esc(g.name)}</span>
        <span class="group-count">${list.length} 個相關地點</span>
        ${KT.catBar(list)}
      </a>`;
    }).join("")}</div>`;
  }

  /* ---------- 團體探索 ---------- */
  KT.route("groups", function (view) {
    view.innerHTML = `<div class="wrap page">
      <div class="page-head"><span class="eyebrow">Groups</span><h1>團體探索</h1><p>目前收錄 ${data.groups.length} 個團體。色條代表各類地點的比例：
        ${data.categories.map((c) => `<span class="chip chip-${c.id} chip-dot">${esc(c.short)}</span>`).join(" ")}</p></div>
      ${groupGrid()}
      <p class="muted small" style="margin-top:24px">之後在 Excel 新增其他團體的資料並重新轉檔，這裡會自動出現新的團體。</p>
    </div>`;
    window.scrollTo(0, 0);
  });

  /* ---------- 單一團體 ---------- */
  KT.route("group", function (view, [gid], query) {
    const g = data.groupById[gid];
    if (!g) return notFound(view, "找不到這個團體");
    const all = data.spots.filter((s) => s.groups.includes(g.id));
    const cc = KT.countBy(all, (s) => s.categories);
    const cat = data.catById[query.c] ? query.c : "";
    const list = cat ? all.filter((s) => s.categories.includes(cat)) : all;
    const areas = KT.countBy(all, (s) => s.area || "地區未提供");
    view.innerHTML = `<div class="wrap page">
      <nav class="crumbs" aria-label="位置"><a href="#/">首頁</a><span aria-hidden="true">/</span><a href="#/groups">團體探索</a><span aria-hidden="true">/</span><span>${esc(g.name)}</span></nav>
      <div class="group-hero" data-initial="${esc(g.name.slice(0, 1).toUpperCase())}">
        <h1>${esc(g.name)}</h1>
        <p>${all.length} 個相關地點，分布在 ${Object.keys(areas).map(esc).join("、")}</p>
        <div class="stats">${data.categories.filter((c) => cc[c.id]).map((c) => `<span>${esc(c.short)} ${cc[c.id]}</span>`).join("")}</div>
      </div>
      <div class="tabs" role="tablist" aria-label="依類型篩選">
        <a class="tab${cat ? "" : " on"}" href="#/group/${g.id}" role="tab" aria-selected="${!cat}">全部 <span class="n">${all.length}</span></a>
        ${data.categories.map((c) => `<a class="tab${cat === c.id ? " on" : ""}" href="#/group/${g.id}?c=${c.id}" role="tab" aria-selected="${cat === c.id}">${esc(c.name)} <span class="n">${cc[c.id] || 0}</span></a>`).join("")}
      </div>
      ${list.length ? KT.cards(list) : `<div class="empty"><h3>這個類型還沒有 ${esc(g.name)} 的地點</h3><p>可以看看其他類型，或之後補充資料。</p><a class="btn" href="#/group/${g.id}">看全部地點</a></div>`}
      <p style="margin-top:24px"><a class="btn btn-ghost" href="#/explore?g=${g.id}">${icon("filter")}用更多條件篩選 ${esc(g.name)} 的地點</a></p>
    </div>`;
    if (!query._keep) window.scrollTo(0, 0);
  });

  /* ---------- 找景點（搜尋與篩選） ---------- */
  const list = (v) => (v ? v.split(",").filter(Boolean) : []);
  function stateFrom(query) {
    return { q: query.q || "", g: list(query.g), c: list(query.c), a: list(query.a), k: query.k === "1", sort: query.sort || "" };
  }
  function hashOf(st) {
    const p = new URLSearchParams();
    if (st.q) p.set("q", st.q);
    if (st.g.length) p.set("g", st.g.join(","));
    if (st.c.length) p.set("c", st.c.join(","));
    if (st.a.length) p.set("a", st.a.join(","));
    if (st.k) p.set("k", "1");
    if (st.sort) p.set("sort", st.sort);
    const s = p.toString();
    return "#/explore" + (s ? "?" + s : "");
  }
  function filterSpots(st, skip) {
    return data.spots.filter((s) =>
      KT.matchQuery(s, st.q) &&
      (skip === "g" || !st.g.length || s.groups.some((x) => st.g.includes(x))) &&
      (skip === "c" || !st.c.length || s.categories.some((x) => st.c.includes(x))) &&
      (skip === "a" || !st.a.length || st.a.includes(s.area || "未提供")) &&
      (!st.k || s.kakaoUrl));
  }
  function sortSpots(arr, how) {
    const a = arr.slice();
    if (how === "name") a.sort((x, y) => x.nameZh.localeCompare(y.nameZh, "zh-Hant"));
    else if (how === "area") a.sort((x, y) => (data.areas.indexOf(x.area) + 1 || 99) - (data.areas.indexOf(y.area) + 1 || 99));
    return a;
  }

  KT.route("explore", function (view, _p, query) {
    const st = stateFrom(query);
    const results = sortSpots(filterSpots(st), st.sort);
    const cnt = (key, fn) => KT.countBy(filterSpots(st, key), fn);
    const gc = cnt("g", (s) => s.groups), cc = cnt("c", (s) => s.categories), ac = cnt("a", (s) => s.area || "未提供");
    const areaOpts = data.areas.concat(data.spots.some((s) => !s.area) ? ["未提供"] : []);
    const opt = (key, id, label) => {
      const on = st[key].includes(id);
      const n = { g: gc, c: cc, a: ac }[key][id] || 0;
      return `<button type="button" class="fopt${on ? " on" : ""}" data-k="${key}" data-v="${esc(id)}" aria-pressed="${on}"${!n && !on ? " disabled" : ""}>${esc(label)} <span class="n">${n}</span></button>`;
    };
    const activeCount = st.g.length + st.c.length + st.a.length + (st.k ? 1 : 0);
    const activeTags = []
      .concat(st.g.map((v) => ["g", v, (data.groupById[v] || { name: v }).name]))
      .concat(st.c.map((v) => ["c", v, (data.catById[v] || { short: v }).short]))
      .concat(st.a.map((v) => ["a", v, v]))
      .concat(st.k ? [["k", "1", "有 Kakao Map 連結"]] : []);

    const prevScroll = view.dataset.route === "explore" ? window.scrollY : 0;
    const filtersOpen = !!KT.$(".filters.open");
    const hadFocus = document.activeElement && document.activeElement.id === "q";

    view.dataset.route = "explore";
    view.innerHTML = `<div class="wrap page">
      <div class="page-head"><span class="eyebrow">Explore</span><h1>找景點</h1><p>用團體、景點名稱（中文或韓文）、類型與地區，組合條件找到想去的地方。</p></div>
      <form class="searchbar" id="sform" role="search">
        ${icon("search")}
        <label class="sr-only" for="q">搜尋</label>
        <input id="q" type="search" value="${esc(st.q)}" placeholder="例如：aespa、景福宮、경복궁、聖水、咖啡" autocomplete="off">
        ${st.q ? '<button type="button" class="clear-q" id="clearQ">清除</button>' : ""}
        <button class="btn" type="submit">搜尋</button>
      </form>
      <div class="explore">
        <aside class="filters${filtersOpen ? " open" : ""}" id="filters" aria-label="篩選條件">
          <h2>篩選條件 ${activeCount ? '<button type="button" id="clearAll">全部清除</button>' : ""}</h2>
          <div class="fgroup"><h3>團體</h3><div class="fopts">${data.groups.map((g) => opt("g", g.id, g.name)).join("")}</div></div>
          <div class="fgroup"><h3>景點類型</h3><div class="fopts">${data.categories.map((c) => opt("c", c.id, c.short)).join("")}</div></div>
          <div class="fgroup"><h3>韓國地區</h3><div class="fopts">${areaOpts.map((a) => opt("a", a, a === "未提供" ? "地區未提供" : a)).join("")}</div></div>
          <div class="fgroup"><h3>其他</h3><label class="fcheck"><input type="checkbox" id="onlyK"${st.k ? " checked" : ""}>只看有 Kakao Map 連結</label></div>
        </aside>
        <div>
          <div class="result-bar">
            <span class="count" aria-live="polite">找到 <b>${results.length}</b> 個地點</span>
            <div style="display:flex;gap:8px;align-items:center">
              <button type="button" class="btn btn-ghost btn-sm filter-toggle" id="ftoggle" aria-controls="filters" aria-expanded="${filtersOpen}">${icon("filter")}篩選${activeCount ? `（${activeCount}）` : ""}</button>
              <label class="sr-only" for="sort">排序</label>
              <select id="sort">
                <option value="">依團體排列</option>
                <option value="area"${st.sort === "area" ? " selected" : ""}>依地區排列</option>
                <option value="name"${st.sort === "name" ? " selected" : ""}>依名稱排列</option>
              </select>
            </div>
          </div>
          ${activeTags.length ? `<div class="active-filters">${activeTags.map(([k, v, l]) => `<button type="button" data-rm="${k}" data-v="${esc(v)}" aria-label="移除條件 ${esc(l)}">${esc(l)}</button>`).join("")}</div>` : ""}
          ${results.length ? KT.cards(results) : `<div class="empty">${icon("search", "empty-ico")}<h3>沒有符合條件的地點</h3><p>試試減少篩選條件，或換個關鍵字（中文、韓文名稱都可以搜尋）。</p><a class="btn" href="#/explore">清除所有條件</a></div>`}
        </div>
      </div>
    </div>`;

    const update = (patch) => {
      const n = Object.assign({}, st, patch);
      history.replaceState(null, "", hashOf(n));
      KT.render();
    };
    KT.$("#sform").addEventListener("submit", (e) => { e.preventDefault(); update({ q: KT.$("#q").value.trim() }); });
    // 輸入時即時搜尋（稍微延遲，避免每個字都重畫）
    let t;
    KT.$("#q").addEventListener("input", (e) => { clearTimeout(t); t = setTimeout(() => update({ q: e.target.value.trim() }), 350); });
    const cq = KT.$("#clearQ"); if (cq) cq.addEventListener("click", () => update({ q: "" }));
    const ca = KT.$("#clearAll"); if (ca) ca.addEventListener("click", () => update({ g: [], c: [], a: [], k: false }));
    KT.$("#onlyK").addEventListener("change", (e) => update({ k: e.target.checked }));
    KT.$("#sort").addEventListener("change", (e) => update({ sort: e.target.value }));
    KT.$("#ftoggle").addEventListener("click", (e) => {
      const f = KT.$("#filters"); f.classList.toggle("open"); e.currentTarget.setAttribute("aria-expanded", f.classList.contains("open"));
    });
    KT.$$(".fopt").forEach((b) => b.addEventListener("click", () => {
      const k = b.dataset.k, v = b.dataset.v;
      const arr = st[k].includes(v) ? st[k].filter((x) => x !== v) : st[k].concat(v);
      update({ [k]: arr });
    }));
    KT.$$("[data-rm]").forEach((b) => b.addEventListener("click", () => {
      const k = b.dataset.rm, v = b.dataset.v;
      update(k === "k" ? { k: false } : { [k]: st[k].filter((x) => x !== v) });
    }));
    if (hadFocus) { const q = KT.$("#q"); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
    window.scrollTo(0, prevScroll);
  });

  /* 舊網址相容：#/category/mv → 找景點 */
  KT.route("category", (view, [cid]) => { history.replaceState(null, "", "#/explore?c=" + encodeURIComponent(cid || "")); KT.render(); });

  /* ---------- 資料說明 ---------- */
  KT.route("about", function (view) {
    const flagged = data.spots.filter((s) => s.flags.length);
    view.innerHTML = `<div class="wrap page"><div class="prose">
      <div class="page-head"><span class="eyebrow">About</span><h1>資料說明</h1></div>
      <p>K-Trip 的景點資料來自專題成員整理的 Excel 檔案，目前收錄 ${data.groups.length} 個團體、${data.spots.length} 個地點。</p>
      <h2>資料原則</h2>
      <ul>
        <li>韓文名稱、韓文地址與 Kakao Map 連結保留 Excel 的原始內容，不做修改。</li>
        <li>Excel 沒有填寫的欄位顯示「未提供」，不會自行補上或猜測。</li>
        <li>景點卡片沒有放實景照片，是為了避免用其他地方的照片冒充景點；封面顯示的是景點的韓文名稱。</li>
        <li>同一個地點如果和多個團體有關，會整合成一筆，並分別列出每個團體的關聯與備註。</li>
        <li>費用、營業時間、快閃店與展覽等有時效性的資訊可能變動，出發前請以官方公告為準。</li>
      </ul>
      <h2>標示說明</h2>
      <ul>
        <li><span class="chip chip-warn">類型待確認</span>：Excel 的「類型」寫法不夠明確，目前的分類尚待確認。</li>
        <li><span class="chip chip-warn">資料待確認</span>：這筆資料的欄位可能與其他列錯位，請斟酌參考。</li>
      </ul>
      <p>目前有 ${flagged.length} 個地點帶有待確認標示。</p>
      <h2>如何新增團體或景點</h2>
      <ol>
        <li>在 Excel 新增一列，填入團體名、景點名稱、韓文名稱、區域、類型、費用、地址、Kakao Map 網址與備註。</li>
        <li>執行轉檔工具（詳見專案資料夾內的 README 說明），網站資料就會更新。</li>
        <li>新團體會自動出現在團體探索頁，新景點也會自動加入搜尋與篩選。</li>
      </ol>
      <h2>收藏與行程存在哪裡？</h2>
      <p>不需要註冊登入。收藏與行程只存在你目前使用的這台裝置、這個瀏覽器中；換手機或換瀏覽器不會同步，清除瀏覽器資料也會一併清除。</p>
    </div></div>`;
    window.scrollTo(0, 0);
  });

  function notFound(view, msg) {
    view.innerHTML = `<div class="wrap page"><div class="empty">${icon("search", "empty-ico")}<h3>${esc(msg || "找不到這個頁面")}</h3><p>網址可能有誤，或資料已經更新。</p><a class="btn" href="#/">回首頁</a> <a class="btn btn-ghost" href="#/explore">找景點</a></div></div>`;
    window.scrollTo(0, 0);
  }
  KT.notFound = notFound;
  KT.route("404", (view) => notFound(view));
})();
