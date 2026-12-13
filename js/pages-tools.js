/* K-Trip 頁面：旅遊實用工具（韓元換算、旅遊預算、交通資訊、地址查詢） */
(function () {
  "use strict";
  const { esc, data, icon } = KT;

  const BUDGET_CATS = ["交通", "住宿", "餐飲", "門票", "周邊／購物", "其他"];
  const E = KT.engine;

  function getRate() {
    const i = E.rateInfo();
    return { twdPerKrw: i.value, custom: i.kind === "manual" };
  }
  const when = (t) => { const d = new Date(t); return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
  /* 一句話說明目前匯率從哪來 */
  KT.rateLabel = function () {
    const i = E.rateInfo();
    if (i.kind === "manual") return "你自己設定的匯率";
    if (i.kind === "auto") return `自動更新，來源 ${i.source}${i.updated ? "，資料時間 " + when(i.updated) : ""}`;
    return i.failed ? "暫時抓不到最新匯率，先用內建參考值" : "內建參考值";
  };
  function rateStatus() {
    const i = E.rateInfo();
    if (i.kind === "manual") return `<b>目前用的是你自己輸入的匯率。</b>按「改回自動匯率」就會恢復成網路上的最新匯率。`;
    if (i.kind === "auto") return `<b>已自動更新為最新匯率</b>（來源：<a href="${esc(i.link)}" target="_blank" rel="noopener">${i.source === "ExchangeRate-API" ? "Rates By Exchange Rate API" : esc(i.source)}</a>${i.updated ? "，資料時間 " + when(i.updated) : ""}；本機最後檢查 ${when(i.fetched)}）。網站每次開啟都會檢查，超過 12 小時就重新抓，不用自己調整。`;
    return `<b>${i.failed ? "暫時抓不到最新匯率（可能是網路問題）" : "正在抓最新匯率…"}</b>，先用內建參考值：${esc(E.DEFAULT_RATE.note)}。`;
  }
  KT.on("rate:update", () => { if (location.hash.indexOf("#/tools") === 0 && KT.$("#rateStatus")) KT.render(); });

  KT.route("tools", function (view, [tab]) {
    tab = ["currency", "budget", "transport", "address"].includes(tab) ? tab : "currency";
    const tabs = [["currency", "韓元換算", "coin"], ["budget", "旅遊預算", "wallet"], ["transport", "交通資訊", "train"], ["address", "地址查詢", "map"]];
    view.dataset.route = "tools";
    view.innerHTML = `<div class="wrap page">
      <div class="page-head"><span class="eyebrow">Travel Tools</span><h1>旅遊工具</h1><p>出發前與旅途中用得到的小工具。資料只存在這台裝置。</p></div>
      <nav class="tool-nav" aria-label="工具">${tabs.map(([k, l, ic]) => `<a class="tab${tab === k ? " on" : ""}" href="#/tools/${k}"${tab === k ? ' aria-current="page"' : ""}>${icon(ic)} ${l}</a>`).join("")}</nav>
      <div id="toolBody"></div>
    </div>`;
    KT.$$(".tool-nav svg").forEach((s) => { s.style.width = "17px"; s.style.height = "17px"; s.style.fill = "none"; s.style.stroke = "currentColor"; s.style.strokeWidth = "2"; });
    ({ currency, budget, transport, address })[tab](KT.$("#toolBody"));
    window.scrollTo(0, 0);
  });

  /* ---------- 韓元換算 ---------- */
  function currency(el) {
    const r = getRate();
    el.innerHTML = `<div class="tool-grid">
      <section class="panel">
        <h2>${icon("coin")}韓元 ⇄ 新台幣</h2>
        <div class="conv">
          <div class="field"><label for="krw">韓元（KRW ₩）</label><input id="krw" type="number" inputmode="decimal" min="0" value="10000"></div>
          <span class="swap muted" aria-hidden="true">${icon("swap")}</span>
          <div class="field"><label for="twd">新台幣（TWD NT$）</label><input id="twd" type="number" inputmode="decimal" min="0"></div>
        </div>
        <div class="quick-amts" aria-label="常用金額">${[1000, 5000, 10000, 50000, 100000].map((v) => `<button class="btn btn-ghost btn-sm" data-amt="${v}">₩${KT.fmt(v)}</button>`).join("")}</div>
        <div class="rate-line">
          <label for="rate">匯率：1 韓元 =</label><input id="rate" type="number" step="0.0001" min="0" value="${E.rateText(r.twdPerKrw)}"><span>新台幣</span>
          <span>（1 新台幣 ≈ <b id="inv"></b> 韓元）</span>
          <button class="btn btn-ghost btn-sm" id="resetRate"${r.custom ? "" : " hidden"}>改回自動匯率</button>
        </div>
        <div class="notice notice-info small" style="margin-top:12px"><span id="rateStatus">${rateStatus()}</span></div>
        <p class="muted small" style="margin-top:10px">這是國際市場的「中間價」。到銀行或換匯所換現金時，對方的賣出價通常會比這個再貴一些（各家不同），所以和你在銀行牌告看到的數字有小差距是正常的。想用銀行的實際價格估算，可以直接在上面輸入，網站會記住；按「改回自動匯率」就恢復自動更新。</p>
      </section>
      <section class="panel">
        <h2>${icon("info")}常見花費換算</h2>
        <p class="muted small" style="margin-bottom:10px">用目前匯率換算的參考金額（價格為舉例，非實際報價）。</p>
        <div id="examples"></div>
      </section>
    </div>`;
    const krw = KT.$("#krw"), twd = KT.$("#twd"), rate = KT.$("#rate");
    const rv = () => parseFloat(rate.value) || E.rate();
    const fromK = () => { twd.value = krw.value === "" ? "" : Math.round(parseFloat(krw.value) * rv() * 10) / 10; };
    const fromT = () => { krw.value = twd.value === "" ? "" : Math.round(parseFloat(twd.value) / rv()); };
    const examples = () => {
      KT.$("#inv").textContent = KT.fmt(1 / rv(), 1);
      KT.$("#examples").innerHTML = `<dl class="info">${[["₩1,500", 1500], ["₩5,000", 5000], ["₩15,000", 15000], ["₩30,000", 30000], ["₩100,000", 100000]].map(([l, v]) =>
        `<dt>${l}</dt><dd>約 NT$ ${KT.fmt(v * rv())}</dd>`).join("")}</dl>`;
    };
    krw.addEventListener("input", fromK);
    twd.addEventListener("input", fromT);
    rate.addEventListener("change", () => {
      const v = parseFloat(rate.value);
      if (!(v > 0)) { rate.value = getRate().twdPerKrw; return KT.toast("請輸入大於 0 的匯率"); }
      KT.save("rate", { twdPerKrw: v, custom: true });
      KT.$("#resetRate").hidden = false;
      KT.$("#rateStatus").innerHTML = rateStatus();
      fromK(); examples(); KT.toast("已改用你輸入的匯率");
    });
    KT.$("#resetRate").addEventListener("click", () => { KT.save("rate", null); KT.toast("已改回自動匯率"); KT.render(); E.fetchRate(true); });
    KT.$$("[data-amt]").forEach((b) => b.addEventListener("click", () => { krw.value = b.dataset.amt; fromK(); }));
    fromK(); examples();
  }

  /* ---------- 旅遊預算 ---------- */
  function budget(el) {
    const st = KT.load("budget", { total: 0, items: [] });
    st.items = Array.isArray(st.items) ? st.items : [];
    const rv = getRate().twdPerKrw;
    const draw = () => {
      const spent = st.items.reduce((a, x) => a + (x.krw || 0), 0);
      const left = (st.total || 0) - spent;
      const byCat = {};
      st.items.forEach((x) => (byCat[x.cat] = (byCat[x.cat] || 0) + x.krw));
      const max = Math.max(1, ...Object.values(byCat));
      el.innerHTML = `<div class="tool-grid">
        <section class="panel" style="grid-column:1/-1">
          <h2>${icon("wallet")}旅遊預算記帳</h2>
          <div class="trip-settings" style="grid-template-columns:1fr 2fr;margin-top:0">
            <div class="field"><label for="bTotal">總預算（韓元）</label><input id="bTotal" type="number" min="0" inputmode="numeric" value="${st.total || ""}" placeholder="例如 1000000"></div>
            <div class="field"><label>&nbsp;</label><p class="muted small">金額以韓元記錄，旁邊自動換算新台幣（目前匯率 1 韓元 ≈ ${E.rateText(rv)} 新台幣，${KT.rateLabel()}，可在「韓元換算」查看或修改）。</p></div>
          </div>
          <div class="budget-sum">
            <div class="sum-box"><span>總預算</span><b>₩${KT.fmt(st.total || 0)}</b><span>約 NT$ ${KT.fmt((st.total || 0) * rv)}</span></div>
            <div class="sum-box"><span>已花費</span><b>₩${KT.fmt(spent)}</b><span>約 NT$ ${KT.fmt(spent * rv)}</span></div>
            <div class="sum-box${left < 0 ? " over" : ""}"><span>${left < 0 ? "超出預算" : "剩餘"}</span><b>₩${KT.fmt(Math.abs(left))}</b><span>約 NT$ ${KT.fmt(Math.abs(left) * rv)}</span></div>
          </div>
        </section>
        <section class="panel">
          <h2>${icon("plus")}新增一筆花費</h2>
          <form id="bForm" class="budget-form">
            <div class="field"><label for="bName">項目</label><input id="bName" required maxlength="40" placeholder="例如：KWANGYA 周邊"></div>
            <div class="field"><label for="bCat">分類</label><select id="bCat">${BUDGET_CATS.map((c) => `<option>${c}</option>`).join("")}</select></div>
            <div class="field"><label for="bAmt">金額（韓元）</label><input id="bAmt" type="number" min="0" inputmode="numeric" required placeholder="15000"></div>
            <button class="btn" type="submit">新增</button>
          </form>
          ${st.items.length ? `<table class="budget-table"><thead><tr><th>項目</th><th>分類</th><th class="num">韓元</th><th class="num">新台幣</th><th><span class="sr-only">刪除</span></th></tr></thead>
            <tbody>${st.items.map((x, i) => `<tr><td>${esc(x.name)}</td><td>${esc(x.cat)}</td><td class="num">₩${KT.fmt(x.krw)}</td><td class="num">NT$ ${KT.fmt(x.krw * rv)}</td><td class="num"><button class="icon-btn" data-del="${i}" aria-label="刪除 ${esc(x.name)}" style="width:32px;height:32px">${icon("trash")}</button></td></tr>`).join("")}</tbody></table>`
            : '<p class="muted" style="margin-top:16px">還沒有記錄任何花費。</p>'}
        </section>
        <section class="panel">
          <h2>${icon("info")}分類統計</h2>
          ${st.items.length ? `<div class="cat-bars">${BUDGET_CATS.filter((c) => byCat[c]).map((c) => `<div class="cat-bar"><span>${c}</span><span class="track"><span class="fill" style="display:block;width:${(byCat[c] / max) * 100}%"></span></span><span class="v">₩${KT.fmt(byCat[c])}</span></div>`).join("")}</div>
            <button class="btn btn-danger btn-sm" id="bClear" style="margin-top:18px">清除全部記錄</button>` : '<p class="muted">新增花費後會顯示各分類金額。</p>'}
        </section>
      </div>`;
      KT.$("#bTotal").addEventListener("change", (e) => { st.total = Math.max(0, parseFloat(e.target.value) || 0); KT.save("budget", st); draw(); });
      KT.$("#bForm").addEventListener("submit", (e) => {
        e.preventDefault();
        const amt = parseFloat(KT.$("#bAmt").value);
        if (!(amt >= 0)) return KT.toast("請輸入金額");
        st.items.push({ name: KT.$("#bName").value.trim(), cat: KT.$("#bCat").value, krw: amt, at: Date.now() });
        KT.save("budget", st); draw(); KT.toast("已新增"); KT.$("#bName").focus();
      });
      KT.$$("[data-del]").forEach((b) => b.addEventListener("click", () => { st.items.splice(+b.dataset.del, 1); KT.save("budget", st); draw(); }));
      const bc = KT.$("#bClear");
      if (bc) bc.addEventListener("click", () => KT.confirm("確定清除全部花費記錄？", () => { st.items = []; KT.save("budget", st); draw(); }, "清除"));
    };
    draw();
  }

  /* ---------- 交通資訊 ---------- */
  function transport(el) {
    const far = data.areas.filter((a) => a !== "首爾");
    el.innerHTML = `<div class="tool-grid">
      <section class="panel transport">
        <h2>${icon("train")}在韓國移動</h2>
        <h3>交通卡（T-money 等）</h3>
        <ul><li>可在便利商店購買與儲值，搭乘地鐵、公車都能使用，轉乘通常有優惠。</li><li>出站與下公車時都要再刷一次卡，才能享有轉乘優惠。</li></ul>
        <h3>從仁川機場到首爾</h3>
        <ul><li>機場鐵路 AREX：分為直達車（到首爾站）與普通車（停靠沿途各站）。</li><li>機場巴士：可直接到各大飯店與商圈，適合行李多的時候。</li></ul>
        <h3>首爾以外的城市</h3>
        <ul><li>KTX 高鐵：往釜山、江陵等地，可在 Korail 官網或 App 預訂。</li><li>高速巴士／市外巴士：往巨濟、順天、平昌等沒有高鐵直達的地區。</li></ul>
        <h3>計程車</h3>
        <ul><li>可使用 Kakao T App 叫車，上車前先在 App 確認目的地。</li><li>給司機看「韓文地址」最不容易出錯，本站每個景點都可以一鍵複製韓文地址。</li></ul>
        <p class="notice notice-info" style="margin-top:18px">${icon("info")}<span>交通票價、班次與購票方式可能調整，出發前請以官方網站公告為準。</span></p>
      </section>
      <section class="panel transport">
        <h2>${icon("map")}地圖 App 建議</h2>
        <ul><li><b>Kakao Map</b>：本站提供的景點連結都是 Kakao Map，可查大眾運輸路線。</li><li><b>Naver Map</b>：另一個韓國常用地圖，也可以貼上韓文地址搜尋。</li><li>Google 地圖在韓國的導航與步行路線功能有限，建議以韓國地圖 App 為主。</li></ul>
        <h3 style="margin-top:22px">本站景點的地區分布</h3>
        <p class="small muted">首爾以外的地點需要另外安排長途交通：</p>
        <div class="area-list" style="margin-top:10px">${far.map((a) => `<a class="area-item" href="#/explore?a=${encodeURIComponent(a)}">${esc(a)}<span>${data.spots.filter((s) => s.area === a).length} 個</span></a>`).join("")}</div>
      </section>
    </div>`;
  }

  /* ---------- 地址查詢 ---------- */
  function address(el) {
    el.innerHTML = `<section class="panel">
      <h2>${icon("map")}景點地址與地圖查詢</h2>
      <p class="muted small">輸入景點、團體或地區，快速複製韓文地址或開啟 Kakao Map。</p>
      <div class="field" style="margin-top:12px"><label for="adQ" class="sr-only">搜尋</label><input id="adQ" type="search" placeholder="例如：聖水、BTS、경복궁"></div>
      <div id="adList" style="margin-top:12px"></div>
    </section>`;
    const draw = () => {
      const q = KT.$("#adQ").value.trim();
      const res = data.spots.filter((s) => KT.matchQuery(s, q));
      KT.$("#adList").innerHTML = `<p class="muted small" style="margin-bottom:8px">${res.length} 個地點</p><table class="budget-table" style="margin-top:0"><thead><tr><th>景點</th><th>韓文地址</th><th>地圖</th></tr></thead><tbody>${res.map((s) => {
        const k = KT.safeUrl(s.kakaoUrl);
        return `<tr><td><a href="#/spot/${encodeURIComponent(s.id)}">${esc(s.nameZh)}</a><br><span class="muted small">${esc(s.groupNames.join("・"))}</span></td>
          <td lang="ko">${s.addressKo ? `${esc(s.addressKo)} <button class="btn btn-ghost btn-sm" data-cp="${esc(s.id)}" style="margin-left:4px;padding:3px 10px">複製</button>` : '<span class="na">未提供</span>'}</td>
          <td>${k ? `<a href="${esc(k)}" target="_blank" rel="noopener noreferrer">Kakao Map ↗</a>` : '<span class="na">未提供</span>'}</td></tr>`;
      }).join("")}</tbody></table>`;
      KT.$$("[data-cp]").forEach((b) => b.addEventListener("click", () => KT.copy(data.spotById[b.dataset.cp].addressKo, "韓文地址")));
    };
    KT.$("#adQ").addEventListener("input", draw);
    draw();
  }
})();
