/* K-Trip 旅遊參考資料：行程規劃引擎估算時間與費用用。
   所有數字都是「參考值」，網站上會標示估算或來源。來源整理在 k-trip-plan/旅遊參考表.md。
   更新價格時只要改這個檔案。 */
(function () {
  "use strict";
  window.KT_REF = {
    updated: "2026-12-12",

    /* ---------- 首爾分區（依「區」分組，同組或相鄰組的景點排在同一天） ---------- */
    seoulClusters: {
      west:    { name: "弘大・新村一帶",   districts: ["마포구", "서대문구", "은평구"] },
      center:  { name: "明洞・鐘路一帶",   districts: ["종로구", "중구"] },
      yongsan: { name: "龍山・梨泰院一帶", districts: ["용산구"] },
      east:    { name: "聖水・首爾林一帶", districts: ["성동구", "광진구", "동대문구", "성북구", "중랑구"] },
      gangnam: { name: "江南・狎鷗亭一帶", districts: ["강남구", "서초구", "송파구", "강동구"] },
      yeouido: { name: "汝矣島一帶",       districts: ["영등포구", "동작구", "구로구"] },
    },
    // 分區之間大眾運輸移動時間（分鐘，估算，含步行與等車）
    clusterMinutes: {
      "center-west": 25, "center-yongsan": 20, "center-east": 25, "center-gangnam": 35, "center-yeouido": 30,
      "west-yongsan": 30, "west-east": 40, "west-gangnam": 45, "west-yeouido": 25,
      "yongsan-east": 30, "yongsan-gangnam": 30, "yongsan-yeouido": 20,
      "east-gangnam": 25, "east-yeouido": 40, "gangnam-yeouido": 35,
    },
    sameDistrictMin: 15,   // 同一區內移動（估算）
    sameClusterMin: 20,    // 同分區、不同區（估算）

    /* ---------- 首爾以外地區（從首爾出發的單程時間，估算；票價未整理） ---------- */
    zones: {
      // fare：首爾出發單程每人票價 [低, 高]（韓元）；lodging：當地每晚每間房 [低, 高]，null＝尚未整理
      suwon:    { name: "水原",   cities: ["수원시"], oneWay: 70,  mode: "紅色廣域巴士或地鐵",
                  fare: [3200, 3200], fareSrc: "京畿道直行座席巴士交通卡票價（2025/10/25 起，世界日報）" },
      yongin:   { name: "龍仁（愛寶樂園）", cities: ["용인시"], oneWay: 75, mode: "巴士（例如江南出發的 5002 號）",
                  fare: [3200, 3200], fareSrc: "京畿道直行座席巴士交通卡票價（2025/10/25 起，世界日報）" },
      yesan:    { name: "禮山",   cities: ["예산군"], oneWay: 120, mode: "火車（龍山→禮山，無窮花號或 ITX-마음）",
                  fare: [8300, 12300], fareSrc: "龍山→禮山 無窮花號 ₩8,300、ITX-마음 ₩12,300（火車時刻網站，2026/12）" },
      gangwon:  { name: "江原道（江陵・平昌・東海・三陟・旌善）", cities: ["강릉시", "평창군", "동해시", "삼척시", "정선군"], oneWay: 150, mode: "KTX（首爾站→江陵）", interCity: 60,
                  fare: [27600, 27600], fareSrc: "首爾站→江陵 KTX 一般室（火車時刻網站）；平昌、東海、三陟、旌善以此估算",
                  lodging: { low: [50000, 90000], mid: [95000, 175000], src: "BudgetYourTrip 江陵平均房價（美元，約 1,450 韓元換算）" } },
      geoje:    { name: "巨濟", cities: ["거제시"], oneWay: 270, mode: "高速巴士（首爾南部→古縣）",
                  fare: [44400, 53800], fareSrc: "首爾南部→古縣 優等 ₩44,400、Premium ₩53,800（巴士時刻網站，2026/12）" },
      suncheon: { name: "順天", cities: ["순천시"], oneWay: 170, mode: "KTX（龍山→順天）",
                  fare: [42300, 42300], fareSrc: "龍山→順天 KTX 一般室（火車時刻網站，2026/12）" },
      paju:     { name: "坡州", cities: ["파주시"], oneWay: 80, mode: "直行座席巴士（例如弘大入口出發的 2200 號，往交河）",
                  fare: [3200, 3200], fareSrc: "京畿道直行座席巴士交通卡票價（2025/10/25 起，世界日報）；2200 號路線見 koreacharts 公車資訊" },
      chuncheon:{ name: "春川", cities: ["춘천시"], oneWay: 100, mode: "ITX-青春（龍山→南春川，約 70～80 分）",
                  fare: [9600, 9600], fareSrc: "龍山→南春川 ITX-青春 一般室成人 ₩9,600（火車時刻網站，2026/12）" },
      daegu:    { name: "大邱", cities: ["대구"], oneWay: 130, mode: "KTX（首爾站→東大邱，約 1 小時 36 分起）",
                  fare: [39000, 39000], fareSrc: "首爾→東大邱 KTX 一般室成人 ₩39,000（火車時刻網站，2026/12）" },
      busan:    { name: "釜山", cities: ["부산"], oneWay: 170, mode: "KTX（首爾→釜山）",
                  fare: [54400, 54400], fareSrc: "首爾→釜山 KTX，2026/9/1 KTX・SRT 整合後票價（京鄉新聞 2026/8/6）",
                  lodging: { low: [50000, 100000], mid: [90000, 180000], src: "Korea Tips Daily 釜山住宿價格指南（2026/5）" } },
      jeju:     { name: "濟州", cities: ["제주시", "서귀포시"], oneWay: 180, mode: "國內線飛機（金浦→濟州，含往返機場）", flight: true,
                  fare: [49000, 109000], fareSrc: "金浦→濟州 單程常見價格（KAYAK，價格每天變動）",
                  lodging: { low: [55000, 100000], mid: [115000, 215000], src: "BudgetYourTrip 濟州市平均房價（美元，約 1,450 韓元換算）" } },
    },
    zoneLocalMin: 25, // 地方城市內景點之間移動（估算，多為計程車或公車）

    /* ---------- 交通費（韓元） ---------- */
    fares: {
      subway: { krw: 1550, label: "首都圈地鐵基本票價（交通卡）", source: "亞洲經濟 2025/6/28" },
      arex: { krw: 13000, label: "AREX 直達車 仁川機場—首爾站", source: "使用者確認" },
      taxiBase: { krw: 4800, label: "首爾計程車白天起跳", source: "Korea Herald 2026/10" },
    },
    airportMinutes: 60, // 仁川機場—首爾市區（AREX 約 43 分＋轉乘，估算）

    /* ---------- 住宿（每晚每間房，韓元）。來源：Seoul Tourism「Where to stay in Seoul」2026 ---------- */
    lodging: {
      hongdae:   { name: "弘大", cluster: "west",    why: "青旅選擇最多、AREX 直達機場、平價美食多；週末晚上較吵", low: [50000, 80000], mid: [100000, 200000] },
      myeongdong:{ name: "明洞", cluster: "center",  why: "位於市中心，地鐵 2、4 號線，往各區都方便", low: [60000, 100000], mid: [120000, 250000] },
      jongno:    { name: "仁寺洞・鐘路", cluster: "center", why: "走路可到古宮，晚上安靜", low: [60000, 150000], mid: [100000, 200000] },
      dongdaemun:{ name: "東大門", cluster: "center", why: "交通樞紐、平價住宿多，近廣藏市場", low: [40000, 70000], mid: [80000, 150000] },
      itaewon:   { name: "梨泰院", cluster: "yongsan", why: "靠近龍山 HYBE 一帶，異國餐廳多；坡多", low: [50000, 80000], mid: [100000, 180000] },
      seongsu:   { name: "聖水洞", cluster: "east",   why: "SM、首爾林與咖啡廳集中，地鐵 2 號線", low: [60000, 120000], mid: [100000, 180000] },
      gangnam:   { name: "江南", cluster: "gangnam",  why: "江南追星景點集中、地鐵樞紐；離古宮較遠", low: null, mid: [120000, 200000] },
      yeouido:   { name: "汝矣島", cluster: "yeouido", why: "漢江公園旁，地鐵 5、9 號線；平價選擇少", low: null, mid: [130000, 200000] },
    },
    // 各分區預設推薦的住宿區域（mid＝一般、low＝省錢）
    lodgingFor: {
      west: { mid: "hongdae", low: "hongdae" },
      center: { mid: "myeongdong", low: "dongdaemun" },
      yongsan: { mid: "itaewon", low: "itaewon" },
      east: { mid: "seongsu", low: "dongdaemun" },
      gangnam: { mid: "gangnam", low: "seongsu" },
      yeouido: { mid: "yeouido", low: "hongdae" },
    },

    /* ---------- 餐飲（每人每天，韓元）。來源：Namane 2026 韓國餐飲價格 ---------- */
    meals: {
      low: { range: [24000, 33000], label: "便利商店早餐＋兩餐一般餐廳（拌飯、湯飯等）" },
      mid: { range: [35000, 62000], label: "早餐＋一般餐廳＋烤肉或特色餐＋咖啡" },
    },

    /* ---------- 建議停留時間（分鐘，估算），依景點名稱與類型的關鍵字判斷 ---------- */
    stayRules: [
      [["愛寶樂園", "에버랜드", "樂園"], 300],
      [["博物館", "박물관", "植物園", "藝術世界", "아트월드"], 120],
      [["休養林", "牧場", "露營", "溫泉", "濕地", "海水浴場", "纜車", "宮", "寺", "城", "Castle", "公園", "林", "海金剛", "水庫", "六百畝"], 90],
      [["市場", "吊橋", "大道", "Road", "人行道", "文化"], 50],
      [["公司", "大樓", "總部", "舊址", "娛樂"], 25],
      [["咖啡", "café", "cafe", "Café", "麵包", "貝果", "Bagel", "布丁", "ASOTO", "OEAT", "deleine", "GS25", "&meal", "mmn", "Fawcett"], 45],
      [["餐廳", "食堂", "料理", "湯飯", "年糕", "pizza", "Pizza", "Pocha", "一味", "屋", "早午餐", "고을"], 60],
    ],
    defaultStay: 60,
    mealKeywords: ["餐廳", "食堂", "料理", "湯飯", "年糕", "Pizza", "Pocha", "一味", "實費屋", "火桶", "고을", "早午餐", "&meal"],
  };
})();
