#!/usr/bin/env python3
"""K-Trip：把景點 Excel 轉成網站使用的資料檔。

用法（在 k-trip 資料夾裡執行）：
    pip install openpyxl
    python tools/excel_to_data.py 作業.xlsx

產生：
    data/data.js     網站讀取的資料
    data/spots.json  同一份資料（JSON 格式，方便檢查）
    data/report.md   轉檔報告：可能重複、略過的列、待確認項目

原則：
- Excel 原始檔案不會被修改。
- 韓文名稱、韓文地址、Kakao Map 連結只去掉前後空白，內容不做任何改寫。
- 空白欄位保留為空字串，網站顯示「未提供」。
- 可能重複的景點只會標示，不會自動合併；使用者確認後寫進 config.json 的 confirmedMerges 才合併。
"""
import hashlib
import itertools
import json
import re
import sys
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parent.parent
CONFIG = json.loads((ROOT / "tools" / "config.json").read_text(encoding="utf-8"))

# Excel 標題 → 內部欄位（用標題文字對應，欄位順序改變也沒關係）
HEADERS = {
    "團體名": "group", "團體": "group",
    "景點名稱": "nameZh", "中文名稱": "nameZh",
    "韓文/英文": "nameKo", "景點名稱（韓文）": "nameKo", "韓文名稱": "nameKo",
    "區域": "region",
    "類型": "type",
    "費用": "cost",
    "地址": "addressKo", "地址（韓文）": "addressKo",
    "網址(地圖)": "kakaoUrl", "網址": "kakaoUrl", "網址（Kakao Map 連結）": "kakaoUrl",
    "更新日期": "updated",
    "來源說明": "source",
    "備註": "note",
    # 未來可以在 Excel 增加的欄位
    "成員": "members",
    "圖片": "image", "圖片網址": "image",
    "影片": "video", "影片網址": "video",
}
FIELDS = sorted(set(HEADERS.values()))


def clean(v):
    if v is None:
        return ""
    if isinstance(v, float) and v.is_integer():
        v = int(v)
    if hasattr(v, "strftime"):
        return v.strftime("%Y-%m-%d")
    return str(v).replace("\xa0", " ").strip()


def norm(s):
    return re.sub(r"[\s()（）「」『』·・:：,，.。'\"&]", "", s or "").lower()


def make_id(prefix, text):
    return prefix + hashlib.sha1(text.encode("utf-8")).hexdigest()[:8]


def group_id(name):
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    return slug or make_id("g", name)


def categorize(type_text):
    """回傳 (分類清單, 是否待確認, 補充說明)"""
    m = CONFIG["typeMap"].get(type_text)
    if m is not None and not type_text.startswith("_"):
        return list(m["cats"]), bool(m.get("pending")), m.get("relation", "")
    if not type_text:
        return [], True, "Excel「類型」欄空白"
    cats = [cid for cid, kws in CONFIG["keywordRules"].items()
            if not cid.startswith("_") and any(k in type_text for k in kws)]
    return cats, True, "新的類型寫法，依關鍵字自動歸類，請確認"


def area_of(region, address):
    text = region + " " + address
    for kw, area in CONFIG["areaRules"]:
        if kw in text:
            return area
    return ""


REGION_CITY = {"巨濟": "거제시", "水原": "수원시", "順天": "순천시", "江陵": "강릉시", "濟州": "제주시",
               "平昌": "평창군", "禮山": "예산군", "東海": "동해시", "三陟": "삼척시", "龍仁": "용인시", "釜山": "부산",
               "大邱": "대구", "春川": "춘천시", "坡州": "파주시"}


def locate(address, region):
    """從韓文地址判斷所在城市與區（行程規劃用）。地址沒有時才用中文區域猜城市，並標記 approx。"""
    a = address or ""
    m = re.search(r"서울(?:특별시)?\s+(\S+구)", a)
    if m:
        return {"city": "서울", "district": m.group(1), "approx": False}
    m = re.search(r"부산(?:광역시)?\s+(\S+구)", a)
    if m:
        return {"city": "부산", "district": m.group(1), "approx": False}
    m = re.search(r"대구(?:광역시)?\s+(\S+구|\S+군)", a)
    if m:
        return {"city": "대구", "district": m.group(1), "approx": False}
    for m in re.finditer(r"(\S+?[시군])(?=\s|$)", a):
        c = m.group(1)
        if "특별" not in c and "광역" not in c and "통합" not in c:
            return {"city": c, "district": "", "approx": False}
    for zh, city in REGION_CITY.items():
        if zh in (region or ""):
            return {"city": city, "district": "", "approx": True}
    if "首爾" in (region or ""):
        return {"city": "서울", "district": "", "approx": True}
    return None


def kakao_ok(url):
    return bool(re.match(r"^https://(place\.map\.kakao\.com/\d+|kko\.to/\S+|map\.kakao\.com/\S*)$", url))


