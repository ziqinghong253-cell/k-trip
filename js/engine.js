/* K-Trip 行程規劃引擎
   依使用者條件，從景點資料庫自動產生多套行程方案。只使用資料庫內的景點，不會自行新增地點；
   移動時間、停留時間、住宿與餐飲費用都是依 reference.js 的估算。 */
(function () {
  "use strict";
  const R = window.KT_REF;
  const E = (KT.engine = {});

  /* ---------- 時間工具 ---------- */
  const toMin = (hhmm) => { const [h, m] = String(hhmm || "00:00").split(":").map(Number); return h * 60 + (m || 0); };
  const toHHMM = (min) => { min = Math.round(min); const h = Math.floor(min / 60), m = min % 60; return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`; };
  E.toHHMM = toHHMM;

  /* ---------- 景點位置 ---------- */
  const distCluster = {};
  Object.entries(R.seoulClusters).forEach(([k, c]) => c.districts.forEach((d) => (distCluster[d] = k)));
  const cityZone = {};
  Object.entries(R.zones).forEach(([k, z]) => z.cities.forEach((c) => (cityZone[c] = k)));

  /* 景點所在地：{ zone: "seoul" | 地區代碼, cluster: 首爾分區, city, district } */
  E.where = function (s) {
    const l = s.loc;
    if (!l) return null;
    if (l.city === "서울") return { zone: "seoul", cluster: distCluster[l.district] || "center", city: l.city, district: l.district, approx: l.approx };
    const z = cityZone[l.city];
    return z ? { zone: z, cluster: null, city: l.city, district: l.district, approx: l.approx } : null;
  };
  E.placeLabel = function (w) {
    if (!w) return "位置未提供";
    return w.zone === "seoul" ? R.seoulClusters[w.cluster].name : R.zones[w.zone].name;
  };
  E.areaKey = (w) => (w.zone === "seoul" ? "seoul:" + w.cluster : w.zone);
  E.areaOptions = function () {
    return Object.entries(R.seoulClusters).map(([k, c]) => ({ key: "seoul:" + k, name: "首爾・" + c.name.replace("一帶", ""), seoul: true }))
      .concat(Object.entries(R.zones).map(([k, z]) => ({ key: k, name: z.name, seoul: false })));
  };

  /* 兩個地點之間的移動（分鐘、方式、是否收地鐵票） */
  function leg(a, b) {
    if (!a || !b) return { min: 0, mode: "", fare: 0 };
    if (a.zone === "seoul" && b.zone === "seoul") {
      if (a.cluster === b.cluster) {
        const same = a.district && a.district === b.district;
        const m = same ? R.sameDistrictMin : R.sameClusterMin;
        return { min: m, mode: same ? "步行或地鐵 1～2 站" : "地鐵或公車", fare: 1 };
      }
      const key = [a.cluster, b.cluster].sort().join("-");
      const k2 = [b.cluster, a.cluster].join("-");
      const m = R.clusterMinutes[key] || R.clusterMinutes[k2] || R.clusterMinutes[[a.cluster, b.cluster].join("-")] || 40;
      return { min: m, mode: "地鐵（可能需轉乘）", fare: 1 };
    }
    if (a.zone === b.zone) {
      const z = R.zones[a.zone];
      if (a.city !== b.city && z.interCity) return { min: z.interCity, mode: "計程車或巴士（城市之間）", fare: 0, unknownFare: true };
      return { min: R.zoneLocalMin, mode: "計程車或公車", fare: 0, unknownFare: true };
    }
    return { min: 60, mode: "跨地區移動", fare: 0, unknownFare: true };
  }
  E.leg = leg;
  function lodgingPlace(areaId) { const l = R.lodging[areaId]; return { zone: "seoul", cluster: l.cluster, district: "" }; }

  /* ---------- 景點屬性 ---------- */
  const textOf = (s) => [s.nameZh, s.nameKo].concat(s.links.map((l) => l.type)).join(" ");
  E.stayMin = function (s) {
    const t = textOf(s);
    for (const [kws, m] of R.stayRules) if (kws.some((k) => t.includes(k))) return m;
    return R.defaultStay;
  };
  E.isMeal = function (s) {
    const t = textOf(s) + " " + s.links.map((l) => l.note).join(" ");
    return R.mealKeywords.some((k) => t.includes(k));
  };
  /* 門票／消費：回傳 { kind: "free"|"known"|"unknown", lo, hi } */
  E.ticket = function (s) {
    const costs = s.links.map((l) => l.cost).filter(Boolean);
    const c = costs.join(" ");
    if (!c) return { kind: "unknown", lo: 0, hi: 0, text: "" };
    if (/^0$/.test(c.trim()) || (/免費/.test(c) && !/₩|韓元/.test(c.replace(/免費.*?[；;/]/, "")))) return { kind: "free", lo: 0, hi: 0, text: c };
    const nums = (c.match(/\d{1,3}(?:,\d{3})+|\d{4,}/g) || []).map((x) => +x.replace(/,/g, "")).filter((n) => n >= 1000 && n < 2000000);
    if (!nums.length) return { kind: "unknown", lo: 0, hi: 0, text: c };
    const lo = Math.min(...nums), hi = Math.max(...nums);
    // 範圍差距太大（例如露營區、住宿方案），只以最低價估算
    return hi > lo * 5 ? { kind: "known", lo, hi: lo, text: c, wide: true } : { kind: "known", lo, hi, text: c };
  };

  /* ---------- 方案類型 ---------- */
  const STRATEGIES = {
    fan: { id: "fan", name: "追星優先", tag: "盡量排入偶像景點", maxStops: 7, fill: 1, tier: "mid", meal: "mid", free: false, farMode: "max" },
    balance: { id: "balance", name: "追星＋觀光平衡", tag: "偶像景點搭配自由逛街時間", maxStops: 4, fill: 0.8, tier: "mid", meal: "mid", free: true, farMode: "one" },
    budget: { id: "budget", name: "預算優先", tag: "集中區域、免費景點優先、平價住宿", maxStops: 6, fill: 0.9, tier: "low", meal: "low", free: false, farMode: "must", ticketCap: 20000 },
  };
  E.STRATEGIES = STRATEGIES;

  /* ---------- 候選景點 ---------- */
  E.candidates = function (input) {
    const data = KT.data;
    const must = new Set(input.must || []);
    const inGroups = (s) => s.groups.some((g) => input.groups.includes(g));
    const areas = input.areas || [];
    const out = { ok: [], unroutable: [], outOfArea: [] };
    data.spots.forEach((s) => {
      if (!inGroups(s) && !must.has(s.id)) return;
      const w = E.where(s);
      if (!w) { out.unroutable.push({ s, why: "缺地址，或所在地區的交通資訊尚未整理，無法排入路線" }); return; }
      if (areas.length && !must.has(s.id) && !areas.includes(E.areaKey(w)) && !areas.includes(w.zone)) { out.outOfArea.push(s); return; }
      out.ok.push({ s, w, must: must.has(s.id) });
    });
    return out;
  };

  /* ---------- 產生多套方案 ---------- */
  E.generate = function (input) {
    const cand = E.candidates(input);
    if (input.seed) {
      // 重新產生：用亂數打散非必去景點的先後，讓排不下時選到不同的景點
      let x = input.seed % 2147483647 || 1;
      const rnd = () => ((x = (x * 48271) % 2147483647) / 2147483647);
      for (let i = cand.ok.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [cand.ok[i], cand.ok[j]] = [cand.ok[j], cand.ok[i]]; }
    }
    const plans = Object.values(STRATEGIES).map((st) => buildPlan(input, st, cand));
    plans.forEach((p) => E.evaluate(p, input));
    markSimilar(plans);
    return { input, plans, cand: { unroutable: cand.unroutable.map((x) => ({ id: x.s.id, why: x.why })), outOfArea: cand.outOfArea.map((s) => s.id) }, createdAt: Date.now() };
  };

  function dayWindows(input) {
    const n = input.days;
    const arrive = toMin(input.arrive || "14:00");
    const depart = toMin(input.depart || "18:00");
    return Array.from({ length: n }, (_, i) => {
      if (i === 0) return { kind: "arrive", start: arrive + R.airportMinutes + 45, end: 20 * 60 + 30 };
      if (i === n - 1) return { kind: "depart", start: 9 * 60 + 30, end: depart - 180 - R.airportMinutes };
      return { kind: "full", start: 9 * 60 + 30, end: 20 * 60 + 30 };
    });
  }

  function buildPlan(input, st, cand) {
    const warnings = [];
    const leftovers = [];
    let pool = cand.ok.slice();

    // 預算方案：已知費用太高的景點（必去除外）不排入
    if (st.ticketCap) {
      pool = pool.filter((c) => {
        const t = E.ticket(c.s);
        if (!c.must && t.kind === "known" && t.lo > st.ticketCap) { leftovers.push({ id: c.s.id, why: `門票或消費約 ₩${KT.fmt(t.lo)} 起，預算方案先不排入` }); return false; }
        return true;
      });
    }

    const wins = dayWindows(input);
    const days = wins.map((w, i) => ({ i, kind: w.kind, zone: "seoul", part: "", stops: [] }));
    const fullIdx = days.filter((d) => d.kind === "full").map((d) => d.i);

    // ---- 首爾以外地區 ----
    const byZone = {};
    pool.filter((c) => c.w.zone !== "seoul").forEach((c) => (byZone[c.w.zone] = byZone[c.w.zone] || []).push(c));
    const seoulPool = pool.filter((c) => c.w.zone === "seoul");
    const zoneNeed = (zk) => {
      const z = R.zones[zk];
      if (z.flight) return 2;
      const cities = new Set(byZone[zk].map((c) => c.w.city)).size;
      const stay = byZone[zk].reduce((a, c) => a + E.stayMin(c.s) + R.zoneLocalMin, 0) + (cities - 1) * (z.interCity || 0);
      // 08:30 出發、21:30 前回到首爾，放得下就當天來回
      return z.oneWay * 2 + stay + 135 <= 13 * 60 ? 1 : 2;
    };
    const zoneKeys = Object.keys(byZone).sort((a, b) => {
      const ma = byZone[a].some((c) => c.must), mb = byZone[b].some((c) => c.must);
      if (ma !== mb) return ma ? -1 : 1;
      return byZone[b].length / zoneNeed(b) - byZone[a].length / zoneNeed(a);
    });
    const seoulHalfCap = Math.ceil(st.maxStops / 2) * 2;
    let reserve = st.farMode === "max" ? (seoulPool.length > seoulHalfCap ? 1 : 0) : 1;
    if (!fullIdx.length) reserve = 0;
    let free = fullIdx.slice();
    let farCount = 0;
    zoneKeys.forEach((zk) => {
      const list = byZone[zk];
      const hasMust = list.some((c) => c.must);
      const need = zoneNeed(zk);
      const z = R.zones[zk];
      const zStay = list.reduce((a, c) => a + E.stayMin(c.s), 0);
      const worth = list.length >= 2 || zStay >= 180;
      const allowed = hasMust || (st.farMode === "max" && worth) || (st.farMode === "one" && farCount === 0 && need === 1 && worth);
      const fits = free.length - need >= (hasMust ? 0 : reserve);
      // 需要連續的天數
      let startAt = -1;
      for (let k = 0; k + need <= free.length; k++) {
        if (free[k + need - 1] - free[k] === need - 1) { startAt = k; break; }
      }
      if (!allowed || !fits || startAt < 0) {
        const why = !allowed ? (st.id === "budget" ? "預算方案以首爾為主，遠程地區未排入" : !worth ? `${z.name}只有這 1 個景點，來回約 ${Math.round(z.oneWay / 3) / 10} 小時，先不排入` : "此方案以首爾為主，未安排這個地區")
          : `${z.name}需要 ${need} 天（單程約 ${Math.round(z.oneWay / 60 * 10) / 10} 小時），目前天數不夠`;
        list.forEach((c) => leftovers.push({ id: c.s.id, why }));
        if (hasMust) warnings.push(`必去景點在${z.name}：${why}。可以增加天數，或取消這個必去景點。`);
        return;
      }
      const useDays = free.splice(startAt, need);
      farCount++;
      // 依城市排序，平均分到各天
      const sorted = list.slice().sort((a, b) => a.w.city.localeCompare(b.w.city) || (b.must - a.must));
      const per = Math.ceil(sorted.length / need);
      useDays.forEach((di, k) => {
        const d = days[di];
        d.zone = zk;
        d.part = need === 1 ? "daytrip" : k === 0 ? "go" : "back";
        d.stops = sorted.slice(k * per, (k + 1) * per).map((c) => c.s.id);
      });
    });

    // ---- 首爾：依分區分配到各天 ----
    const seoulDays = days.filter((d) => d.zone === "seoul");
    const capOf = (d) => (d.kind === "full" ? st.maxStops : Math.max(1, Math.ceil(st.maxStops / 2)));
    const minutesOf = (d) => {
      const w = wins[d.i];
      let m = w.end - w.start - 30;
      if (w.start < 14 * 60 && w.end > 12 * 60) m -= 60;
      if (w.end > 18 * 60) m -= 75;
      if (st.free && d.kind === "full") m -= 90;
      return m * st.fill;
    };
    const used = new Map(seoulDays.map((d) => [d.i, 0]));
    const cost = (c) => E.stayMin(c.s) + 22;
    const prio = (c) => (c.must ? 0 : 1);
    const byCluster = {};
    seoulPool.slice().sort((a, b) => prio(a) - prio(b)).forEach((c) => (byCluster[c.w.cluster] = byCluster[c.w.cluster] || []).push(c));
    const clusterOrder = Object.keys(byCluster).sort((a, b) =>
      (byCluster[b].some((c) => c.must) - byCluster[a].some((c) => c.must)) || byCluster[b].length - byCluster[a].length);
    const dayClusters = new Map(seoulDays.map((d) => [d.i, new Set()]));
    const adj = (a, b) => { const k = [a, b].sort().join("-"); return (R.clusterMinutes[k] || R.clusterMinutes[[a, b].join("-")] || R.clusterMinutes[[b, a].join("-")] || 99) <= 30; };
    // 先放滿天，再放抵達與離開日
    const order = seoulDays.slice().sort((a, b) => (a.kind === "depart") - (b.kind === "depart") || a.i - b.i);
    clusterOrder.forEach((cl) => {
      byCluster[cl].forEach((c) => {
        const room = (d) => d.stops.length < capOf(d) && used.get(d.i) + cost(c) <= minutesOf(d) && (!E.isMeal(c.s) || mealsIn(d) < mealCap(d));
        let d = order.find((x) => room(x) && dayClusters.get(x.i).has(cl))
          || order.find((x) => room(x) && [...dayClusters.get(x.i)].some((k) => adj(k, cl)))
          || order.find((x) => room(x) && dayClusters.get(x.i).size === 0);
        if (!d && c.must) d = order.find(room);
        if (!d) { leftovers.push({ id: c.s.id, why: "天數不夠，沒有排進去（可以用「加入景點」手動加入）" }); return; }
        d.stops.push(c.s.id);
        used.set(d.i, used.get(d.i) + cost(c));
        dayClusters.get(d.i).add(cl);
      });
    });

    // ---- 住宿區域：首爾景點最多的分區 ----
    const cnt = {};
    seoulDays.forEach((d) => d.stops.forEach((id) => { const w = E.where(KT.data.spotById[id]); cnt[w.cluster] = (cnt[w.cluster] || 0) + 1; }));
    const mainCl = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0] || "center";
    let lodging = R.lodgingFor[mainCl][st.tier];
    if (st.tier === "low" && !R.lodging[lodging].low) lodging = "dongdaemun";

    const plan = { strategy: st.id, name: st.name, tag: st.tag, tier: st.tier, meal: st.meal, free: st.free, lodging, days, leftovers, warnings };
    // 每天依路線排序
    plan.days.forEach((d) => orderDay(plan, d));
    // 時間超過時，把非必去景點移到「未排入」
    trimOverflow(plan, input, new Set(input.must || []));
    refill(plan, input, st);
    return plan;
  }

  /* 依距離排出每日順序：從住宿出發，每次走最近的下一站 */
  function orderDay(plan, d) {
    if (d.stops.length < 2) return;
    const spots = d.stops.map((id) => ({ id, w: E.where(KT.data.spotById[id]) }));
    let cur = d.zone === "seoul" ? lodgingPlace(plan.lodging) : spots[0].w;
    const out = [];
    const rest = spots.slice();
    if (d.zone !== "seoul") { rest.sort((a, b) => a.w.city.localeCompare(b.w.city)); out.push(rest.shift()); cur = out[0].w; }
    while (rest.length) {
      let bi = 0, bm = Infinity;
      rest.forEach((x, i) => { const m = leg(cur, x.w).min; if (m < bm) { bm = m; bi = i; } });
      const [nx] = rest.splice(bi, 1);
      out.push(nx); cur = nx.w;
    }
    let ids = out.map((x) => x.id);
    // 餐廳類景點盡量放在用餐時間：整天的第一家放在中午附近，其餘放最後（晚餐）
    const meals = ids.filter((id) => E.isMeal(KT.data.spotById[id]));
    if (meals.length && meals.length < ids.length) {
      const others = ids.filter((id) => !meals.includes(id));
      const lunchPos = d.kind === "arrive" ? others.length : d.kind === "depart" ? Math.min(2, others.length) : Math.min(2, others.length);
      if (d.kind === "arrive") ids = others.concat(meals);
      else { others.splice(lunchPos, 0, meals[0]); ids = others.concat(meals.slice(1)); }
    }
    d.stops = ids;
  }
  E.orderDay = orderDay;
  const mealCap = (d) => (d.kind === "full" || d.zone !== "seoul" ? 2 : 1);
  const mealsIn = (d) => d.stops.filter((id) => E.isMeal(KT.data.spotById[id])).length;

  /* 還有空檔的日子，把因時間不夠沒排進的首爾景點補回去 */
  function refill(plan, input, st) {
    const retry = plan.leftovers.filter((l) => /天數不夠|時間不夠/.test(l.why));
    retry.forEach((l) => {
      const w = E.where(KT.data.spotById[l.id]);
      if (!w || w.zone !== "seoul") return;
      const days = plan.days.filter((d) => d.zone === "seoul" && d.stops.length < (d.kind === "full" ? st.maxStops : Math.ceil(st.maxStops / 2)))
        .map((d) => ({ d, m: d.stops.length ? Math.min(...d.stops.map((id) => leg(E.where(KT.data.spotById[id]), w).min)) : leg(lodgingPlace(plan.lodging), w).min }))
        .sort((a, b) => a.m - b.m);
      const isMeal = E.isMeal(KT.data.spotById[l.id]);
      for (const { d } of days) {
        if (isMeal && mealsIn(d) >= mealCap(d)) continue;
        const before = d.stops.slice();
        d.stops.push(l.id);
        orderDay(plan, d);
        const sd = E.schedule(plan, input).days[d.i];
        if (sd.overflow > 0) { d.stops = before; continue; }
        plan.leftovers = plan.leftovers.filter((x) => x !== l);
        break;
      }
    });
  }

  function trimOverflow(plan, input, must) {
    let guard = 0;
    let sch = E.schedule(plan, input);
    while (guard++ < 40) {
      const bad = sch.days.findIndex((sd) => sd.overflow > 0);
      if (bad < 0) break;
      const d = plan.days[bad];
      // 移除最後一個非必去景點
      let k = -1;
      for (let j = d.stops.length - 1; j >= 0; j--) if (!must.has(d.stops[j])) { k = j; break; }
      if (k < 0) { plan.warnings.push(`第 ${bad + 1} 天的必去景點較多，時間可能排不下，請考慮調整。`); break; }
      const [id] = d.stops.splice(k, 1);
      plan.leftovers.push({ id, why: `第 ${bad + 1} 天時間不夠，沒有排進去` });
      sch = E.schedule(plan, input);
    }
  }

  /* ---------- 排出每日時間表（每次修改後都重新計算） ---------- */
  E.schedule = function (plan, input) {
    const wins = dayWindows(input);
    const L = R.lodging[plan.lodging];
    const home = lodgingPlace(plan.lodging);
    const legs = { subway: 0, unknown: new Set(), far: {} };
    const farTrip = (zk) => { legs.far[zk] = (legs.far[zk] || 0) + 1; };
    const out = plan.days.map((d, i) => {
      const win = wins[i];
      const items = [];
      let t = win.start;
      let lunch = false, dinner = false, sinceRest = 0, freeDone = !plan.free || d.kind !== "full" || d.zone !== "seoul";
      const z = d.zone !== "seoul" ? R.zones[d.zone] : null;
      let cur;
      const push = (o) => items.push(o);

      // 起點
      if (d.kind === "arrive") {
        push({ k: "move", t: win.start - R.airportMinutes - 45, dur: R.airportMinutes, title: "抵達仁川機場，搭機場鐵路 AREX 進市區", note: `約 ${R.airportMinutes} 分鐘（估算）・AREX 直達車 ₩${KT.fmt(R.fares.arex.krw)}` });
        push({ k: "hotel", t: win.start - 45, dur: 45, title: `前往住宿區域「${L.name}」放行李、辦入住`, note: "" });
      }
      if (z) {
        if (d.part === "go" || d.part === "daytrip") {
          t = 8 * 60 + 30;
          push({ k: "move", t, dur: z.oneWay, title: `從首爾出發前往${z.name}`, note: `${z.mode}，單程約 ${Math.round(z.oneWay / 6) / 10} 小時（估算）・${fareText(z)}`, far: true });
          t += z.oneWay;
          farTrip(d.zone);
        } else {
          t = 9 * 60;
          push({ k: "hotel", t, dur: 0, title: `從${z.name}當地住宿出發`, note: "" });
        }
        cur = null;
      } else {
        if (d.kind !== "arrive") push({ k: "hotel", t, dur: 0, title: `從住宿區域「${L.name}」出發`, note: "" });
        cur = home;
      }

      const lunchCheck = (spot) => {
        if (!lunch && t >= 11 * 60 + 30 && t <= 14 * 60 + 30 && !(spot && E.isMeal(spot))) {
          push({ k: "meal", t, dur: 60, title: "午餐", note: `在${cur ? E.placeLabel(cur.zone ? cur : home) : "附近"}找餐廳（可參考景點頁的偶像推薦餐廳）` });
          t += 60; lunch = true; sinceRest = 0;
        }
      };
      const dinnerCheck = (spot) => {
        if (!dinner && t >= 17 * 60 + 30 && !(spot && E.isMeal(spot))) {
          push({ k: "meal", t, dur: 75, title: "晚餐", note: `在${cur ? E.placeLabel(cur) : "附近"}用餐` });
          t += 75; dinner = true; sinceRest = 0;
        }
      };

      d.stops.forEach((id, j) => {
        const s = KT.data.spotById[id];
        if (!s) return;
        const w = E.where(s);
        lunchCheck(s); dinnerCheck(s);
        if (cur) {
          const lg = leg(cur, w);
          if (lg.min) {
            push({ k: "move", t, dur: lg.min, title: lg.mode, note: `約 ${lg.min} 分鐘（估算）${lg.fare ? "・地鐵 ₩" + KT.fmt(R.fares.subway.krw) : ""}`, fare: lg.fare ? R.fares.subway.krw : 0 });
            if (lg.fare) legs.subway++;
            if (lg.unknownFare) legs.unknown.add("地方城市市內交通");
            t += lg.min;
          }
        }
        const stay = E.stayMin(s);
        const meal = E.isMeal(s);
        push({ k: "stop", t, dur: stay, id, meal: meal && ((!lunch && t >= 11 * 60 && t <= 14 * 60 + 30) || (!dinner && t >= 17 * 60)) });
        if (meal && !lunch && t >= 11 * 60 && t <= 14 * 60 + 30) lunch = true;
        else if (meal && !dinner && t >= 17 * 60) dinner = true;
        t += stay; sinceRest++;
        cur = w;
        if (!freeDone && j === Math.min(1, d.stops.length - 1)) {
          lunchCheck();
          push({ k: "free", t, dur: 90, title: `自由時間：${E.placeLabel(w)}逛街、咖啡`, note: "不指定店家，依當天心情安排" });
          t += 90; freeDone = true; sinceRest = 0;
        } else if (sinceRest >= 3 && j < d.stops.length - 1) {
          push({ k: "rest", t, dur: 20, title: "休息／彈性時間", note: "" });
          t += 20; sinceRest = 0;
        }
      });
      if (!d.stops.length && d.kind === "full" && !z) {
        push({ k: "free", t: 10 * 60, dur: 8 * 60, title: "自由日：這天沒有排偶像景點", note: "可以自由安排一般觀光、購物或休息；想多跑偶像景點，可以用「加入景點」加進來" });
        t = 18 * 60; lunch = true; freeDone = true;
      }
      if (!freeDone && d.kind === "full" && !z) {
        lunchCheck();
        push({ k: "free", t, dur: 90, title: `自由時間：${E.placeLabel(cur || home)}逛街、咖啡`, note: "不指定店家" });
        t += 90;
      }
      if (!lunch && t < 14 * 60 + 30 && d.kind !== "arrive" && (!z || d.part === "go")) {
        t = Math.max(t, 11 * 60 + 30);
        push({ k: "meal", t, dur: 60, title: "午餐", note: `在${E.placeLabel(cur || home)}找餐廳` });
        t += 60; lunch = true;
      }
      lunchCheck();
      if (d.kind !== "depart" && !(z && d.part !== "go") && t < 17 * 60) {
        const gap = 18 * 60 - t;
        const last = items[items.length - 1];
        if (last && last.k === "free") { last.dur += gap; last.title += "，或回住宿休息"; t += gap; }
        else push({ k: "free", t, dur: gap, title: `自由時間：在${E.placeLabel(cur || home)}逛街、喝咖啡，或回住宿休息`, note: "不指定店家，依體力安排" });
        t += gap;
      }
      if (d.kind !== "depart" || z) dinnerCheck();
      if (d.kind !== "depart" && !dinner && t < 21 * 60 && (!z || d.part === "go")) {
        push({ k: "meal", t: Math.max(t, 18 * 60), dur: 75, title: "晚餐", note: `在${E.placeLabel(cur || home)}用餐` });
        t = Math.max(t, 18 * 60) + 75; dinner = true;
      }

      // 終點
      let end = win.end;
      if (z && (d.part === "back" || d.part === "daytrip")) {
        push({ k: "move", t, dur: z.oneWay, title: `從${z.name}返回首爾住宿「${L.name}」`, note: `約 ${Math.round(z.oneWay / 6) / 10} 小時（估算）・${fareText(z)}${dinner ? "" : "・晚餐可在當地或回首爾後吃"}`, far: true });
        farTrip(d.zone);
        t += z.oneWay;
        end = 22 * 60 + 30;
      } else if (z && d.part === "go") {
        const zl = z.lodging && (z.lodging[plan.tier] || z.lodging.mid);
        push({ k: "hotel", t, dur: 0, title: `入住${z.name}當地住宿`, note: zl ? `每晚每間約 ₩${KT.fmt(zl[0])}–${KT.fmt(zl[1])}（估算）` : "當地住宿價格尚未整理，未計入費用" });
        end = 22 * 60;
      } else if (d.kind === "depart") {
        if (cur) { const lg = leg(cur, home); if (lg.min) { push({ k: "move", t, dur: lg.min, title: "回住宿取行李", note: `約 ${lg.min} 分鐘（估算）`, fare: R.fares.subway.krw }); legs.subway++; t += lg.min; } }
        push({ k: "move", t, dur: R.airportMinutes, title: "搭 AREX 前往仁川機場", note: `建議起飛前 3 小時出發・₩${KT.fmt(R.fares.arex.krw)}` });
        t += R.airportMinutes;
        end = toMin(input.depart || "18:00") - 120;
      } else if (cur) {
        const lg = leg(cur, home);
        if (lg.min) { push({ k: "move", t, dur: lg.min, title: `回到住宿區域「${L.name}」`, note: `約 ${lg.min} 分鐘（估算）`, fare: lg.fare ? R.fares.subway.krw : 0 }); if (lg.fare) legs.subway++; t += lg.min; }
      }
      return { i, items, endT: t, overflow: Math.max(0, Math.round(t - end)), zone: d.zone, part: d.part, kind: d.kind };
    });
    return { days: out, legs };
  };

  function fareText(z) {
    if (!z.fare) return "票價請查 Korail、巴士或航空公司官網";
    return z.fare[0] === z.fare[1] ? `單程每人約 ₩${KT.fmt(z.fare[0])}` : `單程每人約 ₩${KT.fmt(z.fare[0])}–${KT.fmt(z.fare[1])}`;
  }

  /* ---------- 費用估算（每人，韓元） ---------- */
  E.costs = function (plan, input, sch) {
    sch = sch || E.schedule(plan, input);
    const people = Math.max(1, input.people || 1);
    const rows = [];
    const add = (key, label, lo, hi, kind, note) => rows.push({ key, label, lo: Math.round(lo), hi: Math.round(hi), kind, note: note || "" });
    const n = plan.days.length;
    const L = R.lodging[plan.lodging];
    const seoulNights = plan.days.slice(0, n - 1).filter((d) => !(d.zone !== "seoul" && d.part === "go")).length;
    const farNights = n - 1 - seoulNights;
    const rooms = Math.ceil(people / 2);
    const lr = L[plan.tier] || L.mid;
    add("lodging", `住宿：${L.name}（${plan.tier === "low" ? "青旅／平價民宿" : "中價位飯店"}）× ${seoulNights} 晚`, lr[0] * seoulNights * rooms / people, lr[1] * seoulNights * rooms / people, "est", `每晚每間 ₩${KT.fmt(lr[0])}–${KT.fmt(lr[1])}，以 2 人一間計算`);
    if (farNights > 0) {
      const nightsBy = {};
      plan.days.slice(0, n - 1).forEach((d) => { if (d.zone !== "seoul" && d.part === "go") nightsBy[d.zone] = (nightsBy[d.zone] || 0) + 1; });
      Object.entries(nightsBy).forEach(([zk, nn]) => {
        const z = R.zones[zk], zl = z.lodging && (z.lodging[plan.tier] || z.lodging.mid);
        if (zl) add("lodging-far", `${z.name}住宿（${plan.tier === "low" ? "平價" : "中價位"}）× ${nn} 晚`, zl[0] * nn * rooms / people, zl[1] * nn * rooms / people, "est", `每晚每間 ₩${KT.fmt(zl[0])}–${KT.fmt(zl[1])}，以 2 人一間計算。來源：${z.lodging.src}`);
        else add("lodging-far", `${z.name}住宿 × ${nn} 晚`, 0, 0, "none", "這個地區的住宿價格尚未整理，未計入");
      });
    }
    const hasArrive = plan.days[0].kind === "arrive", hasDepart = plan.days[n - 1].kind === "depart";
    const arex = R.fares.arex.krw * ((hasArrive ? 1 : 0) + (hasDepart ? 1 : 0));
    add("airport", "機場鐵路 AREX 直達車（來回）", arex, arex, "known", "使用者確認票價 ₩13,000／趟");
    const sub = sch.legs.subway * R.fares.subway.krw;
    add("subway", `首爾市內地鐵（約 ${sch.legs.subway} 段）`, sub, sub * 1.3, "est", "以基本票價 ₩1,550 計算，長距離會多一點");
    Object.entries(sch.legs.far).forEach(([zk, trips]) => {
      const z = R.zones[zk];
      if (z.fare) add("far-" + zk, `首爾⇄${z.name}交通（${z.mode.split("（")[0]}）× ${trips} 趟`, z.fare[0] * trips, z.fare[1] * trips, "est", `單程每人 ₩${KT.fmt(z.fare[0])}${z.fare[1] !== z.fare[0] ? "–" + KT.fmt(z.fare[1]) : ""}。來源：${z.fareSrc}`);
      else sch.legs.unknown.add(z.name + "交通");
    });
    if (sch.legs.unknown.size) add("far", "未計入：" + [...sch.legs.unknown].join("、"), 0, 0, "none", "地方城市裡的公車、計程車費用依路線而定，尚未估算");
    const m = R.meals[plan.meal];
    const mealDays = Math.max(1, n - 1);
    add("meals", `餐飲（${m.label}）`, m.range[0] * mealDays, m.range[1] * mealDays, "est", `每人每天 ₩${KT.fmt(m.range[0])}–${KT.fmt(m.range[1])}，抵達與離開日各算半天`);
    let tlo = 0, thi = 0;
    const unknownT = [];
    plan.days.forEach((d) => d.stops.forEach((id) => {
      const s = KT.data.spotById[id];
      if (!s || E.isMeal(s)) return;
      const t = E.ticket(s);
      if (t.kind === "known") { tlo += t.lo; thi += t.hi; }
      else if (t.kind === "unknown") unknownT.push(s.nameZh);
    }));
    add("tickets", "景點門票與體驗", tlo, thi, "known", "依 Excel 費用欄" + (unknownT.length ? `；未提供費用：${unknownT.join("、")}` : ""));
    if (input.budget && input.budget.includesFlight && input.flight > 0) {
      const f = KT.engine.toKRW(input.flight, input.budget.currency);
      add("flight", "機票（你填寫的金額）", f, f, "known", "");
    }
    const lo = rows.reduce((a, r) => a + r.lo, 0), hi = rows.reduce((a, r) => a + r.hi, 0);
    return { rows, perLo: lo, perHi: hi, totalLo: lo * people, totalHi: hi * people, people, perDayLo: lo / n, perDayHi: hi / n, missing: rows.filter((r) => r.kind === "none").length };
  };

  /* ---------- 匯率 ---------- */
  /* 匯率來源優先順序：
     1. 使用者自己輸入的匯率（旅遊工具 → 韓元換算），存在 rate
     2. 網站開啟時自動抓的最新匯率，存在 rateAuto（12 小時內不重抓）
     3. 都沒有時用內建預設值（臺灣銀行 2026/12/04 現金牌告中間值） */
  E.DEFAULT_RATE = { twdPerKrw: 0.0252, note: "臺灣銀行 2026/12/04 韓元現金牌告買入與賣出的中間值" };
  const RATE_SOURCES = [
    { name: "ExchangeRate-API", link: "https://www.exchangerate-api.com", url: "https://open.er-api.com/v6/latest/KRW",
      pick: (j) => j && j.result === "success" && j.rates && { v: j.rates.TWD, t: j.time_last_update_unix * 1000 } },
    { name: "fawazahmed0 Currency API", link: "https://github.com/fawazahmed0/exchange-api", url: "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/krw.json",
      pick: (j) => j && j.krw && { v: j.krw.twd, t: Date.parse(j.date + "T00:00:00Z") } },
    { name: "fawazahmed0 Currency API", link: "https://github.com/fawazahmed0/exchange-api", url: "https://latest.currency-api.pages.dev/v1/currencies/krw.json",
      pick: (j) => j && j.krw && { v: j.krw.twd, t: Date.parse(j.date + "T00:00:00Z") } },
  ];
  E.rateInfo = function () {
    const m = KT.load("rate", null);
    if (m && m.twdPerKrw > 0) return { value: m.twdPerKrw, kind: "manual" };
    const a = KT.load("rateAuto", null);
    if (a && a.twdPerKrw > 0) return { value: a.twdPerKrw, kind: "auto", source: a.source, link: a.link, updated: a.updated, fetched: a.fetched };
    return { value: E.DEFAULT_RATE.twdPerKrw, kind: "default", failed: E.rateFailed };
  };
  E.rate = () => E.rateInfo().value;
  E.rateText = (v) => String(Number((v == null ? E.rate() : v).toPrecision(4)));
  E.rateFailed = false;
  E.fetchRate = async function (force) {
    const a = KT.load("rateAuto", null);
    if (!force && a && a.fetched && Date.now() - a.fetched < 12 * 3600 * 1000) return true;
    if (typeof fetch !== "function") { E.rateFailed = true; return false; }
    for (const src of RATE_SOURCES) {
      try {
        const ctrl = typeof AbortController === "function" ? new AbortController() : null;
        const timer = ctrl && setTimeout(() => ctrl.abort(), 8000);
        const res = await fetch(src.url, { cache: "no-store", signal: ctrl && ctrl.signal });
        if (timer) clearTimeout(timer);
        if (!res.ok) continue;
        const got = src.pick(await res.json());
        // 合理範圍檢查：1 韓元換新台幣應該在 0.005～0.1 之間，超出就當作抓錯
        if (!got || !(got.v > 0.005 && got.v < 0.1)) continue;
        KT.save("rateAuto", { twdPerKrw: got.v, source: src.name, link: src.link, updated: isFinite(got.t) ? got.t : null, fetched: Date.now() });
        E.rateFailed = false;
        KT.emit("rate:update");
        return true;
      } catch (e) { /* 換下一個來源 */ }
    }
    E.rateFailed = true;
    KT.emit("rate:update");
    return false;
  };
  E.fetchRate();
  E.toKRW = (amt, cur) => (cur === "KRW" ? amt : amt / E.rate());
  E.toTWD = (krw) => krw * E.rate();
  E.budgetKRW = function (input) {
    const b = input.budget;
    if (!b || !(b.amount > 0)) return null;
    let k = E.toKRW(b.amount, b.currency);
    if (b.scope === "all") k = k / Math.max(1, input.people || 1);
    return k; // 每人
  };

  /* ---------- 評估：統計、優缺點、超支建議 ---------- */
  E.evaluate = function (plan, input) {
    const sch = E.schedule(plan, input);
    const cost = E.costs(plan, input, sch);
    const ids = plan.days.flatMap((d) => d.stops);
    const spots = ids.map((id) => KT.data.spotById[id]).filter(Boolean);
    const groupsHit = new Set(spots.flatMap((s) => s.groups.filter((g) => input.groups.includes(g))));
    const zones = [...new Set(plan.days.map((d) => (d.zone === "seoul" ? "首爾" : R.zones[d.zone].name)))];
    const moveMin = sch.days.reduce((a, d) => a + d.items.filter((x) => x.k === "move" && !x.far).reduce((b, x) => b + x.dur, 0), 0);
    const farMin = sch.days.reduce((a, d) => a + d.items.filter((x) => x.far).reduce((b, x) => b + x.dur, 0), 0);
    const budget = E.budgetKRW(input);
    const stats = {
      spots: spots.length, groupsHit: groupsHit.size, groupsAll: input.groups.length, zones,
      avgMove: Math.round(moveMin / plan.days.length), farHours: Math.round(farMin / 6) / 10,
      leftovers: plan.leftovers.length, overflowDays: sch.days.filter((d) => d.overflow > 0).length,
    };
    const pros = [], cons = [];
    if (plan.strategy === "fan") { pros.push(`排入 ${stats.spots} 個偶像相關景點`); if (stats.farHours) cons.push(`包含首爾以外地區，長途移動約 ${stats.farHours} 小時`); cons.push("每天行程較滿"); }
    if (plan.strategy === "balance") { pros.push("每個整天都留 1.5 小時自由時間，節奏較輕鬆"); cons.push(`偶像景點較少（${stats.spots} 個）`); }
    if (plan.strategy === "budget") { pros.push("住宿與餐飲採平價選擇，預估花費最低"); cons.push("住宿為青旅或平價民宿"); if (plan.leftovers.some((l) => /預算方案/.test(l.why))) cons.push("部分付費或遠程景點未排入"); }
    if (stats.groupsHit < stats.groupsAll) cons.push(`有 ${stats.groupsAll - stats.groupsHit} 個團體的景點沒排進去`);
    else if (stats.groupsAll > 1) pros.push(`${stats.groupsAll} 個團體都有排到`);
    pros.push(`住在${R.lodging[plan.lodging].name}：${R.lodging[plan.lodging].why.split("；")[0]}`);
    if (cost.missing) cons.push("部分費用未計入：" + cost.rows.filter((r) => r.kind === "none").map((r) => r.label.replace(/^未計入：/, "")).join("、"));

    const tips = [];
    if (budget && cost.perHi > budget) {
      const over = Math.round(cost.perLo > budget ? cost.perLo - budget : cost.perHi - budget);
      if (plan.tier === "mid") {
        const alt = R.lodgingFor[R.lodging[plan.lodging].cluster].low;
        const a = R.lodging[alt] && R.lodging[alt].low ? R.lodging[alt] : R.lodging.dongdaemun;
        const save = ((R.lodging[plan.lodging].mid[0] - a.low[0]) * cost.rows.find((r) => r.key === "lodging").lo) / Math.max(1, R.lodging[plan.lodging].mid[0]);
        tips.push(`改住${a.name}的平價民宿，每人約可省 ₩${KT.fmt(Math.max(0, save))}`);
      }
      const paid = spots.filter((s) => !E.isMeal(s) && E.ticket(s).kind === "known" && E.ticket(s).lo > 0).sort((a, b) => E.ticket(b).lo - E.ticket(a).lo);
      if (paid[0]) tips.push(`拿掉「${paid[0].nameZh}」可省約 ₩${KT.fmt(E.ticket(paid[0]).lo)}`);
      tips.push("減少天數或改選「預算優先」方案");
      plan.budgetStatus = { over: true, overBy: over, tips };
    } else plan.budgetStatus = budget ? { over: false, tips } : null;
    plan.stats = stats; plan.pros = pros; plan.cons = cons; plan.cost = cost;
    return plan;
  };

  function markSimilar(plans) {
    for (let i = 0; i < plans.length; i++) for (let j = 0; j < i; j++) {
      const a = plans[i].days.map((d) => d.stops.join(",")).join("|"), b = plans[j].days.map((d) => d.stops.join(",")).join("|");
      if (a === b) plans[i].cons.push(`景點安排與「${plans[j].name}」相同，差別在住宿與預算`);
    }
  }

  /* 替換或加入景點時的候選：同一天所在區域優先 */
  E.alternatives = function (plan, input, dayIdx) {
    const used = new Set(plan.days.flatMap((d) => d.stops));
    const d = plan.days[dayIdx];
    const ref = d.stops.length ? E.where(KT.data.spotById[d.stops[0]]) : d.zone === "seoul" ? lodgingPlace(plan.lodging) : null;
    return E.candidates(Object.assign({}, input, { areas: [] })).ok
      .filter((c) => !used.has(c.s.id))
      .map((c) => ({ s: c.s, w: c.w, min: ref ? leg(ref, c.w).min : 99, sameZone: c.w.zone === d.zone }))
      .sort((a, b) => (b.sameZone - a.sameZone) || a.min - b.min);
  };
})();
