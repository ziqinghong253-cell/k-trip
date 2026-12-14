/* K-Trip 頁面：首頁、行程規劃精靈、方案比較、行程詳細與編輯、我的行程、想去清單 */
(function () {
  "use strict";
  const { esc, data, icon } = KT;
  const E = KT.engine, R = window.KT_REF;

  /* ---------- 儲存 ---------- */
  const DEFAULT_INPUT = { groups: [], days: 4, start: "", people: 2, arrive: "14:00", depart: "18:00",
    budget: { amount: "", currency: "TWD", scope: "person", includesFlight: false, none: false }, flight: "", areas: [], must: [] };
  function getDraft() {
    const d = Object.assign({}, DEFAULT_INPUT, KT.load("draft", {}));
    d.budget = Object.assign({}, DEFAULT_INPUT.budget, d.budget || {});
    d.groups = (d.groups || []).filter((g) => data.groupById[g]);
    d.must = (d.must || []).filter((id) => data.spotById[id]);
    return d;
  }
  const saveDraft = (d) => KT.save("draft", d);
  /* Excel 更新後，舊行程裡可能有已改名或刪除的景點：讀取時先拿掉，避免頁面出錯 */
  const cleanPlan = (p) => {
    if (p && Array.isArray(p.days)) p.days.forEach((d) => { if (Array.isArray(d.stops)) d.stops = d.stops.filter((id) => data.spotById[id]); });
    if (p && Array.isArray(p.leftovers)) p.leftovers = p.leftovers.filter((l) => l && data.spotById[l.id]);
    return p;
  };
  const getResults = () => { const r = KT.load("results", null); if (r && Array.isArray(r.plans)) r.plans.forEach(cleanPlan); return r; };
  const saveResults = (r) => KT.save("results", r);
  const getTrips = () => (KT.load("myTrips", []) || []).filter((t) => t && t.plan && t.input).map((t) => (cleanPlan(t.plan), t));
  const saveTrips = (t) => KT.save("myTrips", t);
  KT.myTripCount = () => getTrips().length;

  /* 計算用的輸入（把文字欄位轉成數字） */
  function normInput(d) {
    const b = d.budget || {};
    return Object.assign({}, d, {
      days: Math.max(2, Math.min(14, parseInt(d.days, 10) || 4)),
      people: Math.max(1, Math.min(10, parseInt(d.people, 10) || 1)),
      budget: b.none ? null : { amount: parseFloat(b.amount) || 0, currency: b.currency, scope: b.scope, includesFlight: !!b.includesFlight },
      flight: parseFloat(d.flight) || 0,
    });
  }

  /* ---------- 金額顯示 ---------- */
  const won = (n) => "₩" + KT.fmt(n);
  const twd = (n) => "NT$" + KT.fmt(E.toTWD(n));
  const range = (lo, hi) => (Math.round(lo / 1000) === Math.round(hi / 1000) ? won(lo) : `${won(lo)}–${KT.fmt(hi)}`);
  const rangeTWD = (lo, hi) => (Math.round(E.toTWD(lo)) === Math.round(E.toTWD(hi)) ? twd(lo) : `${twd(lo)}–${KT.fmt(E.toTWD(hi))}`);
  function budgetBadge(plan) {
    const b = plan.budgetStatus;
    if (!b) return '<span class="chip chip-gray">未設定預算</span>';
    if (!b.over) return '<span class="chip chip-same">在預算內</span>';
    return plan.cost.perLo > E.budgetKRW(plan._input || {}) ? '<span class="chip chip-mv">超出預算</span>' : '<span class="chip chip-warn">可能超出預算</span>';
  }
  const dayDate = (input, i) => (input.start ? KT.dateLabel(KT.addDays(input.start, i)) : "");
  const dayTitle = (input, i) => `第 ${i + 1} 天` + (input.start ? `・${dayDate(input, i)}` : "");
  const zoneName = (d) => (d.zone === "seoul" ? "首爾" : R.zones[d.zone].name);

  /* ---------- 首頁 ---------- */
  KT.route("home", function (view) {
    const res = getResults();
    view.dataset.route = "home";
    view.innerHTML = `
    <section class="hero">
      <div class="wrap hero-in">
        <div>
          <span class="hero-script" aria-hidden="true">K-pop Travel</span>
          <h1><span class="ko" lang="ko">케이팝 성지순례 플래너</span>和喜歡的偶像，一起去更遠的地方<br>選好團體，自動排好你的追星行程</h1>
          <p class="hero-lead">告訴 K-Trip 想追哪些團、去幾天、預算多少，就會從偶像景點資料庫自動排出 3 套完整行程：每日時間表、路線順序、交通、用餐、住宿區域與費用估算，讓你比較後直接帶去韓國。</p>
          <div class="hero-cta">
            <a class="btn btn-xl" href="#/plan">${icon("calendar")}開始規劃我的追星之旅</a>
            ${res ? `<a class="btn btn-xl btn-glass" href="#/results">繼續看上次的方案</a>` : `<a class="btn btn-xl btn-glass" href="#/explore">先看景點資料庫</a>`}
          </div>
          <div class="hero-hints"><span>快速開始：</span>${data.groups.map((g) => `<a href="#/plan?g=${g.id}">${esc(g.name)}</a>`).join("")}</div>
        </div>
        <div class="hero-art">${KT.heroArt}</div>
      </div>
      <div class="hero-wave"><svg viewBox="0 0 1440 70" preserveAspectRatio="none"><path d="M0 40 C 360 80, 1080 0, 1440 40 V70 H0 Z" fill="currentColor"/></svg></div>
    </section>
    <div class="wrap">
      <div class="steps-band">
        ${[["users", "1. 選團體", "可以複選，例如 aespa＋TWS"], ["wallet", "2. 天數與預算", "幾天幾夜、預算多少、含不含機票"], ["pin", "3. 地區與必去（選填）", "不選也可以，交給 K-Trip 安排"], ["star", "4. 比較 3 套方案", "追星優先、平衡、預算優先，選好再微調"]]
          .map(([ic, h, p]) => `<div class="step-tile"><span class="cat-ico">${icon(ic)}</span><h3>${h}</h3><p>${p}</p></div>`).join("")}
      </div>
      <section class="section">
        <div class="section-head"><div><span class="eyebrow">Explore Korea</span><h2>探索韓國追星景點</h2><p>依四種景點類型瀏覽資料庫</p></div><a class="more-link" href="#/explore">看全部景點 →</a></div>
        <div class="explore-cats">
          ${data.categories.map((c) => `<a class="xcat cc-${c.id}" href="#/explore?c=${encodeURIComponent(c.id)}"><i class="x-dot" aria-hidden="true"></i><b>${esc(c.short)}</b><p>${esc(c.desc)}</p><em>${data.spots.filter((s) => s.categories.includes(c.id)).length} 個地點 →</em></a>`).join("")}
        </div>
      </section>
      <section class="section">
        <div class="section-head"><div><h2>每套行程都包含</h2><p>不只是景點清單，而是可以照著走的完整規劃</p></div></div>
        <div class="feature-band">
          <div class="feature"><span class="f-ico">${icon("calendar")}</span><div><h3>每日時間表</h3><p>建議抵達時間、停留時間、午晚餐與休息時間，起點終點都是住宿。</p></div></div>
          <div class="feature"><span class="f-ico">${icon("map")}</span><div><h3>順路的路線</h3><p>同一區或相鄰區的景點排在同一天，避免來回跑；每站都有 Kakao Map 連結。</p></div></div>
          <div class="feature"><span class="f-ico">${icon("wallet")}</span><div><h3>住宿與費用</h3><p>推薦住宿區域與原因，分項估算住宿、交通、餐飲、門票，標明哪些是估算。</p></div></div>
        </div>
      </section>
      <section class="section">
        <div class="notice notice-info">${icon("info")}<span>K-Trip 只會使用資料庫裡已收集的偶像景點，不會自己編造地點。移動時間、住宿與餐飲價格是依公開資料整理的估算，營業時間與活動資訊請出發前再確認。</span></div>
      </section>
    </div>`;
    // 選用：放一張主視覺照片到 assets/hero.jpg，首頁就會自動改用照片當背景；沒有就用畫出來的夜景
    const heroEl = view.querySelector(".hero"), img = new Image();
    img.onload = () => { heroEl.style.setProperty("--hero-photo", "url(assets/hero.jpg)"); heroEl.classList.add("has-photo"); };
    img.src = "assets/hero.jpg";
    window.scrollTo(0, 0);
  });

  /* ---------- 規劃精靈 ---------- */
  let step = 1;
  KT.route("plan", function (view, _p, query) {
    const d = getDraft();
    if (query.g && data.groupById[query.g] && !d.groups.includes(query.g)) { d.groups = d.groups.concat(query.g); saveDraft(d); history.replaceState(null, "", "#/plan"); step = 1; }
    if (query.step) { step = Math.min(3, Math.max(1, +query.step || 1)); history.replaceState(null, "", "#/plan"); }
    if (step > 1 && !d.groups.length) step = 1;
    view.dataset.route = "plan";
    const routable = (gid) => data.spots.filter((s) => s.groups.includes(gid) && E.where(s)).length;
    const stepNames = ["選團體", "天數與預算", "地區與必去"];
    const head = `<div class="wizard-head">
      <span class="eyebrow">Trip Planner</span><h1>規劃我的追星之旅</h1>
      <ol class="wizard-steps">${stepNames.map((n, i) => `<li class="${i + 1 === step ? "on" : i + 1 < step ? "done" : ""}"><button type="button" data-step="${i + 1}"${i + 1 > step && !d.groups.length ? " disabled" : ""}><b>${i + 1}</b><span>${n}</span></button></li>`).join("")}</ol>
    </div>`;
    let body = "";
    if (step === 1) {
      body = `<section class="panel">
        <h2>想去哪些團體的景點？<span class="muted small" style="font-weight:400">可以複選</span></h2>
        <div class="pick-grid">${data.groups.map((g) => {
          const on = d.groups.includes(g.id), n = routable(g.id), all = data.spots.filter((s) => s.groups.includes(g.id)).length;
          return `<button type="button" class="pick-card${on ? " on" : ""}" data-g="${g.id}" aria-pressed="${on}"><span class="pc-check">${on ? "✓" : ""}</span><b>${esc(g.name)}</b><span>${n} 個可排入行程的景點${all > n ? `<br><small>另有 ${all - n} 個暫時無法排入</small>` : ""}</span></button>`;
        }).join("")}</div>
        <p class="muted small" style="margin-top:14px">之後在 Excel 新增團體並重新轉檔，這裡會自動出現。</p>
      </section>`;
    } else if (step === 2) {
      const b = d.budget;
      const presets = [[3, "3 天 2 夜"], [4, "4 天 3 夜"], [5, "5 天 4 夜"], [7, "7 天 6 夜"]];
      body = `<section class="panel">
        <h2>旅遊天數</h2>
        <div class="seg">${presets.map(([n, l]) => `<button type="button" class="seg-btn${+d.days === n ? " on" : ""}" data-days="${n}">${l}</button>`).join("")}
          <label class="seg-custom">自訂 <input id="wDays" type="number" min="2" max="14" value="${esc(d.days)}" aria-label="自訂天數"> 天</label></div>
        <div class="form-grid" style="margin-top:18px">
          <div class="field"><label for="wStart">出發日期（選填）</label><input id="wStart" type="date" value="${esc(d.start)}"></div>
          <div class="field"><label for="wPeople">人數</label><input id="wPeople" type="number" min="1" max="10" value="${esc(d.people)}"></div>
          <div class="field"><label for="wArrive">第一天抵達仁川機場</label><input id="wArrive" type="time" value="${esc(d.arrive)}"></div>
          <div class="field"><label for="wDepart">最後一天回程起飛</label><input id="wDepart" type="time" value="${esc(d.depart)}"></div>
        </div>
      </section>
      <section class="panel">
        <h2>預算</h2>
        <label class="fcheck"><input type="checkbox" id="wNoBudget"${b.none ? " checked" : ""}> 先不設定預算（依一般旅遊花費安排）</label>
        <div id="budgetBox" ${b.none ? "hidden" : ""}>
          <div class="form-grid" style="margin-top:14px">
            <div class="field"><label for="wAmt">預算金額</label><input id="wAmt" type="number" min="0" inputmode="numeric" value="${esc(b.amount)}" placeholder="例如 25000"></div>
            <div class="field"><label for="wCur">幣別</label><select id="wCur"><option value="TWD"${b.currency === "TWD" ? " selected" : ""}>新台幣 NT$</option><option value="KRW"${b.currency === "KRW" ? " selected" : ""}>韓元 ₩</option></select></div>
            <div class="field"><label for="wScope">這是</label><select id="wScope"><option value="person"${b.scope === "person" ? " selected" : ""}>每人的預算</option><option value="all"${b.scope === "all" ? " selected" : ""}>全部人加起來的預算</option></select></div>
          </div>
          <fieldset class="q-box"><legend>這筆預算有包含機票嗎？</legend>
            <label class="fcheck"><input type="radio" name="wFlight" value="no"${!b.includesFlight ? " checked" : ""}> 不包含機票（只算在韓國的花費）</label>
            <label class="fcheck"><input type="radio" name="wFlight" value="yes"${b.includesFlight ? " checked" : ""}> 包含機票</label>
            <div class="field" id="flightBox" style="margin-top:10px;max-width:320px" ${b.includesFlight ? "" : "hidden"}><label for="wFlightAmt">每人機票金額（請填你查到的價格，${b.currency === "KRW" ? "韓元" : "新台幣"}）</label><input id="wFlightAmt" type="number" min="0" value="${esc(d.flight)}"></div>
          </fieldset>
          <p class="muted small" style="margin-top:10px">新台幣以 1 韓元 ≈ ${E.rateText()} 新台幣換算（${KT.rateLabel()}），可在「旅遊工具 → 韓元換算」查看或修改。</p>
        </div>
      </section>`;
    } else {
      const inp = normInput(d);
      const cand = E.candidates(Object.assign({}, inp, { areas: [], must: [] }));
      const areaCount = KT.countBy(cand.ok.map((c) => c.w), (w) => E.areaKey(w));
      const opts = E.areaOptions().filter((a) => areaCount[a.key]);
      const wish = KT.favs().map((f) => f.id).filter((id) => cand.ok.some((c) => c.s.id === id) && !d.must.includes(id));
      body = `<section class="panel">
        <h2>想去的地區（選填，可複選）</h2>
        <p class="muted small">不選就交給 K-Trip 依天數決定。首爾以外的地區需要較長的交通時間。</p>
        <div class="fopts" style="margin-top:12px">${opts.map((a) => { const on = d.areas.includes(a.key); return `<button type="button" class="fopt${on ? " on" : ""}" data-area="${a.key}" aria-pressed="${on}">${esc(a.name)} <span class="n">${areaCount[a.key]}</span></button>`; }).join("")}</div>
      </section>
      <section class="panel">
        <h2>必去景點（選填）</h2>
        <p class="muted small">勾選的景點每套方案都會盡量排入；排不進去時會告訴你原因。${wish.length ? `<button type="button" class="btn btn-soft btn-sm" id="useWish" style="margin-left:6px">${icon("heart")}加入想去清單裡的 ${wish.length} 個景點</button>` : ""}</p>
        <div class="must-list">${d.groups.map((gid) => {
          const list = cand.ok.filter((c) => c.s.groups.includes(gid));
          return `<div class="must-group"><h3>${esc(data.groupById[gid].name)}</h3>${list.map((c) => {
            const on = d.must.includes(c.s.id);
            return `<label class="pick"><input type="checkbox" data-must="${esc(c.s.id)}"${on ? " checked" : ""}><span><b>${esc(c.s.nameZh)}</b><small>${esc(E.placeLabel(c.w))}${c.s.categories.length ? "・" + esc(c.s.categories.map((x) => data.catById[x].short).join("、")) : ""}</small></span></label>`;
          }).join("")}</div>`;
        }).join("")}</div>
        <div id="conflicts"></div>
      </section>`;
    }
    const nav = `<div class="wizard-nav">
      ${step > 1 ? `<button class="btn btn-ghost" id="wBack">← 上一步</button>` : "<span></span>"}
      ${step < 3 ? `<button class="btn" id="wNext"${!d.groups.length ? " disabled" : ""}>下一步 →</button>` : `<button class="btn btn-xl" id="wGo">${icon("star")}產生 3 套行程</button>`}
    </div>`;
    view.innerHTML = `<div class="wrap page wizard">${head}${body}${nav}</div>`;

    const rerender = () => { saveDraft(d); const y = window.scrollY; KT.render(); window.scrollTo(0, y); };
    KT.$$("[data-step]").forEach((b) => b.addEventListener("click", () => { step = +b.dataset.step; saveDraft(d); KT.render(); }));
    KT.$$("[data-g]").forEach((b) => b.addEventListener("click", () => {
      const g = b.dataset.g;
      d.groups = d.groups.includes(g) ? d.groups.filter((x) => x !== g) : d.groups.concat(g);
      rerender();
    }));
    const bind = (id, fn, ev) => { const el = KT.$(id); if (el) el.addEventListener(ev || "change", (e) => { fn(e.target); saveDraft(d); }); };
    KT.$$("[data-days]").forEach((b) => b.addEventListener("click", () => { d.days = +b.dataset.days; rerender(); }));
    bind("#wDays", (t) => { let n = parseInt(t.value, 10); if (!(n >= 2)) n = 2; if (n > 14) { n = 14; KT.toast("最多 14 天"); } d.days = n; rerender(); });
    bind("#wStart", (t) => (d.start = t.value));
    bind("#wPeople", (t) => (d.people = Math.max(1, Math.min(10, parseInt(t.value, 10) || 1))));
    bind("#wArrive", (t) => (d.arrive = t.value || "14:00"));
    bind("#wDepart", (t) => (d.depart = t.value || "18:00"));
    bind("#wNoBudget", (t) => { d.budget.none = t.checked; KT.$("#budgetBox").hidden = t.checked; });
    bind("#wAmt", (t) => (d.budget.amount = t.value), "input");
    bind("#wCur", (t) => { d.budget.currency = t.value; rerender(); });
    bind("#wScope", (t) => (d.budget.scope = t.value));
    KT.$$('[name="wFlight"]').forEach((r) => r.addEventListener("change", () => { d.budget.includesFlight = r.value === "yes"; KT.$("#flightBox").hidden = !d.budget.includesFlight; saveDraft(d); }));
    bind("#wFlightAmt", (t) => (d.flight = t.value), "input");
    KT.$$("[data-area]").forEach((b) => b.addEventListener("click", () => { const a = b.dataset.area; d.areas = d.areas.includes(a) ? d.areas.filter((x) => x !== a) : d.areas.concat(a); rerender(); }));
    KT.$$("[data-must]").forEach((c) => c.addEventListener("change", () => { const id = c.dataset.must; d.must = c.checked ? d.must.concat(id) : d.must.filter((x) => x !== id); saveDraft(d); showConflicts(d); }));
    const uw = KT.$("#useWish"); if (uw) uw.addEventListener("click", () => { const inp = normInput(d); const ok = new Set(E.candidates(Object.assign({}, inp, { areas: [], must: [] })).ok.map((c) => c.s.id)); d.must = [...new Set(d.must.concat(KT.favs().map((f) => f.id).filter((id) => ok.has(id))))]; rerender(); });
    const back = KT.$("#wBack"); if (back) back.addEventListener("click", () => { step--; saveDraft(d); KT.render(); window.scrollTo(0, 0); });
    const next = KT.$("#wNext"); if (next) next.addEventListener("click", () => {
      if (step === 1 && !d.groups.length) return KT.toast("請至少選一個團體");
      if (step === 2 && !d.budget.none && d.budget.amount !== "" && !(parseFloat(d.budget.amount) > 0)) return KT.toast("預算請輸入大於 0 的金額，或勾選「先不設定預算」");
      step++; saveDraft(d); KT.render(); window.scrollTo(0, 0);
    });
    const go = KT.$("#wGo"); if (go) go.addEventListener("click", () => {
      const inp = normInput(d);
      if (inp.budget && !(inp.budget.amount > 0)) inp.budget = null;
      const res = E.generate(inp);
      res.plans.forEach((p) => delete p._input);
      saveResults(res);
      KT.go("#/results");
    });
    if (step === 3) showConflicts(d);
    window.scrollTo(0, view.dataset.keepY ? window.scrollY : 0);
  });

  /* 必去景點的衝突提醒（即時） */
  function showConflicts(d) {
    const box = KT.$("#conflicts"); if (!box) return;
    const inp = normInput(d);
    const zones = {};
    d.must.forEach((id) => { const s = data.spotById[id], w = s && E.where(s); if (w && w.zone !== "seoul") (zones[w.zone] = zones[w.zone] || []).push(s); });
    const full = Math.max(0, inp.days - 2);
    const msgs = [];
    const need = Object.entries(zones).map(([z, list]) => ({ z, list, n: R.zones[z].oneWay >= 150 || R.zones[z].flight ? 2 : 1 }));
    const total = need.reduce((a, x) => a + x.n, 0);
    if (total > full) msgs.push(`必去景點分布在 ${need.map((x) => R.zones[x.z].name).join("、")}，大約需要 ${total} 個整天，但 ${inp.days} 天的行程只有 ${full} 個整天（第一天與最後一天要搭飛機）。建議增加天數，或減少首爾以外的必去景點。`);
    const seoulMust = d.must.filter((id) => { const w = E.where(data.spotById[id]); return w && w.zone === "seoul"; }).length;
    if (seoulMust > (inp.days - total) * 6) msgs.push(`首爾的必去景點有 ${seoulMust} 個，天數可能排不下。`);
    box.innerHTML = msgs.map((m) => `<div class="notice" style="margin-top:14px">${icon("alert")}<span>${esc(m)}</span></div>`).join("");
  }

  /* ---------- 方案比較 ---------- */
  KT.route("results", function (view) {
    const res = getResults();
    view.dataset.route = "results";
    if (!res || !res.plans) {
      view.innerHTML = `<div class="wrap page"><div class="empty">${icon("calendar", "empty-ico")}<h3>還沒有產生行程</h3><p>先選團體、天數與預算。</p><a class="btn" href="#/plan">開始規劃</a></div></div>`;
      return window.scrollTo(0, 0);
    }
    const inp = res.input;
    res.plans.forEach((p) => { p._input = inp; E.evaluate(p, inp); });
    const gnames = inp.groups.map((g) => (data.groupById[g] || { name: g }).name).join("、");
    const bk = E.budgetKRW(inp);
    const unr = (res.cand.unroutable || []).map((u) => data.spotById[u.id]).filter(Boolean);
    const card = (p, i) => {
      const c = p.cost, st = p.stats;
      return `<article class="plan-card plan-${p.strategy}">
        <div class="plan-top"><span class="plan-no">方案 ${String.fromCharCode(65 + i)}</span><h2>${esc(p.name)}</h2><p>${esc(p.tag)}</p></div>
        <div class="plan-body">
          <div class="plan-price"><span>預估每人</span><b>${range(c.perLo, c.perHi)}</b><small>約 ${rangeTWD(c.perLo, c.perHi)}</small>${budgetBadge(p)}</div>
          <dl class="plan-facts">
            <dt>偶像景點</dt><dd><b>${st.spots}</b> 個・${st.groupsHit}/${st.groupsAll} 團</dd>
            <dt>地區</dt><dd>${esc(st.zones.join("、"))}</dd>
            <dt>住宿</dt><dd>${esc(R.lodging[p.lodging].name)}（${p.tier === "low" ? "平價" : "中價位"}）</dd>
            <dt>移動</dt><dd>平均每天約 ${st.avgMove} 分鐘${st.farHours ? `＋長途 ${st.farHours} 小時` : ""}</dd>
          </dl>
          <ol class="plan-days">${p.days.map((d, k) => `<li><b>D${k + 1}</b><span>${d.stops.length ? esc(d.stops.slice(0, 3).map((id) => data.spotById[id].nameZh).join("・")) + (d.stops.length > 3 ? ` 等 ${d.stops.length} 個` : "") : (d.kind === "depart" ? "回程" : "自由安排")}</span>${d.zone !== "seoul" ? `<em>${esc(R.zones[d.zone].name.split("（")[0])}</em>` : ""}</li>`).join("")}</ol>
          <ul class="pc-list pros">${p.pros.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
          <ul class="pc-list cons">${p.cons.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
          ${p.warnings.length ? p.warnings.map((w) => `<div class="notice" style="margin-top:8px">${icon("alert")}<span>${esc(w)}</span></div>`).join("") : ""}
          <a class="btn" href="#/result/${i}" style="width:100%;margin-top:14px">查看完整行程 →</a>
        </div>
      </article>`;
    };
    const rows = [
      ["偶像景點數", (p) => `${p.stats.spots} 個`],
      ["涵蓋團體", (p) => `${p.stats.groupsHit}/${p.stats.groupsAll}`],
      ["沒排進去的景點", (p) => `${p.leftovers.length} 個`],
      ["地區", (p) => esc(p.stats.zones.join("、"))],
      ["住宿區域", (p) => esc(R.lodging[p.lodging].name)],
      ["住宿費（每人）", (p) => { const r = p.cost.rows.find((x) => x.key === "lodging"); return range(r.lo, r.hi); }],
      ["餐飲（每人）", (p) => { const r = p.cost.rows.find((x) => x.key === "meals"); return range(r.lo, r.hi); }],
      ["每天平均市內移動", (p) => `${p.stats.avgMove} 分`],
      ["預估總花費（每人）", (p) => `<b>${range(p.cost.perLo, p.cost.perHi)}</b>`],
      [`預估總花費（${inp.people} 人）`, (p) => range(p.cost.totalLo, p.cost.totalHi)],
      ["未計入的費用", (p) => p.cost.rows.filter((r) => r.kind === "none").map((r) => esc(r.label.replace(/^未計入：/, ""))).join("、") || "無"],
    ];
    view.innerHTML = `<div class="wrap page">
      <div class="page-head" style="display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;align-items:flex-end">
        <div><span class="eyebrow">Compare</span><h1>你的 3 套追星行程</h1>
          <p>${esc(gnames)}・${inp.days} 天 ${inp.days - 1} 夜・${inp.people} 人${inp.start ? "・" + KT.dateLabel(inp.start) + " 出發" : ""}${bk ? `・預算每人約 ${won(bk)}（${twd(bk)}）${inp.budget.includesFlight ? "，含機票" : "，不含機票"}` : "・未設定預算"}</p></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn btn-ghost" href="#/plan?step=1">修改條件</a><button class="btn btn-soft" id="regen">重新產生</button></div>
      </div>
      ${unr.length ? `<div class="notice" style="margin-bottom:16px">${icon("alert")}<span>${unr.length} 個景點缺地址，或所在地區（例如大邱）的交通資訊尚未整理，暫時無法排入路線：${esc(unr.map((s) => s.nameZh).join("、"))}。</span></div>` : ""}
      <div class="plan-grid">${res.plans.map(card).join("")}</div>
      <section class="section">
        <div class="section-head"><div><h2>方案比較表</h2><p>金額為韓元，依參考資料估算</p></div></div>
        <div class="scroll"><table class="cmp-table"><thead><tr><th></th>${res.plans.map((p, i) => `<th>方案 ${String.fromCharCode(65 + i)}<br>${esc(p.name)}</th>`).join("")}</tr></thead>
        <tbody>${rows.map(([l, f]) => `<tr><th>${esc(l)}</th>${res.plans.map((p) => `<td>${f(p)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
      </section>
    </div>`;
    KT.$("#regen").addEventListener("click", () => {
      const sig = (rr) => JSON.stringify(rr.plans.map((p) => p.days.map((d) => d.stops)));
      const before = sig(res);
      const r = E.generate(Object.assign({}, inp, { seed: (Date.now() % 100000) + 1 }));
      r.plans.forEach((p) => delete p._input);
      saveResults(r); KT.render();
      KT.toast(sig(r) === before ? "所有符合條件的景點都已排入，重新產生的結果相同" : "已重新產生，部分景點與順序有變化");
    });
    window.scrollTo(0, 0);
  });

  /* ---------- 行程詳細（方案或已儲存的行程） ---------- */
  KT.route("result", (view, [i]) => {
    const res = getResults();
    const plan = res && res.plans && res.plans[+i];
    if (!plan) return KT.go("#/results");
    renderDetail(view, {
      plan, input: res.input, kind: "result", idx: +i,
      save: () => { delete plan._input; saveResults(res); },
    });
  });
  KT.route("trip", (view, [id]) => {
    const trips = getTrips();
    if (!id) return myTrips(view, trips);
    const t = trips.find((x) => x.id === id);
    if (!t) return KT.notFound(view, "找不到這個行程");
    renderDetail(view, { plan: t.plan, input: t.input, kind: "trip", trip: t, save: () => { delete t.plan._input; t.updatedAt = Date.now(); saveTrips(trips); } });
  });

  function renderDetail(view, ctx) {
    const { plan, input } = ctx;
    E.evaluate(plan, input);
    const sch = E.schedule(plan, input);
    const c = plan.cost, L = R.lodging[plan.lodging];
    const prevY = view.dataset.route === "detail" ? window.scrollY : 0;
    view.dataset.route = "detail";
    const sel = ctx.kind === "trip" ? (ctx.trip.ui || {}) : {};
    let dayIdx = typeof view._day === "number" && view._dayKey === key() ? view._day : -1;
    if (!view._maps || view._dayKey !== key()) view._maps = new Set();
    const openMaps = view._maps;
    function key() { return ctx.kind + (ctx.idx != null ? ctx.idx : ctx.trip.id); }
    const kindTag = { known: ["已知", "chip-same"], est: ["估算", "chip-official"], none: ["未計入", "chip-warn"] };
    const bk = E.budgetKRW(input);

    const itemHtml = (it, d, di) => {
      const time = `<span class="tl-time">${E.toHHMM(it.t)}</span>`;
      if (it.k !== "stop") {
        const ic = { move: "train", meal: "coin", hotel: "home", free: "star", rest: "heart" }[it.k] || "info";
        return `<li class="tl tl-${it.k}">${time}<span class="tl-dot">${icon(ic)}</span><div class="tl-body"><b>${esc(it.title)}</b>${it.dur && it.k !== "hotel" ? `<span class="muted small">・${it.dur} 分</span>` : ""}${it.note ? `<p class="muted small">${esc(it.note)}</p>` : ""}</div></li>`;
      }
      const s = data.spotById[it.id];
      const j = d.stops.indexOf(it.id);
      const w = E.where(s), k = KT.safeUrl(s.kakaoUrl), t = E.ticket(s);
      return `<li class="tl tl-stop">${time}<span class="tl-dot tl-num">${j + 1}</span>
        <div class="tl-body stop-card">
          <div class="sc-head"><div>
            <h4><a href="#/spot/${encodeURIComponent(s.id)}">${esc(s.nameZh)}</a></h4>
            <div class="ko muted small" lang="ko">${esc(s.nameKo || "")}</div>
            <div class="card-chips" style="padding-top:6px">${s.groupNames.map((n) => `<span class="chip chip-group">${esc(n)}</span>`).join("")}${s.categories.map(KT.catChip).join("")}${it.meal ? '<span class="chip chip-variety">當作正餐</span>' : ""}</div>
          </div>
          <div class="stop-ctrl no-print">
            <button class="icon-btn" data-op="up" data-d="${di}" data-j="${j}" title="往前" aria-label="往前"${j === 0 ? " disabled" : ""}>${icon("up")}</button>
            <button class="icon-btn" data-op="down" data-d="${di}" data-j="${j}" title="往後" aria-label="往後"${j === d.stops.length - 1 ? " disabled" : ""}>${icon("down")}</button>
            <button class="icon-btn" data-op="swap" data-d="${di}" data-j="${j}" title="換一個景點" aria-label="換一個景點">${icon("swap")}</button>
            <button class="icon-btn" data-op="move" data-d="${di}" data-j="${j}" title="移到其他天" aria-label="移到其他天">${icon("calendar")}</button>
            <button class="icon-btn" data-op="rm" data-d="${di}" data-j="${j}" title="從行程刪除" aria-label="從行程刪除">${icon("trash")}</button>
          </div></div>
          <p class="why-line">${esc(KT.whyLine(s))}</p>
          <dl class="sc-info">
            <dt>建議停留</dt><dd>約 ${it.dur} 分鐘（估算）</dd>
            <dt>費用</dt><dd>${t.text ? esc(t.text) : '<span class="na">未提供</span>'}</dd>
            <dt>地址</dt><dd lang="ko">${s.addressKo ? `${esc(s.addressKo)} <a href="#" data-copy="${esc(s.id)}" class="small">複製</a>` : `<span class="na">未提供${w && w.approx ? "，請用韓文名稱在地圖 App 搜尋" : ""}</span>`}</dd>
          </dl>
          <div class="sc-links">${k ? `<a class="btn btn-sm kakao-mini" href="${esc(k)}" target="_blank" rel="noopener noreferrer">${KT.kakaoIcon}Kakao Map</a>` : '<span class="muted small">沒有 Kakao Map 連結</span>'}${KT.map.enabled() ? `<button class="btn btn-ghost btn-sm no-print" data-near="${esc(s.id)}">🏪 附近便利商店／廁所</button>` : ""}<span class="muted small">出發前請確認營業時間</span></div>
          ${s.flags.filter((f) => f !== "類型待確認").length ? `<div class="notice" style="margin-top:8px">${icon("alert")}<span>${esc(s.flags.join("；"))}</span></div>` : ""}
        </div></li>`;
    };

    const dayHtml = (sd, di) => {
      const d = plan.days[di];
      const route = [d.zone === "seoul" ? L.name : (d.part === "back" ? R.zones[d.zone].name + "住宿" : "首爾")]
        .concat(d.stops.map((id) => data.spotById[id].nameZh))
        .concat([d.kind === "depart" ? "仁川機場" : d.zone !== "seoul" && d.part === "go" ? R.zones[d.zone].name + "住宿" : L.name]);
      return `<section class="day-sec" id="day-${di}">
        <div class="day-title"><div><h3>${esc(dayTitle(input, di))}</h3><p class="muted small">${esc(zoneName(d))}${d.zone !== "seoul" ? (d.part === "daytrip" ? "・當天來回" : d.part === "go" ? "・去程並在當地住一晚" : "・回首爾") : ""}・${d.stops.length} 個景點・${E.toHHMM(sd.items[0] ? sd.items[0].t : 0)}–${E.toHHMM(sd.endT)}</p></div>
          <div class="no-print" style="display:flex;gap:8px;flex-wrap:wrap">${KT.map.enabled() && d.stops.length ? `<button class="btn btn-soft btn-sm map-btn" data-map="${di}">${icon("map")}${openMaps.has(di) ? "收起地圖" : "路線地圖"}</button>` : ""}<button class="btn btn-ghost btn-sm" data-add="${di}">${icon("plus")}加入景點</button>${d.stops.length > 2 ? `<button class="btn btn-ghost btn-sm" data-auto="${di}">依路線自動排序</button>` : ""}</div></div>
        ${sd.overflow > 0 ? `<div class="notice" style="margin-bottom:10px">${icon("alert")}<span>這天超出預計時間約 ${sd.overflow} 分鐘，建議刪除或移走一個景點。</span></div>` : ""}
        ${openMaps.has(di) && d.stops.length ? `<div class="map-box map-day" data-mapbox="${di}"></div>` : ""}
        <div class="route-line" aria-label="路線順序">${route.map((r, k) => `<span class="${k === 0 || k === route.length - 1 ? "rl-end" : ""}">${esc(r)}</span>`).join('<i aria-hidden="true">→</i>')}</div>
        <ol class="timeline">${sd.items.map((it) => itemHtml(it, d, di)).join("")}</ol>
      </section>`;
    };

    const lodgingOpts = Object.entries(R.lodging).map(([k, l]) => `<option value="${k}"${k === plan.lodging ? " selected" : ""}>${esc(l.name)}</option>`).join("");
    const lr = L[plan.tier] || L.mid;
    view.innerHTML = `<div class="wrap page">
      <nav class="crumbs no-print" aria-label="位置"><a href="#/">首頁</a><span aria-hidden="true">/</span>${ctx.kind === "trip" ? `<a href="#/trip">我的行程</a>` : `<a href="#/results">方案比較</a>`}<span aria-hidden="true">/</span><span>${esc(ctx.kind === "trip" ? ctx.trip.name : plan.name)}</span></nav>
      <div class="detail-head">
        <div><span class="eyebrow">${esc(plan.name)}</span>
          <h1>${esc(ctx.kind === "trip" ? ctx.trip.name : input.groups.map((g) => data.groupById[g].name).join("＋") + " 追星行")}</h1>
          <p class="muted">${input.days} 天 ${input.days - 1} 夜・${input.people} 人${input.start ? `・${KT.dateLabel(input.start)} – ${KT.dateLabel(KT.addDays(input.start, input.days - 1))}` : ""}・${plan.stats.spots} 個偶像景點</p></div>
        <div class="no-print" style="display:flex;gap:8px;flex-wrap:wrap">
          ${ctx.kind === "result" ? `<button class="btn" id="saveTrip">${icon("heart")}儲存到我的行程</button>` : `<button class="btn btn-ghost" id="rename">${icon("edit")}改名稱</button>`}
          ${KT.inFrame ? "" : `<button class="btn btn-ghost" id="print">${icon("print")}列印</button>`}
          <button class="btn btn-ghost" id="copyText">${icon("copy")}複製文字版</button>
        </div>
      </div>
      ${plan.warnings.map((w) => `<div class="notice" style="margin-top:10px">${icon("alert")}<span>${esc(w)}</span></div>`).join("")}

      <div class="detail-grid">
        <div>
          <div class="day-tabs no-print" role="tablist" aria-label="選擇日期">
            <button class="day-tab${dayIdx === -1 ? " on" : ""}" data-day="-1"><b>全部</b><span>${input.days} 天</span></button>
            ${plan.days.map((d, k) => `<button class="day-tab${dayIdx === k ? " on" : ""}" data-day="${k}"><b>Day ${k + 1}</b><span>${esc(input.start ? dayDate(input, k) : zoneName(d))}</span></button>`).join("")}
          </div>
          ${sch.days.map((sd, k) => (dayIdx === -1 || dayIdx === k ? dayHtml(sd, k) : "")).join("")}
          ${plan.leftovers.length ? `<section class="panel" style="margin-top:22px"><h2>${icon("pin")}沒排進去的景點</h2>
            <div class="related-mini">${plan.leftovers.map((l) => { const s = data.spotById[l.id]; return s ? `<div class="mini" style="justify-content:space-between"><div><b>${esc(s.nameZh)}</b><span>${esc(s.groupNames.join("・"))}・${esc(l.why)}</span></div><button class="btn btn-ghost btn-sm no-print" data-addleft="${esc(s.id)}">加入</button></div>` : ""; }).join("")}</div></section>` : ""}
        </div>
        <aside class="detail-side">
          <section class="panel">
            <h2>${icon("wallet")}費用估算（每人）</h2>
            <div class="cost-total"><b>${range(c.perLo, c.perHi)}</b><span>約 ${rangeTWD(c.perLo, c.perHi)}</span></div>
            <p class="muted small">${input.people} 人合計 ${range(c.totalLo, c.totalHi)}・每天平均每人 ${range(c.perDayLo, c.perDayHi)}</p>
            ${bk ? `<div class="budget-line ${plan.budgetStatus && plan.budgetStatus.over ? "over" : ""}">預算每人 ${won(bk)}（${twd(bk)}）${budgetBadge(Object.assign(plan, { _input: input }))}</div>` : ""}
            <table class="cost-table">${c.rows.map((r) => `<tr><td>${esc(r.label)}<span class="chip ${kindTag[r.kind][1]}">${kindTag[r.kind][0]}</span>${r.note ? `<small>${esc(r.note)}</small>` : ""}</td><td class="num">${r.kind === "none" ? "—" : range(r.lo, r.hi)}</td></tr>`).join("")}</table>
            ${input.budget && !input.budget.includesFlight ? '<p class="muted small">機票未計入（你選擇預算不含機票）。</p>' : ""}
            ${plan.budgetStatus && plan.budgetStatus.tips.length ? `<div class="tips"><b>超出預算時可以這樣調整：</b><ul>${plan.budgetStatus.tips.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>` : ""}
          </section>
          <section class="panel">
            <h2>${icon("home")}住宿建議</h2>
            <p><b>${esc(L.name)}</b>・${plan.tier === "low" ? "青旅／平價民宿" : "中價位飯店"}</p>
            <p class="muted small" style="margin-top:4px">${esc(L.why)}</p>
            <p class="small" style="margin-top:8px">每晚每間約 ${range(lr[0], lr[1])}（估算，非即時報價）</p>
            <div class="form-grid no-print" style="margin-top:12px;grid-template-columns:1fr 1fr">
              <div class="field"><label for="lArea">換住宿區域</label><select id="lArea">${lodgingOpts}</select></div>
              <div class="field"><label for="lTier">住宿等級</label><select id="lTier"><option value="low"${plan.tier === "low" ? " selected" : ""}>平價</option><option value="mid"${plan.tier === "mid" ? " selected" : ""}>中價位</option></select></div>
            </div>
            <p class="muted small" style="margin-top:8px">具體飯店與即時價格請在訂房網站查詢。首爾以外過夜時，釜山、江陵、濟州的住宿已估算；巨濟、順天、大邱、春川、坡州尚未整理。</p>
          </section>
          <section class="panel">
            <h2>${icon("map")}地圖與實用設施</h2>
            <p class="small">每個景點都有 Kakao Map 連結，可以在 App 裡查大眾運輸路線。</p>
            <p class="muted small" style="margin-top:6px">${KT.map.enabled() ? "按每天的「路線地圖」可以看景點位置與順序；每個景點的「附近便利商店／廁所」會列出 600 公尺內最近的地點。地圖只在正式網址顯示。" : "尚未設定 Kakao 金鑰，暫時不顯示地圖。"}</p>
          </section>
        </aside>
      </div>
    </div>`;

    const commit = (msg) => { ctx.save(); if (msg) KT.toast(msg); renderDetail(view, ctx); };
    view._dayKey = key();
    KT.$$("[data-day]").forEach((b) => b.addEventListener("click", () => { view._day = +b.dataset.day; renderDetail(view, ctx); }));
    KT.$$("[data-op]").forEach((b) => b.addEventListener("click", () => {
      const di = +b.dataset.d, j = +b.dataset.j, d = plan.days[di], op = b.dataset.op;
      if (op === "up" && j > 0) { [d.stops[j - 1], d.stops[j]] = [d.stops[j], d.stops[j - 1]]; return commit("已調整順序"); }
      if (op === "down" && j < d.stops.length - 1) { [d.stops[j + 1], d.stops[j]] = [d.stops[j], d.stops[j + 1]]; return commit("已調整順序"); }
      if (op === "rm") { const [id] = d.stops.splice(j, 1); plan.leftovers.push({ id, why: "你從行程中刪除" }); return commit(`已刪除「${esc(data.spotById[id].nameZh)}」`); }
      if (op === "move") return moveDialog(plan, input, di, j, commit);
      if (op === "swap") return pickSpot(plan, input, di, (id) => { const old = d.stops[j]; d.stops[j] = id; plan.leftovers = plan.leftovers.filter((l) => l.id !== id); plan.leftovers.push({ id: old, why: "你換成其他景點" }); commit("已替換景點"); }, "換成哪個景點？");
    }));
    KT.$$("[data-add]").forEach((b) => b.addEventListener("click", () => { const di = +b.dataset.add; pickSpot(plan, input, di, (id) => { plan.days[di].stops.push(id); plan.leftovers = plan.leftovers.filter((l) => l.id !== id); commit("已加入景點"); }, `加入${dayTitle(input, di)}`); }));
    KT.$$("[data-auto]").forEach((b) => b.addEventListener("click", () => { E.orderDay(plan, plan.days[+b.dataset.auto]); commit("已依路線重新排序"); }));
    KT.$$("[data-addleft]").forEach((b) => b.addEventListener("click", () => {
      const id = b.dataset.addleft;
      KT.openModal(`<h2>加入哪一天？</h2><p class="muted">${esc(data.spotById[id].nameZh)}</p>
        <div class="field"><label for="alDay">日期</label><select id="alDay">${plan.days.map((d, k) => `<option value="${k}">${esc(dayTitle(input, k))}・${esc(zoneName(d))}</option>`).join("")}</select></div>
        <div class="dialog-actions"><button class="btn btn-ghost" data-close>取消</button><button class="btn" id="alOk">加入</button></div>`, (dlg) => {
        dlg.querySelector("#alOk").addEventListener("click", () => { const k = +dlg.querySelector("#alDay").value; plan.days[k].stops.push(id); plan.leftovers = plan.leftovers.filter((l) => l.id !== id); KT.closeModal(); commit(`已加入第 ${k + 1} 天`); });
      });
    }));
    KT.$$("[data-map]").forEach((b) => b.addEventListener("click", () => { const k = +b.dataset.map; if (openMaps.has(k)) openMaps.delete(k); else openMaps.add(k); renderDetail(view, ctx); }));
    KT.$$("[data-mapbox]").forEach((el) => KT.map.dayMap(el, plan.days[+el.dataset.mapbox].stops));
    KT.$$("[data-near]").forEach((b) => b.addEventListener("click", () => KT.map.nearbyDialog(data.spotById[b.dataset.near])));
    KT.$$("[data-copy]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); KT.copy(data.spotById[a.dataset.copy].addressKo, "韓文地址"); }));
    KT.$("#lArea").addEventListener("change", (e) => { plan.lodging = e.target.value; if (plan.tier === "low" && !R.lodging[plan.lodging].low) { plan.tier = "mid"; KT.toast("這個區域沒有平價住宿資料，改用中價位估算"); } commit("已更換住宿區域，時間與費用已重新計算"); });
    KT.$("#lTier").addEventListener("change", (e) => { if (e.target.value === "low" && !R.lodging[plan.lodging].low) { e.target.value = "mid"; return KT.toast("這個區域沒有平價住宿資料"); } plan.tier = e.target.value; plan.meal = e.target.value; commit("已更新住宿等級"); });
    const sv = KT.$("#saveTrip"); if (sv) sv.addEventListener("click", () => {
      const trips = getTrips();
      const name = input.groups.map((g) => data.groupById[g].name).join("＋") + `｜${plan.name}`;
      const t = { id: KT.uid(), name, input: JSON.parse(JSON.stringify(input)), plan: JSON.parse(JSON.stringify(Object.assign({}, plan, { _input: undefined }))), savedAt: Date.now() };
      trips.unshift(t); saveTrips(trips); KT.paintBadges();
      KT.toast(`已儲存到我的行程　<a href="#/trip/${t.id}">打開</a>`);
    });
    const rn = KT.$("#rename"); if (rn) rn.addEventListener("click", () => {
      KT.openModal(`<h2>行程名稱</h2><div class="field"><label for="rnI" class="sr-only">名稱</label><input id="rnI" maxlength="40" value="${esc(ctx.trip.name)}"></div>
        <div class="dialog-actions"><button class="btn btn-ghost" data-close>取消</button><button class="btn" id="rnOk">儲存</button></div>`, (dlg) => {
        dlg.querySelector("#rnOk").addEventListener("click", () => { ctx.trip.name = dlg.querySelector("#rnI").value.trim() || ctx.trip.name; KT.closeModal(); commit("已改名稱"); });
      });
    });
    const pr = KT.$("#print"); if (pr) pr.addEventListener("click", () => { view._day = -1; renderDetail(view, ctx); setTimeout(() => window.print(), 50); });
    KT.$("#copyText").addEventListener("click", () => KT.copy(textVersion(plan, input, sch), "行程文字版"));
    window.scrollTo(0, prevY);
  }

  function textVersion(plan, input, sch) {
    const lines = [`K-Trip 追星行程｜${plan.name}`, `${input.days} 天 ${input.days - 1} 夜・${input.people} 人・住宿：${R.lodging[plan.lodging].name}`, ""];
    sch.days.forEach((sd, i) => {
      lines.push(`【${dayTitle(input, i)}】`);
      sd.items.forEach((it) => {
        if (it.k === "stop") { const s = data.spotById[it.id]; lines.push(`${E.toHHMM(it.t)} ${s.nameZh}${s.nameKo ? "（" + s.nameKo + "）" : ""}${s.addressKo ? "｜" + s.addressKo : ""}${s.kakaoUrl ? "｜" + s.kakaoUrl : ""}`); }
        else if (it.k !== "move" || it.far) lines.push(`${E.toHHMM(it.t)} ${it.title}`);
      });
      lines.push("");
    });
    lines.push(`預估每人：₩${KT.fmt(plan.cost.perLo)}–${KT.fmt(plan.cost.perHi)}（估算，未含：${plan.cost.rows.filter((r) => r.kind === "none").map((r) => r.label).join("、") || "無"}）`);
    return lines.join("\n");
  }

  function pickSpot(plan, input, di, onPick, title) {
    const alts = E.alternatives(plan, input, di);
    KT.openModal(`<h2>${esc(title)}</h2><p class="muted">依離這天行程的遠近排序（同地區優先）。</p>
      <div class="field"><label for="psQ" class="sr-only">搜尋</label><input id="psQ" type="search" placeholder="搜尋景點名稱或團體"></div>
      <div class="pick-list" id="psList" style="margin-top:10px"></div>
      <div class="dialog-actions"><button class="btn btn-ghost" data-close>取消</button></div>`, (dlg) => {
      const draw = () => {
        const q = dlg.querySelector("#psQ").value.trim();
        const list = alts.filter((a) => KT.matchQuery(a.s, q)).slice(0, 30);
        dlg.querySelector("#psList").innerHTML = list.length ? list.map((a) => `<button type="button" class="pick" data-pick="${esc(a.s.id)}" style="text-align:left;background:var(--surface);color:var(--text)"><span><b>${esc(a.s.nameZh)}</b><small>${esc(a.s.groupNames.join("・"))}・${esc(E.placeLabel(a.w))}${a.sameZone && a.min < 99 ? `・移動約 ${a.min} 分` : ""}</small></span></button>`).join("")
          : '<p class="muted">沒有可加入的景點。可以回到第 1 步多選幾個團體。</p>';
        dlg.querySelectorAll("[data-pick]").forEach((b) => b.addEventListener("click", () => { KT.closeModal(); onPick(b.dataset.pick); }));
      };
      dlg.querySelector("#psQ").addEventListener("input", draw);
      draw();
    });
  }

  function moveDialog(plan, input, di, j, commit) {
    const s = data.spotById[plan.days[di].stops[j]];
    KT.openModal(`<h2>移到其他天</h2><p class="muted">${esc(s.nameZh)}</p>
      <div class="field"><label for="mvD">移到</label><select id="mvD">${plan.days.map((d, k) => `<option value="${k}"${k === di ? " selected" : ""}>${esc(dayTitle(input, k))}・${esc(zoneName(d))}</option>`).join("")}</select></div>
      <div class="dialog-actions"><button class="btn btn-ghost" data-close>取消</button><button class="btn" id="mvOk">移動</button></div>`, (dlg) => {
      dlg.querySelector("#mvOk").addEventListener("click", () => {
        const to = +dlg.querySelector("#mvD").value;
        KT.closeModal();
        if (to === di) return;
        const [id] = plan.days[di].stops.splice(j, 1);
        plan.days[to].stops.push(id);
        E.orderDay(plan, plan.days[to]);
        commit(`已移到第 ${to + 1} 天`);
      });
    });
  }

  /* ---------- 我的行程 ---------- */
  function myTrips(view, trips) {
    view.dataset.route = "trips";
    view.innerHTML = `<div class="wrap page">
      <div class="page-head"><span class="eyebrow">My Trips</span><h1>我的行程</h1><p>儲存的行程只存在這台裝置的瀏覽器中，不需要登入。</p></div>
      ${!KT.storageOk ? `<div class="notice" style="margin-bottom:16px">${icon("alert")}<span>瀏覽器目前無法儲存資料（可能是無痕模式），重新整理後會消失。</span></div>` : ""}
      ${trips.length ? `<div class="trip-cards">${trips.map((t) => {
        E.evaluate(t.plan, t.input);
        return `<article class="panel trip-card"><span class="eyebrow">${esc(t.plan.name)}</span><h2><a href="#/trip/${t.id}">${esc(t.name)}</a></h2>
          <p class="muted small">${t.input.days} 天 ${t.input.days - 1} 夜・${t.input.people} 人${t.input.start ? "・" + KT.dateLabel(t.input.start) + " 出發" : ""}・${t.plan.stats.spots} 個景點・每人約 ${range(t.plan.cost.perLo, t.plan.cost.perHi)}</p>
          <div style="display:flex;gap:8px;margin-top:12px"><a class="btn btn-sm" href="#/trip/${t.id}">打開</a><button class="btn btn-danger btn-sm" data-del="${t.id}">刪除</button></div></article>`;
      }).join("")}</div>`
      : `<div class="empty">${icon("calendar", "empty-ico")}<h3>還沒有儲存的行程</h3><p>產生方案後，按「儲存到我的行程」就會出現在這裡。</p><a class="btn" href="#/plan">開始規劃</a></div>`}
    </div>`;
    KT.$$("[data-del]").forEach((b) => b.addEventListener("click", () => {
      const t = trips.find((x) => x.id === b.dataset.del);
      KT.confirm(`確定刪除「${t.name}」？刪除後無法復原。`, () => { saveTrips(getTrips().filter((x) => x.id !== t.id)); KT.paintBadges(); KT.render(); KT.toast("已刪除"); }, "刪除");
    }));
    window.scrollTo(0, 0);
  }

  /* ---------- 想去清單（景點頁的愛心） ---------- */
  KT.route("favorites", function (view) {
    const items = KT.favs().map((f) => data.spotById[f.id]).filter(Boolean);
    view.dataset.route = "favorites";
    view.innerHTML = `<div class="wrap page">
      <div class="page-head" style="display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;align-items:flex-end">
        <div><span class="eyebrow">Wishlist</span><h1>想去清單</h1><p>在景點按愛心就會加進來。規劃行程時可以一鍵設為必去景點。</p></div>
        ${items.length ? `<button class="btn" id="planWish">${icon("calendar")}用想去清單規劃行程</button>` : ""}
      </div>
      ${items.length ? KT.cards(items) : `<div class="empty">${icon("heart", "empty-ico")}<h3>想去清單是空的</h3><p>到景點資料庫逛逛，看到喜歡的就按愛心。</p><a class="btn" href="#/explore">看景點資料庫</a></div>`}
    </div>`;
    const pw = KT.$("#planWish"); if (pw) pw.addEventListener("click", () => {
      const d = getDraft();
      items.forEach((s) => { s.groups.forEach((g) => { if (!d.groups.includes(g)) d.groups.push(g); }); if (E.where(s) && !d.must.includes(s.id)) d.must.push(s.id); });
      saveDraft(d); step = 3; KT.go("#/plan");
    });
    window.scrollTo(0, 0);
  });
  KT.on("store:favorites", () => { if (KT.parseHash().parts[0] === "favorites") { const y = window.scrollY; KT.render(); window.scrollTo(0, y); } });

  /* 景點頁：設為必去並規劃 */
  KT.mustAndPlan = function (id) {
    const s = data.spotById[id];
    const d = getDraft();
    s.groups.forEach((g) => { if (!d.groups.includes(g)) d.groups.push(g); });
    if (!d.must.includes(id)) d.must.push(id);
    saveDraft(d); step = 3; KT.go("#/plan");
    KT.toast(`已把「${esc(s.nameZh)}」設為必去景點`);
  };
})();
