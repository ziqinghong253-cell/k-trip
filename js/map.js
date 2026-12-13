/* K-Trip 地圖：Kakao 地圖 SDK（景點小地圖、每日路線地圖、附近便利商店與廁所）
   沒有金鑰、網址沒登記、或在預覽環境時，會顯示說明文字，不影響其他功能。 */
(function () {
  "use strict";
  const { esc } = KT;
  const KEY = ((window.KT_CONFIG || {}).kakaoKey || "").trim();
  const M = (KT.map = {});
  M.enabled = () => !!KEY;

  /* ---------- 載入 SDK（只載一次） ---------- */
  let loading = null;
  M.load = function () {
    if (!KEY) return Promise.reject(new Error("nokey"));
    if (loading) return loading;
    loading = new Promise((resolve, reject) => {
      if (window.kakao && window.kakao.maps && window.kakao.maps.services) return resolve(window.kakao);
      const timer = setTimeout(() => reject(new Error("timeout")), 10000);
      const sc = document.createElement("script");
      sc.src = "https://dapi.kakao.com/v2/maps/sdk.js?appkey=" + encodeURIComponent(KEY) + "&autoload=false&libraries=services";
      sc.async = true;
      sc.onerror = () => { clearTimeout(timer); reject(new Error("load")); };
      sc.onload = () => {
        try {
          window.kakao.maps.load(() => { clearTimeout(timer); resolve(window.kakao); });
        } catch (e) { clearTimeout(timer); reject(e); }
      };
      document.head.appendChild(sc);
    });
    loading.catch(() => { loading = null; });
    return loading;
  };

  M.failHtml = function (err) {
    const why = err && err.message === "nokey" ? "尚未設定 Kakao 金鑰。"
      : KT.inFrame ? "預覽環境無法載入 Kakao 地圖，放到正式網址後就會顯示。"
      : "Kakao 地圖載入失敗。請確認 Kakao 後台已打開「카카오맵」，並把這個網址登記在 JavaScript SDK 網域。";
    return `<div class="map-fail">${KT.icon("map")}<span>${esc(why)}</span></div>`;
  };

  /* ---------- 地址轉座標（存在瀏覽器，避免重複查詢） ---------- */
  const geo = KT.load("geo", {});
  const sig = (s) => (s.addressKo || "") + "|" + (s.nameKo || s.nameZh || "");
  M.locate = function (s) {
    const c = geo[s.id];
    if (c && c.k === sig(s)) return Promise.resolve(c.ok ? c : null);
    return M.load().then((kakao) => new Promise((resolve) => {
      const sv = kakao.maps.services, OK = sv.Status.OK;
      const done = (lat, lng, how) => {
        const r = lat ? { k: sig(s), ok: true, lat: +lat, lng: +lng, how } : { k: sig(s), ok: false };
        geo[s.id] = r; KT.save("geo", geo);
        resolve(r.ok ? r : null);
      };
      const byKeyword = (q, next) => {
        if (!q) return next();
        new sv.Places().keywordSearch(q, (res, st) => (st === OK && res[0] ? done(res[0].y, res[0].x, "keyword") : next()));
      };
      const addr = (s.addressKo || "").trim();
      const tryName = () => byKeyword(s.nameKo, () => byKeyword(addr, () => done(null)));
      if (!addr) return tryName();
      new sv.Geocoder().addressSearch(addr, (res, st) => {
        if (st === OK && res[0]) return done(res[0].y, res[0].x, "address");
        // 地址後面常有樓層或補充文字，去掉後再試一次
        const short = addr.replace(/\s*[\(（].*$/, "").replace(/\s+\d+층.*$/, "").replace(/\s+B?\d+F.*$/i, "").trim();
        if (short && short !== addr) new sv.Geocoder().addressSearch(short, (r2, s2) => (s2 === OK && r2[0] ? done(r2[0].y, r2[0].x, "address") : tryName()));
        else tryName();
      });
    }));
  };

  /* ---------- 標記 ---------- */
  function pin(kakao, map, pos, label, cls, title) {
    const ov = new kakao.maps.CustomOverlay({
      position: pos, yAnchor: 1.15, zIndex: cls === "pin-stop" ? 3 : 2,
      content: `<div class="map-pin ${cls}" title="${esc(title || "")}">${esc(label)}</div>`,
    });
    ov.setMap(map);
    return ov;
  }
  function newMap(kakao, el, center, level) {
    el.innerHTML = "";
    const map = new kakao.maps.Map(el, { center, level: level || 4 });
    map.addControl(new kakao.maps.ZoomControl(), kakao.maps.ControlPosition.RIGHT);
    return map;
  }

  /* Kakao 回傳的店家網址是 http 開頭，改成 https；沒有網址就用店家編號組出 Kakao Map 地點頁 */
  const placeUrl = (p) => KT.safeUrl(String(p.place_url || "").replace(/^http:\/\//i, "https://"))
    || (/^\d+$/.test(String(p.id || "")) ? "https://place.map.kakao.com/" + p.id : "https://map.kakao.com/?q=" + encodeURIComponent(p.place_name || ""));

  /* ---------- 附近設施 ---------- */
  function nearbyList(kakao, map, center, listEl) {
    const sv = kakao.maps.services, OK = sv.Status.OK, places = new sv.Places();
    const opt = { location: center, radius: 600, sort: sv.SortBy.DISTANCE };
    const draw = (title, ic, items, cls) => `<div class="nb-group"><h4>${ic} ${title}</h4>${items.length ? `<ul>${items.slice(0, 3).map((p) =>
      `<li><a class="nb-link" href="${esc(placeUrl(p))}" target="_blank" rel="noopener noreferrer">${esc(p.place_name)}${KT.icon("external")}</a><span>${p.distance ? esc(p.distance) + " 公尺" : ""}</span></li>`).join("")}</ul>` : '<p class="muted small">600 公尺內沒有找到</p>'}</div>`;
    const res = {};
    const finish = () => {
      if (!res.cs || !res.wc) return;
      listEl.innerHTML = draw("便利商店", "🏪", res.cs) + draw("公共廁所", "🚻", res.wc) +
        '<p class="muted small">點店名可以在 Kakao Map 看位置與營業資訊（開新分頁）。資料來自 Kakao 地圖，營業時間請以現場為準。</p>';
      res.cs.slice(0, 3).forEach((p) => pin(kakao, map, new kakao.maps.LatLng(p.y, p.x), "便", "pin-cs", p.place_name));
      res.wc.slice(0, 3).forEach((p) => pin(kakao, map, new kakao.maps.LatLng(p.y, p.x), "廁", "pin-wc", p.place_name));
    };
    listEl.innerHTML = '<p class="muted small">正在查詢附近的便利商店與廁所…</p>';
    places.categorySearch("CS2", (r, st) => { res.cs = st === OK ? r : []; finish(); }, opt);
    places.keywordSearch("공중화장실", (r, st) => { res.wc = st === OK ? r : []; finish(); }, opt);
  }

  /* 景點頁：小地圖＋附近設施 */
  M.spotMap = function (box, s) {
    const el = box.querySelector(".map-box"), list = box.querySelector(".nearby");
    M.load().then(() => M.locate(s)).then((c) => {
      if (!c) { el.outerHTML = `<div class="map-fail">${KT.icon("map")}<span>Kakao 地圖找不到這個地址，請用上方的 Kakao Map 連結或韓文名稱搜尋。</span></div>`; list.innerHTML = ""; return; }
      const kakao = window.kakao, center = new kakao.maps.LatLng(c.lat, c.lng);
      const map = newMap(kakao, el, center, 4);
      pin(kakao, map, center, "★", "pin-stop", s.nameZh);
      if (c.how === "keyword") list.insertAdjacentHTML("beforebegin", '<p class="muted small">位置依名稱搜尋，可能不完全準確。</p>');
      nearbyList(kakao, map, center, list);
    }).catch((e) => { el.outerHTML = M.failHtml(e); list.innerHTML = ""; });
  };

  /* 景點頁：Kakao 街景（地址附近實際拍攝的 360 度畫面）
     找到街景就把上方的設計封面換成街景；找不到（或沒有金鑰、載入失敗）就維持原本封面。 */
  M.roadview = function (coverEl, s) {
    if (!coverEl) return;
    M.load().then(() => M.locate(s)).then((c) => {
      if (!c) return;
      const kakao = window.kakao, pos = new kakao.maps.LatLng(c.lat, c.lng);
      new kakao.maps.RoadviewClient().getNearestPanoId(pos, c.how === "address" ? 60 : 40, (panoId) => {
        if (!panoId || !document.body.contains(coverEl)) return;
        const wrap = document.createElement("div");
        wrap.className = "rv-box";
        wrap.innerHTML = `<div class="rv-view" aria-label="${esc(s.nameZh)} 附近的 Kakao 街景"></div>
          <div class="rv-cap">${KT.icon("camera")}<span>Kakao 街景・這個地點附近的實景，可以拖曳轉動${c.how === "keyword" ? "（位置依名稱搜尋，可能有誤差）" : ""}</span></div>
          <button type="button" class="btn btn-ghost btn-sm rv-back">看設計封面</button>`;
        coverEl.replaceWith(wrap);
        const rv = new kakao.maps.Roadview(wrap.querySelector(".rv-view"));
        rv.setPanoId(panoId, pos);
        wrap.querySelector(".rv-back").addEventListener("click", () => wrap.replaceWith(coverEl));
      });
    }).catch(() => {});
  };

  /* 行程：一天的路線地圖（編號＋連線） */
  M.dayMap = function (el, ids) {
    el.innerHTML = '<p class="muted small" style="padding:14px">地圖載入中…</p>';
    const spots = ids.map((id) => KT.data.spotById[id]).filter(Boolean);
    M.load().then(() => Promise.all(spots.map((s) => M.locate(s).catch(() => null)))).then((cs) => {
      const kakao = window.kakao;
      const pts = cs.map((c, i) => (c ? { c, i, s: spots[i] } : null)).filter(Boolean);
      if (!pts.length) { el.innerHTML = `<div class="map-fail">${KT.icon("map")}<span>這天的景點都找不到座標。</span></div>`; return; }
      const map = newMap(kakao, el, new kakao.maps.LatLng(pts[0].c.lat, pts[0].c.lng), 6);
      const bounds = new kakao.maps.LatLngBounds();
      const path = pts.map((p) => {
        const ll = new kakao.maps.LatLng(p.c.lat, p.c.lng);
        bounds.extend(ll);
        pin(kakao, map, ll, String(p.i + 1), "pin-stop", p.s.nameZh);
        return ll;
      });
      if (path.length > 1) new kakao.maps.Polyline({ map, path, strokeWeight: 4, strokeColor: "#00558C", strokeOpacity: 0.75, strokeStyle: "shortdash" });
      if (path.length > 1) map.setBounds(bounds, 40, 40, 40, 40); else map.setLevel(4);
      const miss = spots.length - pts.length;
      if (miss) el.insertAdjacentHTML("beforeend", `<div class="map-note">${miss} 個景點找不到座標，沒有顯示</div>`);
    }).catch((e) => { el.innerHTML = M.failHtml(e); });
  };

  /* 行程：某個景點附近的便利商店與廁所（對話框） */
  M.nearbyDialog = function (s) {
    KT.openModal(`<h2>${esc(s.nameZh)} 附近</h2><div class="map-box map-sm"></div><div class="nearby"></div>
      <div class="dialog-actions"><button class="btn btn-ghost" data-close>關閉</button></div>`, (dlg) => {
      M.spotMap(dlg, s);
    });
  };
})();