def main(xlsx):
    wb = openpyxl.load_workbook(xlsx, data_only=True)
    sheet_info = [(ws.title, ws.max_row) for ws in wb.worksheets]
    ws = wb.worksheets[0]
    header = [clean(c.value) for c in ws[1]]
    colmap = {i: HEADERS[h] for i, h in enumerate(header) if h in HEADERS}
    unknown_headers = [h for h in header if h and h not in HEADERS]

    groups, rows, skipped = {}, [], []
    for r_cells in ws.iter_rows(min_row=2):
        rn = r_cells[0].row
        r = {f: "" for f in FIELDS}
        for i, f in colmap.items():
            if i < len(r_cells):
                c = r_cells[i]
                r[f] = clean(c.value)
                # 若儲存格是超連結而文字不同，以超連結為準（保留原始連結）
                if f == "kakaoUrl" and c.hyperlink and c.hyperlink.target and not r[f]:
                    r[f] = c.hyperlink.target.strip()
        if not any(r.values()):
            continue
        if not r["group"] or not r["nameZh"]:
            skipped.append((rn, r))
            continue
        gkey = r["group"].lower().replace(" ", "")
        gname = CONFIG["groupNames"].get(gkey, r["group"])
        gid = group_id(gname)
        if gid not in groups:
            groups[gid] = {"id": gid, "name": gname, "order": len(groups) + 1, "count": 0, "members": []}
        r["gid"], r["gname"], r["row"] = gid, gname, rn
        rows.append(r)

    # ---- 合併使用者確認過的重複景點 ----
    key_of = lambda r: f"{r['gname']}|{r['nameZh']}"
    merge_target = {}
    for grp in CONFIG["confirmedMerges"]["list"]:
        for k in grp:
            merge_target[k] = grp[0]

    spots, by_key = [], {}
    for r in rows:
        k = key_of(r)
        cats, pending, relation = categorize(r["type"])
        link = {
            "group": r["gid"], "type": r["type"], "note": r["note"], "source": r["source"],
            "cost": r["cost"], "categories": cats, "typePending": pending, "relation": relation,
            "row": r["row"],
        }
        tgt = merge_target.get(k)
        if tgt and tgt in by_key:
            s = by_key[tgt]
            s["links"].append(link)
            s["rows"].append(r["row"])
            by_key[k] = s
            continue
        s = {
            "id": make_id("s", k),
            "nameZh": r["nameZh"], "nameKo": r["nameKo"],
            "region": r["region"], "area": area_of(r["region"], r["addressKo"]),
            "cost": r["cost"], "addressKo": r["addressKo"], "kakaoUrl": r["kakaoUrl"],
            "loc": locate(r["addressKo"], r["region"]),
            "kakaoValid": kakao_ok(r["kakaoUrl"]) if r["kakaoUrl"] else None,
            "updated": r["updated"],
            "images": [r["image"]] if r["image"] else [],
            "videos": [r["video"]] if r["video"] else [],
            "members": [m.strip() for m in re.split(r"[、,，/]", r["members"]) if m.strip()],
            "links": [link], "rows": [r["row"]],
            "flags": [], "dupes": [], "merged": False,
        }
        by_key[k] = s
        spots.append(s)

    for s in spots:
        s["merged"] = len(s["links"]) > 1
        cats = []
        for l in s["links"]:
            cats += [c for c in l["categories"] if c not in cats]
        s["categories"] = cats
        s["groups"] = list(dict.fromkeys(l["group"] for l in s["links"]))
        if any(l["typePending"] for l in s["links"]):
            s["flags"].append("類型待確認")
        gnames = {groups[g]["name"] for g in s["groups"]}
        for f in CONFIG["spotNotes"]:
            if f["nameZh"].strip() == s["nameZh"] and f["group"] in gnames:
                s["flags"].append(f["flag"]) if f.get("flag") else s.setdefault("infos", []).append(f["info"])
        for g in s["groups"]:
            groups[g]["count"] += 1

    # ---- 可能重複檢查（只標示，不合併） ----
    not_same = {frozenset(p) for p in CONFIG["notSameSpot"]["list"]}
    dupes = []
    for a, b in itertools.combinations(spots, 2):
        why = []
        na, nb = norm(a["nameZh"]), norm(b["nameZh"])
        if na and na == nb:
            why.append("中文名稱相同")
        elif na and nb and min(len(na), len(nb)) >= 3 and (na in nb or nb in na):
            why.append("中文名稱相似")
        if norm(a["nameKo"]) and norm(a["nameKo"]) == norm(b["nameKo"]):
            why.append("韓文名稱相同")
        if norm(a["addressKo"]) and norm(a["addressKo"]) == norm(b["addressKo"]):
            why.append("韓文地址相同")
        if a["kakaoUrl"] and a["kakaoUrl"] == b["kakaoUrl"]:
            why.append("Kakao 連結相同")
        if not why:
            continue
        ka = f"{groups[a['groups'][0]]['name']}|{a['nameZh']}"
        kb = f"{groups[b['groups'][0]]['name']}|{b['nameZh']}"
        if frozenset((ka, kb)) in not_same:
            continue
        dupes.append((a, b, why))
        a["dupes"].append({"id": b["id"], "why": why})
        b["dupes"].append({"id": a["id"], "why": why})
    for s in spots:
        if s["dupes"]:
            s["flags"].insert(0, "可能重複")

    # ---- 輸出 ----
    cats_out = [{k: c[k] for k in ("id", "name", "short", "desc", "why")} for c in CONFIG["categories"]]
    used_areas = {s["area"] for s in spots if s["area"]}
    areas = [a for a in CONFIG["areaOrder"] if a in used_areas] + sorted(used_areas - set(CONFIG["areaOrder"]))
    data = {
        "version": 1,
        "categories": cats_out,
        "areas": areas,
        "groups": sorted(groups.values(), key=lambda g: g["order"]),
        "spots": spots,
    }
    out = ROOT / "data"
    out.mkdir(exist_ok=True)
    js = json.dumps(data, ensure_ascii=False, indent=1)
    (out / "spots.json").write_text(js, encoding="utf-8")
    (out / "data.js").write_text(
        "// 由 tools/excel_to_data.py 自動產生。請修改 Excel 或 tools/config.json 後重新轉檔，不要手動編輯。\n"
        "window.KTRIP_DATA = " + js + ";\n", encoding="utf-8")

    rep = ["# K-Trip 轉檔報告", ""]
    rep.append(f"- 工作表：{'、'.join(f'{t}（{n} 列）' for t, n in sheet_info)}；讀取第一個工作表")
    rep.append(f"- 團體：{len(groups)} 個（{'、'.join(g['name'] + ' ' + str(g['count']) for g in data['groups'])}）")
    rep.append(f"- 景點：{len(spots)} 個（Excel 有景點名稱的列：{len(rows)} 列）")
    if unknown_headers:
        rep.append(f"- 沒有對應的欄位（未使用）：{'、'.join(unknown_headers)}")
    rep += ["", "## 可能重複的景點（未合併，等待確認）", ""]
    for a, b, why in dupes:
        rep.append(f"- 第 {a['rows'][0]} 列 {a['nameZh']}（{groups[a['groups'][0]]['name']}） ↔ "
                   f"第 {b['rows'][0]} 列 {b['nameZh']}（{groups[b['groups'][0]]['name']}）：{'、'.join(why)}")
    if not dupes:
        rep.append("- 無")
    rep += ["", "## 已合併（使用者確認）", ""]
    rep += [f"- {s['nameZh']}：第 {'、'.join(map(str, s['rows']))} 列" for s in spots if s["merged"]] or ["- 無"]
    rep += ["", "## 略過的列（缺團體或景點名稱，網站不顯示，Excel 原樣保留）", ""]
    for rn, r in skipped:
        filled = "；".join(f"{k}={v}" for k, v in r.items() if v)
        rep.append(f"- 第 {rn} 列：{filled}")
    if not skipped:
        rep.append("- 無")
    rep += ["", "## 類型待確認", ""]
    for s in spots:
        for l in s["links"]:
            if l["typePending"]:
                rep.append(f"- 第 {l['row']} 列 {s['nameZh']}：類型「{l['type'] or '空白'}」→ "
                           f"{'、'.join(l['categories']) or '未分類'}（{l['relation']}）")
    rep += ["", "## 資料待確認", ""]
    flagged = [(s, f) for s in spots for f in s["flags"] if f.startswith("資料待確認")]
    rep += [f"- {s['nameZh']}：{f}" for s, f in flagged] or ["- 無"]
    rep += ["", "## Kakao Map 連結", ""]
    rep.append(f"- 有連結：{sum(1 for s in spots if s['kakaoUrl'])} 個；未提供：{sum(1 for s in spots if not s['kakaoUrl'])} 個")
    bad = [s for s in spots if s["kakaoUrl"] and not s["kakaoValid"]]
    rep += [f"- 格式不像 Kakao Map 連結：{s['nameZh']} {s['kakaoUrl']}" for s in bad]
    rep += ["", "## 無法判斷大區（區域與地址都沒有可辨識的地名）", ""]
    rep += [f"- {s['nameZh']}" for s in spots if not s["area"]] or ["- 無"]
    (out / "report.md").write_text("\n".join(rep) + "\n", encoding="utf-8")
    print(f"完成：{len(groups)} 個團體、{len(spots)} 個景點；可能重複 {len(dupes)} 組；略過 {len(skipped)} 列。詳見 data/report.md")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "作業.xlsx")
