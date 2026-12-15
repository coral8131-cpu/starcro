// =====================================================================
// 사고사례 Archive (신 DB) - 자연어 검색 엔진 (nl.js)
// 문장 → 조건(등급·지역·연도·분류태그·키워드) 로 풀고, 조건에 맞는 사례를 1·2순위로 정렬한다.
// 분류태그는 새 DB의 TAG_DICT(설비 EQ_/사고유형 AT_/작업유형 WK_/허가유형 PTW_/위험요인 HZ_ …)를 그대로 쓴다.
// 오프라인(서버·AI 키 불필요). 의존: TAG_DICT (data.js)
// =====================================================================
(function (root) {
  "use strict";

  // 현장 말투 → 태그코드 (사전에 없는 표현은 아래 '자유 키워드'로 본문에서 직접 찾음)
  const SYN = {
    AT_FALL: ["추락", "떨어", "낙상", "굴러 떨"], AT_LEAK: ["누출", "샜", "새서", "새어", "누유", "방출", "누설"], AT_FIRE: ["화재", "불이", "불났", "발화"],
    AT_EXP: ["폭발", "터졌", "터짐"], AT_RUPTURE: ["파열"], AT_CAUGHT: ["끼임", "협착", "끼였", "끼인", "말려"], AT_CRUSH: ["깔림", "압사", "깔렸"], AT_STRUCK: ["낙하", "맞음", "맞은", "비래"],
    AT_ELEC: ["감전"], AT_TOXIC: ["질식", "중독", "산소결핍"], AT_SLIP: ["미끄러", "넘어짐", "넘어져", "전도"], AT_COLLAPSE: ["붕괴", "무너"], AT_COLLISION: ["충돌", "부딪"],
    AT_DROWN: ["익사", "물에 빠"], AT_BURN: ["화상"], AT_CUT: ["베임", "찔림", "절단"], AT_SPILL: ["유출", "쏟"], AT_OVERFILL: ["과충전", "넘침"], AT_VEH: ["교통사고"],
    WK_CONFINED: ["밀폐", "맨홀", "탱크 내부", "탱크내부"], WK_HOT: ["용접", "화기", "절단작업", "그라인더"], WK_HEIGHT: ["고소", "지붕"], WK_EXCAV: ["굴착", "터파기", "타공사"],
    WK_LIFT: ["양중", "인양", "중량물"], WK_MAINT: ["정비", "보수", "수리"], WK_INSPECT: ["점검", "검사", "진단"], WK_CLEAN: ["청소", "세정", "세척"], WK_TRANSFER: ["출하", "입고", "하역", "상하차"],
    WK_DEMO: ["철거", "해체"], WK_ELEC: ["전기작업", "전기 작업"], WK_DRIVE: ["운전 중", "차량운행"], WK_LINEBREAK: ["배관개방", "라인 브레이킹", "라인브레이킹"], WK_OP: ["정상운전"],
    EQ_TANK: ["탱크", "저장조", "저장탱크"], EQ_PIPE: ["배관", "파이프라인", "송유관", "파이프"], EQ_VALVE: ["밸브"], EQ_PUMP: ["펌프"], EQ_COMP: ["압축기", "컴프레서"], EQ_CRANE: ["크레인", "호이스트", "리프트"],
    EQ_HEIGHT_EQUIP: ["사다리", "비계", "고소작업대", "발판"], EQ_HEAVY: ["굴착기", "지게차", "중장비", "덤프", "굴삭기", "로더"], EQ_FLANGE: ["플랜지", "가스켓"], EQ_HOSE: ["호스", "로딩암"],
    EQ_VEH: ["탱크로리", "트럭", "화물차", "차량"], EQ_ELEC: ["전기설비", "변압기", "배전반", "분전반"], EQ_STRUCTURE: ["구조물", "철골", "거푸집", "동바리"], EQ_PRODMACH: ["프레스", "컨베이어", "생산기계"],
    EQ_VESSEL: ["압력용기", "반응기", "보일러"], EQ_WELD: ["용접부"], EQ_CONVEYOR: ["컨베이어"],
    HZ_FLAM: ["인화성", "가연성"], HZ_TOX: ["독성", "유해물질"], HZ_OXY: ["산소결핍"], HZ_ELEC: ["전기에너지"],
    PTW_HOT: ["화기작업허가", "화기허가"], PTW_CONF: ["밀폐공간 출입"], PTW_EXC: ["굴착작업허가", "굴착허가"], PTW_HEIGHT: ["고소작업허가", "고소허가"], PTW_LIFT: ["중량물작업허가"], PTW_ELEC: ["전기작업허가"], PTW_LINE: ["배관개방허가"],
    FM_CORR: ["부식"], FM_FATIGUE: ["피로균열"], FM_EXTFORCE: ["제3자", "외력"], HF_PROC: ["절차 미흡", "절차 미준수"], HF_TRAIN: ["교육 부족"], HF_SUPV: ["감독 부족"]
  };
  const COUNTRY_SYN = { "대한민국": ["국내", "한국", "대한민국", "우리나라"], "USA": ["미국", "usa"], "CANADA": ["캐나다"], "INDIA": ["인도"], "France": ["프랑스"], "United Kingdom": ["영국"], "Belgium": ["벨기에"], "Germany": ["독일"], "China": ["중국"] };
  const STOP = new Set(["사례", "사고", "사고사례", "알려줘", "알려", "찾아줘", "찾아", "보여줘", "보여", "검색", "관련", "내용", "발생", "발생한", "있었던", "있는", "어떤", "좀", "에서", "때", "경우", "하는", "한", "및", "대한", "위한", "작업", "중", "시", "것", "해줘", "주세요", "최근", "이후", "이전", "사망", "부상", "사망사고", "사고사례를", "해외"]);
  // 요청·지시 말투(조사해줘, 알려주세요, 이중에서 …)는 검색어가 아니다
  const FILLER = /^(조사|검색|조회|확인|정리|분석|찾아|알려|보여|추려|골라|뽑아|좁혀|걸러)?(해|하|해서|해봐|해줘|해줄래|해주세요|해 ?주|줘|주세요|보자|봐|라|줄래)?(줘|주세요|봐줘|줄래|라|요)?$|^(이중|그중|이 ?중|그 ?중|여기|거기|이들|그들|위|앞|방금|이전|결과|중에서|중에|인한|인해|대한|관한|관련한|대해|위한|통한|따른|으로|에서만)(에서|에서만|에서의|에|의|만|서)?$/;
  const JOSA = /(으로써|으로서|으로|에서|에게|까지|부터|처럼|보다|에는|에도|이라|이며|이고|하고|했던|을|를|이|가|은|는|의|에|로|과|와|도|만)$/;

  const tagLabel = (code) => (TAG_DICT[code] ? TAG_DICT[code].l : code);
  const tagGroup = (code) => (TAG_DICT[code] ? TAG_DICT[code].g : "");

  // 태그 라벨에서 자동 키워드 생성 (예: "고소작업대·비계·사다리" → 고소작업대, 비계, 사다리)
  let AUTO = null;
  function autoKeywords() {
    if (AUTO) return AUTO;
    AUTO = {};
    Object.entries(TAG_DICT).forEach(([code, v]) => {
      if (/^(TR|DM)_/.test(code)) return; // 신뢰도·피해 태그는 문장 자동인식 대상이 아님(전용 문구로만 인식)
      const set = new Set(SYN[code] || []);
      v.l.replace(/\([^)]*\)/g, " ").split(/[·,/ ]+/).forEach((w) => { w = w.trim(); if (w.length >= 2 && !/^(일반|기타|사고|작업|설비|시설|대책|개선|미흡|관리)$/.test(w)) set.add(w); });
      AUTO[code] = [...set];
    });
    return AUTO;
  }

  function parse(input) {
    const raw = String(input || "").trim();
    let t = " " + raw.toLowerCase() + " ";
    const p = { raw, grade: "", region: "", country: "", yearFrom: null, yearTo: null, fatal: false, dmg: "", tags: [], terms: [] };
    let m;
    // 등급
    if ((m = t.match(/신뢰도?\s*([abc])(?![a-z])/i))) { p.grade = m[1].toUpperCase(); t = t.replace(m[0], " "); }
    else if ((m = t.match(/(?:^|[^a-z])([abc])\s*(?:등급|급(?![여식수속료합유]))/))) { p.grade = m[1].toUpperCase(); t = t.replace(m[0], " "); }
    else if ((m = t.match(/(에이|비|씨)\s*(?:등급|급)/))) { p.grade = ({ "에이": "A", "비": "B", "씨": "C" })[m[1]]; t = t.replace(m[0], " "); }
    else if (/상세조사|고신뢰/.test(t)) { p.grade = "A"; t = t.replace(/상세조사|고신뢰/, " "); }
    // 연도
    const y0 = new Date().getFullYear();
    if ((m = t.match(/((?:19|20)\d\d)\s*년?\s*[~\-–]\s*((?:19|20)\d\d)/))) { p.yearFrom = +m[1]; p.yearTo = +m[2]; t = t.replace(m[0], " "); }
    else if ((m = t.match(/((?:19|20)\d\d)\s*년?\s*(이후|이전|부터|까지)/))) { if (m[2] === "이후" || m[2] === "부터") p.yearFrom = +m[1]; else p.yearTo = +m[1]; t = t.replace(m[0], " "); }
    else if ((m = t.match(/최근\s*(\d{1,2})\s*년/))) { p.yearFrom = y0 - +m[1]; p.yearTo = y0; t = t.replace(m[0], " "); }
    else if ((m = t.match(/((?:19|20)\d\d)\s*년/))) { p.yearFrom = p.yearTo = +m[1]; t = t.replace(m[0], " "); }
    // 사망
    if (/사망|숨진|숨졌|인명\s*피해|중대재해/.test(t)) p.fatal = true;
    // 피해 규모(자료 신뢰도와 별개)
    if ((m = t.match(/대형\s*(사고|재해|피해)|다수\s*(의\s*)?(사망|인명)|대규모\s*(사고|피해|인명)/))) { p.dmg = "major"; t = t.replace(m[0], " "); }
    else if ((m = t.match(/(부상|환경)\s*(사고|피해)\s*(만|위주)?/))) { p.dmg = "injury"; t = t.replace(m[0], " "); }
    else if ((m = t.match(/(설비|재산)\s*(피해|손실)\s*(사고|만|위주)?/))) { p.dmg = "property"; t = t.replace(m[0], " "); }
    // 지역·국가
    if (/해외|외국/.test(t)) p.region = "해외";
    for (const [c, ws] of Object.entries(COUNTRY_SYN)) if (ws.some((w) => t.includes(w))) { p.country = c; p.region = c === "대한민국" ? "국내" : "해외"; ws.forEach((w) => (t = t.split(w).join(" "))); break; }
    if (!p.country && /국내/.test(t)) p.region = "국내";
    // 태그: 사전(SYN+자동키워드) 중 긴 말 우선, 매칭된 말은 지움
    const pairs = [];
    Object.entries(autoKeywords()).forEach(([code, ws]) => ws.forEach((w) => pairs.push([w.toLowerCase(), code])));
    pairs.sort((a, b) => b[0].length - a[0].length);
    const got = new Set();
    for (const [w, code] of pairs) { if (t.includes(w)) { got.add(code); t = t.split(w).join(" "); } }
    p.tags = [...got];
    // 남은 말 → 자유 키워드
    t.split(/[\s,.;:!?()\[\]"'·/]+/).forEach((tok) => {
      if (FILLER.test(tok)) return;
      let w = tok.replace(JOSA, "").replace(/(하다가|하다|하던|하는|하면서|하여|했다|해서)$/, "");
      if (w.length < 2 || STOP.has(w) || /^\d+$/.test(w) || /^작업/.test(w) || /^(최근|사망|해외|국내)/.test(w)) return;
      if (!p.terms.includes(w)) p.terms.push(w);
    });
    return p;
  }

  // 사례 본문에서 자유 키워드 찾기 (공백 무시)
  const TEXT_FIELDS = ["ACCIDENT_SUMMARY", "WHAT", "HOW", "EQUIPMENT_TYPE", "WORK_ACTIVITY", "FACILITY_NAME", "MATERIAL", "IMMEDIATE_CAUSE"];
  // 자유 키워드의 동의어(현장에서 같은 뜻으로 쓰는 말)
  const TERM_SYN = { "유류": ["유류", "원유", "석유", "휘발유", "경유", "등유", "나프타", "중유", "제품유", "oil"], "기름": ["기름", "유류", "원유", "석유", "휘발유", "경유"], "가스": ["가스", "gas", "lng", "lpg", "천연가스"], "인명피해": ["인명피해", "사망", "부상", "사상"] };
  function textHit(c, w) {
    if (!c._hay) c._hay = TEXT_FIELDS.map((f) => c[f] || "").join(" ").toLowerCase().replace(/\s+/g, "");
    const key = w.replace(/\s+/g, "").toLowerCase();
    return (TERM_SYN[key] || [key]).some((x) => c._hay.includes(x));
  }

  // pool: 이미 등급·필터가 적용된 사례 배열
  function rank(p, pool) {
    const byGroup = {};
    p.tags.forEach((c) => (byGroup[tagGroup(c)] = byGroup[tagGroup(c)] || []).push(c));
    const groups = Object.keys(byGroup);
    const out = [];
    for (const c of pool) {
      if (p.grade && c.grade !== p.grade) continue;
      if (p.region && c.region !== p.region) continue;
      if (p.country && c.COUNTRY !== p.country) continue;
      if (p.fatal && !c.fatal) continue;
      if (p.yearFrom || p.yearTo) { if (!c.year) continue; if (p.yearFrom && c.year < p.yearFrom) continue; if (p.yearTo && c.year > p.yearTo) continue; }
      let gHit = 0, score = 0; const hits = [];
      for (const g of groups) { const h = byGroup[g].filter((code) => c.tagSet.has(code)); if (h.length) { gHit++; score += 5 * h.length; h.forEach((x) => hits.push(tagLabel(x))); } }
      let tHit = 0;
      for (const w of p.terms) if (textHit(c, w)) { tHit++; score += 3; hits.push(w); }
      const need = groups.length + p.terms.length;
      if (need === 0) { out.push({ c, tier: 1, score: 0, hits }); continue; }
      const got = gHit + tHit;
      if (got === 0) continue;
      if (p.strict && got < need) continue; // 엄격 일치: 모든 묶음·키워드가 맞아야 함
      const tier = got === need ? 1 : 2;
      if (c.grade === "A") score += 2; else if (c.grade === "B") score += 1; // 같은 조건이면 근거가 상세한 등급 우선
      out.push({ c, tier, score, hits });
    }
    out.sort((a, b) => a.tier - b.tier || b.score - a.score || (b.c.sortDate || "").localeCompare(a.c.sortDate || ""));
    return out;
  }

  function describe(p) {
    const a = [];
    if (p.grade) a.push("신뢰도 " + p.grade);
    if (p.region) a.push(p.region); if (p.country && p.country !== "대한민국") a.push(p.country);
    if (p.yearFrom || p.yearTo) a.push(p.yearFrom && p.yearTo ? (p.yearFrom === p.yearTo ? p.yearFrom + "년" : p.yearFrom + "~" + p.yearTo + "년") : p.yearFrom ? p.yearFrom + "년 이후" : p.yearTo + "년 이전");
    p.tags.forEach((c) => a.push(tagLabel(c))); p.terms.forEach((w) => a.push(w)); if (p.fatal) a.push("사망"); if (p.dmg) a.push("피해 " + ({ major: "대형", fatal: "사망", injury: "부상·환경", property: "설비·재산", none: "미상" })[p.dmg]);
    return a.join(" · ");
  }

  root.NL = { parse, rank, describe, tagLabel, tagGroup, textHit };
})(window);
