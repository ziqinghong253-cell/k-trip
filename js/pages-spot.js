/* K-Trip 頁面：景點詳細資訊 */
(function () {
  "use strict";
  const { esc, data, icon, na } = KT;

  KT.route("spot", function (view, [id]) {
    const s = data.spotById[id];
    if (!s) return KT.notFound(view, "找不到這個景點");
    const fav = KT.isFav(s.id);
    const kakao = KT.safeUrl(s.kakaoUrl);
    const dataFlags = s.flags.filter((f) => f.startsWith("資料待確認"));
    const typePending = s.links.some((l) => l.typePending);
    const costs = s.links.filter((l) => l.cost).map((l) => l.cost);
    const uniqueCosts = [...new Set(costs)];
    const firstG = data.groupById[s.groups[0]];

    // 同團體、同地區的其他地點
    const near = data.spots.filter((x) => x.id !== s.id && s.area && x.area === s.area && x.groups.some((g) => s.groups.includes(g))).slice(0, 5);
    const related = near.length ? near : data.spots.filter((x) => x.id !== s.id && x.groups.some((g) => s.groups.includes(g))).slice(0, 5);

    const whyItems = s.links.map((l) => {
      const g = data.groupById[l.group] || { name: l.group };
      const cats = l.categories.map((c) => data.catById[c]).filter(Boolean);
      return `<div class="why-item">
        <a class="why-badge" href="#/group/${encodeURIComponent(l.group)}" title="查看 ${esc(g.name)} 的所有地點">${esc(g.name.length > 6 ? g.name.slice(0, 6) : g.name)}</a>
        <div>
          <h3><a href="#/group/${encodeURIComponent(l.group)}">${esc(g.name)}</a> ${l.categories.map(KT.catChip).join("")}${l.typePending ? '<span class="chip chip-warn">類型待確認</span>' : ""}</h3>
          <p class="why-type"><b>關聯</b>${na(l.type, "Excel 未填寫類型")}</p>
          ${l.note ? `<p class="why-note">${esc(l.note)}</p>` : ""}
          ${l.relation ? `<p class="why-cat">${icon("info")} ${esc(l.relation)}</p>` : ""}
          ${cats.length ? `<p class="why-cat">${cats.map((c) => esc(c.why)).join(" ")}</p>` : ""}
          ${l.source ? `<p class="why-cat">來源：${esc(l.source)}</p>` : ""}
        </div>
      </div>`;
    }).join("");

    view.dataset.route = "spot";
    view.innerHTML = `<div class="wrap page">
      <nav class="crumbs" aria-label="位置"><a href="#/">首頁</a><span aria-hidden="true">/</span>
        ${firstG ? `<a href="#/group/${firstG.id}">${esc(firstG.name)}</a><span aria-hidden="true">/</span>` : ""}<span>${esc(s.nameZh)}</span></nav>

      <div class="spot-top">
        ${KT.cover(s, { cls: "spot-cover" })}
        <div class="spot-title">
          <span class="eyebrow">${esc(s.categories.map((c) => data.catById[c].name).join("・") || "未分類")}</span>
          <h1 style="margin-top:6px">${esc(s.nameZh)}</h1>
          ${s.nameKo ? `<p class="ko-name" lang="ko">${esc(s.nameKo)}</p>` : `<p class="ko-name"><span class="na">韓文名稱未提供</span></p>`}
          <div class="spot-chips">${s.groupNames.map((n, i) => `<a class="chip chip-group" href="#/group/${encodeURIComponent(s.groups[i])}">${esc(n)}</a>`).join("")}${s.categories.map(KT.catChip).join("")}</div>
          <div class="spot-actions">
            <button class="btn btn-ghost${fav ? " is-on" : ""}" data-fav="${esc(s.id)}" aria-pressed="${fav}">${icon("heart")}<span class="lbl">${fav ? "已收藏" : "收藏"}</span></button>
            <button class="btn" id="addTrip">${icon("calendar")}設為必去並規劃</button>
            ${kakao ? `<a class="btn btn-soft" href="${esc(kakao)}" target="_blank" rel="noopener noreferrer">${icon("map")}Kakao Map</a>` : ""}
          </div>
          ${dataFlags.length || typePending || s.infos.length ? `<div style="display:grid;gap:8px;margin-top:18px">
            ${dataFlags.map((f) => `<div class="notice">${icon("alert")}<span>${esc(f)}</span></div>`).join("")}
            ${typePending ? `<div class="notice">${icon("alert")}<span>這個地點的類型分類尚待確認，目前歸類僅供參考。</span></div>` : ""}
            ${s.infos.map((f) => `<div class="notice notice-info">${icon("info")}<span>${esc(f)}</span></div>`).join("")}
          </div>` : ""}
        </div>
      </div>

      <div class="spot-body">
        <div>
          <section class="panel">
            <h2>${icon("star")}為什麼粉絲會想去</h2>
            ${whyItems}
          </section>
          ${related.length ? `<section class="panel"><h2>${icon("pin")}${near.length ? `同地區（${esc(s.area)}）的其他地點` : "同團體的其他地點"}</h2>
            <div class="related-mini">${related.map((x) => `<a class="mini" href="#/spot/${encodeURIComponent(x.id)}">${KT.cover(x, { noTag: true })}<div><b>${esc(x.nameZh)}</b><span>${esc(x.groupNames.join("・"))}・${esc(x.area || x.region || "地區未提供")}</span></div></a>`).join("")}</div>
          </section>` : ""}
        </div>
        <div>
          <section class="panel">
            <h2>${icon("info")}景點資訊</h2>
            <dl class="info">
              <dt>景點名稱</dt><dd>${esc(s.nameZh)}</dd>
              <dt>韓文名稱</dt><dd lang="ko">${na(s.nameKo)}</dd>
              <dt>區域</dt><dd>${na(s.region)}${s.area && s.area !== s.region ? `<br><span class="muted small">地區分類：${esc(s.area)}</span>` : ""}</dd>
              <dt>景點類型</dt><dd>${s.links.map((l) => na(l.type, "未填寫")).join("<br>")}</dd>
              <dt>費用</dt><dd>${uniqueCosts.length ? uniqueCosts.map(esc).join("<br>") : na("")}${uniqueCosts.length ? '<br><span class="muted small">價格可能調整，請以現場或官方公告為準</span>' : ""}</dd>
              <dt>韓文地址</dt><dd>${s.addressKo ? `<div class="addr"><span lang="ko">${esc(s.addressKo)}</span><button class="icon-btn" id="copyAddr" title="複製地址" aria-label="複製韓文地址">${icon("copy")}</button></div>` : na("")}</dd>
              <dt>相關團體</dt><dd>${s.groupNames.map((n, i) => `<a href="#/group/${encodeURIComponent(s.groups[i])}">${esc(n)}</a>`).join("、")}</dd>
              ${s.updated ? `<dt>更新日期</dt><dd>${esc(s.updated)}</dd>` : ""}
            </dl>
            ${kakao
              ? `<a class="kakao-btn" href="${esc(kakao)}" target="_blank" rel="noopener noreferrer">${KT.kakaoIcon}在 Kakao Map 開啟</a><p class="kakao-url">${esc(kakao)}</p>`
              : `<div class="kakao-none">這個景點尚未提供 Kakao Map 連結${s.addressKo ? "，可以複製上方的韓文地址到地圖 App 搜尋" : ""}。</div>`}
            <p class="src-note">資料來源：專題整理的景點 Excel 第 ${s.rows.join("、")} 列。</p>
          </section>
          ${KT.map.enabled() && (s.addressKo || s.nameKo) ? `<section class="panel" id="spotMapBox">
            <h2>${icon("map")}地圖與附近設施</h2>
            <div class="map-box"></div>
            <div class="nearby"></div>
          </section>` : ""}
        </div>
      </div>
    </div>`;

    const ca = KT.$("#copyAddr");
    if (ca) ca.addEventListener("click", () => KT.copy(s.addressKo, "韓文地址"));
    KT.$("#addTrip").addEventListener("click", () => KT.mustAndPlan(s.id));
    const mb = KT.$("#spotMapBox"); if (mb) KT.map.spotMap(mb, s);
    // 沒有照片的景點，試著把封面換成 Kakao 街景
    if (KT.map.enabled() && !(s.images && s.images.length) && (s.addressKo || s.nameKo)) KT.map.roadview(KT.$(".spot-cover"), s);
    window.scrollTo(0, 0);
  });
})();
