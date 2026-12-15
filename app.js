// =====================================================================
// 사고사례 Archive (신 DB) - 핵심: 데이터 준비 · 신뢰도(A/B/C) · 대화형 검색 · 목록 · 상세 · 라우터
// 화면별 코드는 views.js (인쇄·요약 / 위험 확인 / 현장 이력 / 대시보드 / 관리)
// =====================================================================
"use strict";
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const fmt = (n) => Number(n || 0).toLocaleString("ko-KR");
const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : 0);

// ---------------- 신뢰도 ----------------
const GRADE = {
  A: { name: "신뢰도 A", short: "정밀", desc: "사고조사보고서 등 상세조사자료 기반 · 고신뢰", doc: "상세 양식 — 6하원칙·원인분석·방호계층·대책·교훈 전체" },
  B: { name: "신뢰도 B", short: "표준", desc: "중간 수준 자료 · 핵심 경위와 원인·조치 일부", doc: "핵심 양식 — 경위·직접원인·시정조치" },
  C: { name: "신뢰도 C", short: "요약", desc: "요약형(SIF·Raw 로그 등) 자료 · 원인·대책 정보 제한적", doc: "요약 양식 — 개요·분류·출처 (원인·대책은 A/B 유사사례 참조)" }
};
const GRADES = ["A", "B", "C"];

// ---------------- 피해 규모 (자료 신뢰도 A/B/C 와 별개) ----------------
const DMG = {
  major:    { name: "대형", desc: "사망 3명 이상이거나, 사망과 함께 중대산업사고(대규모 화재·폭발·누출 등) 성격인 사고" },
  fatal:    { name: "사망", desc: "사망자가 발생한 사고(대형 제외)" },
  injury:   { name: "부상·환경", desc: "사망 없이 부상 또는 환경 피해가 발생한 사고" },
  property: { name: "설비·재산", desc: "인명 피해 없이 설비·재산 손실만 발생한 사고" },
  none:     { name: "미상·무피해", desc: "피해 정보가 없거나 무피해(아차사고성)로 기록된 사고" }
};
const DMGS = ["major", "fatal", "injury", "property", "none"];
function deathCount(txt) {
  let n = 0, m;
  const ko = /사망(?:자)?\s*(\d{1,3})\s*명|(\d{1,3})\s*명(?:이|의|을)?\s*(?:사망|숨)/g;
  while ((m = ko.exec(txt))) n = Math.max(n, +(m[1] || m[2]));
  const en = /(\d{1,3})\s*(?:people|persons|workers|employees|men|crew members?|firefighters)\s*(?:were\s*)?(?:killed|died)|killed\s*(\d{1,3})\b/gi;
  while ((m = en.exec(txt))) n = Math.max(n, +(m[1] || m[2]));
  return n;
}
function dmgOf(o) {
  const t = o.tagSet, txt = String(o.IMPACT || "") + " " + String(o.ACCIDENT_SUMMARY || "");
  if (o.fatal) return (deathCount(txt) >= 3 || t.has("CS_MAJOR_INDUSTRIAL")) ? "major" : "fatal";
  if (t.has("CS_INJURY") || t.has("CS_ENV") || /부상/.test(String(o.IMPACT || ""))) return "injury";
  if (t.has("CS_PROPERTY")) return "property";
  return "none";
}

// ---------------- 컬럼 한글명 ----------------
const FL = {
  ACCIDENT_ID: "사고ID", SOURCE_ID: "출처 내부ID", SOURCE_TYPE: "자료유형", SOURCE_URL: "출처 링크", SOURCE_DOCUMENT: "출처 문서", COUNTRY: "국가", STATE: "주·도", CITY: "도시", FACILITY_NAME: "시설명", OPERATOR: "운영사",
  ACCIDENT_DATE: "사고일", ACCIDENT_TIME: "사고시각", FACILITY_TYPE: "시설유형", ACCIDENT_CATEGORY: "사고분류", ACCIDENT_TYPE: "사고유형", MATERIAL: "취급물질", PRODUCT_TYPE: "제품유형", ACCIDENT_SUMMARY: "사고개요",
  DATA_CONFIDENCE: "자료 신뢰도", SOURCE_GROUP: "출처군", WHO: "누가(Who)", WHEN_DETAIL: "언제(When)", WHERE_DETAIL: "어디서(Where)", WHAT: "무엇을(What)", HOW: "어떻게(How)", IMPACT: "피해·영향",
  OPERATION_MODE: "운전상태", WORK_ACTIVITY: "작업내용", ACCIDENT_SEQUENCE: "사고 경과", PROCESS_AREA: "공정구역", EQUIPMENT_TYPE: "설비종류", EQUIPMENT_ID: "설비번호", EQUIPMENT_SERVICE: "설비 용도", EQUIPMENT_AGE: "설비 연수",
  MATERIAL_OF_CONSTRUCTION: "재질", DESIGN_PRESSURE: "설계압력", OPERATING_PRESSURE: "운전압력", INSPECTION_STATUS: "검사 상태", MAINTENANCE_STATUS: "정비 상태", IMMEDIATE_CAUSE: "직접원인", CONTRIBUTING_CAUSE: "기여원인",
  ROOT_CAUSE: "근본원인", CAUSE_CATEGORY: "원인분류", CAUSE_MECHANISM: "원인 메커니즘", FAILURE_MODE: "고장모드", FAILURE_MECHANISM: "고장 메커니즘", CAUSE_EVIDENCE: "원인 근거", CAUSE_CONFIDENCE: "원인 신뢰도", THREAT: "위협(Threat)",
  PREVENTIVE_BARRIER: "예방 방호계층", BARRIER_FAILURE: "방호계층 실패", CONSEQUENCE: "결과(Consequence)", MITIGATIVE_BARRIER: "완화 방호계층", ESCALATION_MECHANISM: "확대 메커니즘", BARRIER_EFFECTIVENESS: "방호계층 유효성",
  CORRECTIVE_ACTION: "시정조치", PREVENTIVE_ACTION: "예방조치", ENGINEERING_CONTROL: "공학적 대책", ADMINISTRATIVE_CONTROL: "관리적 대책", INSPECTION_IMPROVEMENT: "검사 개선", MAINTENANCE_IMPROVEMENT: "정비 개선",
  TRAINING_IMPROVEMENT: "교육 개선", REGULATION_CHANGE: "규정 변경", LESSON_LEARNED: "교훈", APPLICABILITY: "적용성", RECOMMENDED_ACTION: "권고조치"
};
// 신뢰도별 문서 양식 (상세·인쇄 공통)
const DOC_SECTIONS = {
  A: [
    ["사고 경위 (6하원칙)", ["WHO", "WHEN_DETAIL", "WHERE_DETAIL", "WHAT", "HOW", "IMPACT", "ACCIDENT_SEQUENCE", "OPERATION_MODE", "WORK_ACTIVITY", "PROCESS_AREA"]],
    ["설비·물질", ["FACILITY_NAME", "OPERATOR", "FACILITY_TYPE", "EQUIPMENT_TYPE", "EQUIPMENT_ID", "EQUIPMENT_SERVICE", "EQUIPMENT_AGE", "MATERIAL_OF_CONSTRUCTION", "DESIGN_PRESSURE", "OPERATING_PRESSURE", "INSPECTION_STATUS", "MAINTENANCE_STATUS", "MATERIAL", "PRODUCT_TYPE"]],
    ["원인 분석", ["IMMEDIATE_CAUSE", "CONTRIBUTING_CAUSE", "ROOT_CAUSE", "CAUSE_CATEGORY", "CAUSE_MECHANISM", "FAILURE_MODE", "FAILURE_MECHANISM", "CAUSE_EVIDENCE", "CAUSE_CONFIDENCE"]],
    ["방호계층 분석 (Bow-tie)", ["THREAT", "PREVENTIVE_BARRIER", "BARRIER_FAILURE", "CONSEQUENCE", "MITIGATIVE_BARRIER", "ESCALATION_MECHANISM", "BARRIER_EFFECTIVENESS"]],
    ["재발방지 대책", ["CORRECTIVE_ACTION", "PREVENTIVE_ACTION", "ENGINEERING_CONTROL", "ADMINISTRATIVE_CONTROL", "INSPECTION_IMPROVEMENT", "MAINTENANCE_IMPROVEMENT", "TRAINING_IMPROVEMENT", "REGULATION_CHANGE"]],
    ["교훈·적용", ["LESSON_LEARNED", "APPLICABILITY", "RECOMMENDED_ACTION"]]
  ],
  B: [
    ["사고 경위", ["WHAT", "HOW", "IMPACT", "WORK_ACTIVITY", "OPERATION_MODE"]],
    ["설비", ["FACILITY_TYPE", "EQUIPMENT_TYPE", "FACILITY_NAME", "MATERIAL"]],
    ["원인", ["IMMEDIATE_CAUSE", "CAUSE_CATEGORY", "BARRIER_FAILURE"]],
    ["조치", ["CORRECTIVE_ACTION", "ENGINEERING_CONTROL", "ADMINISTRATIVE_CONTROL", "INSPECTION_IMPROVEMENT", "TRAINING_IMPROVEMENT"]]
  ],
  C: [["분류", ["ACCIDENT_TYPE", "ACCIDENT_CATEGORY", "FACILITY_TYPE", "EQUIPMENT_TYPE", "WORK_ACTIVITY", "IMPACT"]]]
};

// ---------------- 국가 표시 ----------------
const COUNTRY_KO = { USA: "미국", CANADA: "캐나다", INDIA: "인도", France: "프랑스", "United Kingdom": "영국", Belgium: "벨기에", Sweden: "스웨덴", Germany: "독일", China: "중국", Cuba: "쿠바", Indonesia: "인도네시아" };
const countryName = (c) => COUNTRY_KO[c] || c || "";

// ---------------- 데이터 준비 ----------------
let OVR = { grade: {}, added: [], log: [], enrich: {} };
function loadOvr() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem("archive_ovr") || "{}"); } catch (e) { s = {}; }
  const w = window.ARCHIVE_OVERRIDES || {};
  const uniq = (arr) => { const m = new Map(); arr.forEach((x) => x && x.ACCIDENT_ID && m.set(x.ACCIDENT_ID, x)); return [...m.values()]; };
  OVR = { enrich: Object.assign({}, w.enrich || {}, s.enrich || {}), grade: Object.assign({}, w.grade || {}, s.grade || {}), added: uniq([...(w.added || []), ...(s.added || [])]), log: [...(w.log || []), ...(s.log || [])].filter((x, i, a) => a.findIndex((y) => y.t === x.t && y.id === x.id) === i) };
}
function saveOvr() { try { localStorage.setItem("archive_ovr", JSON.stringify(OVR)); return true; } catch (e) { return false; } }

function enrich(o) {
  o.id = o.ACCIDENT_ID;
  o.grade = o.DATA_CONFIDENCE || "C";
  o.region = o.COUNTRY === "대한민국" ? "국내" : "해외";
  const ym = String(o.ACCIDENT_DATE || "").match(/((?:19|20)\d\d)/);
  o.year = ym ? +ym[1] : null;
  o.sortDate = o.ACCIDENT_DATE || "";
  o.tags = (o.TAGS || "").split(";").filter(Boolean);
  o.tagSet = new Set(o.tags);
  o.fatal = o.tagSet.has("CS_FATALITY") || /사망/.test(o.IMPACT || "");
  o.dmg = dmgOf(o);
  o._hay = null;
  return o;
}
let ALL = [];
let BYID = new Map();
// ---- 영문 코드 → 한글 표시 (원문은 *_RAW 에 보관) ----
const KO_EXACT = {
  overflow: "과충전·넘침", LEAK_RELEASE: "누출·방출", corrosion: "부식", rupture: "파열", PIPELINE_RUPTURE: "배관 파열", RUPTURE: "파열",
  THIRD_PARTY_DAMAGE: "제3자 공사 손상", PROCESS_EXPLOSION: "공정 폭발", RUPTURE_FIRE: "파열 화재", PROCESS_FIRE: "공정 화재",
  PROCESS_INCIDENT: "공정 사고", PIPELINE_LEAK: "배관 누출", TRANSFER_LOADING_INCIDENT: "이송·하역 사고", PIPELINE_INCIDENT: "배관 사고",
  OVERPRESSURE: "과압", ignition: "점화", STARTUP_INCIDENT: "기동 사고", PIPE_RUPTURE: "배관 파열", RELEASE: "방출", FIRE: "화재",
  EXPLOSION: "폭발", FIRE_EXPLOSION: "화재·폭발",
  PIPELINE_SYSTEM: "송유·가스 배관계통", TERMINAL: "저유소·터미널", PUMP_COMPRESSOR_STATION: "펌프·압축기 스테이션", REFINERY: "정유시설",
  CITY_GAS_PIPELINE: "도시가스 배관", UTILITY_ELECTRICAL: "유틸리티·전기설비", CHEMICAL_PETROCHEMICAL: "화학·석유화학", OIL_STORAGE_TERMINAL: "유류 저장 터미널",
  NATURAL_GAS_PIPELINE: "천연가스 배관", OIL_GAS_PRODUCTION: "원유·가스 생산", CRUDE_OIL_PIPELINE: "원유 배관", FOOD_PROCESSING: "식품 가공",
  PULP_PAPER: "펄프·제지", FUEL_PIPELINE: "연료 배관", PROCESS_FACILITY: "공정설비", ENERGY_PROCESS_FACILITY: "에너지 공정설비",
  HAZARDOUS_LIQUID_PIPELINE: "위험액체 배관", REFINERY_STORAGE: "정유 저장시설", LIQUID_HYDROCARBON_PIPELINE: "액체탄화수소 배관",
  PETROCHEMICAL_COMPLEX: "석유화학단지", UTILITY_STEAM_SYSTEM: "유틸리티 증기계통", STEELWORKS_BLAST_FURNACE: "제철소 고로",
  CHEMICAL_REACTOR: "화학 반응기", PRODUCT_PIPELINE_TERMINAL_INTERFACE: "제품 배관·터미널 연계",
  MAINTENANCE: "정비", STARTUP: "기동", THIRD_PARTY_WORK: "제3자 공사", GSC: "일반 서비스(GSC)"
};
const KO_TOKEN = { PIPELINE: "배관", PIPE: "배관", LEAK: "누출", RELEASE: "방출", RUPTURE: "파열", FIRE: "화재", EXPLOSION: "폭발", INCIDENT: "사고", PROCESS: "공정", TANK: "탱크", STORAGE: "저장", TERMINAL: "터미널", STATION: "스테이션", SYSTEM: "계통", FACILITY: "시설", PRODUCTION: "생산", GAS: "가스", OIL: "원유", CRUDE: "원유", FUEL: "연료", CHEMICAL: "화학", ELECTRICAL: "전기", UTILITY: "유틸리티", LOADING: "하역", TRANSFER: "이송", THIRD: "제3자", PARTY: "", DAMAGE: "손상", OVERPRESSURE: "과압", MAINTENANCE: "정비", STARTUP: "기동", WORK: "작업", PUMP: "펌프", COMPRESSOR: "압축기", REFINERY: "정유", PETROCHEMICAL: "석유화학", COMPLEX: "단지", AND: "·", SAFETY: "안전", EVENT: "사건", CORROSION: "부식", FAILURE: "파손", FAILURES: "파손", OVERFILL: "과충전", WELD: "용접부", GIRTH: "원주", INTERNAL: "내부", EXTERNAL: "외부", EXCAVATION: "굴착", FATIGUE: "피로", ROOF: "지붕", BOILOVER: "보일오버", SITE: "사업장", WATER: "물", UNLOADING: "하역", POLLUTION: "오염", VAPOR: "증기", VAPOUR: "증기", IGNITION: "점화", MIC: "미생물 부식", HAZARD: "재해", NATURAL: "자연", FLOOD: "홍수", FLOODING: "침수", LANDSLIDE: "산사태", FLASH: "플래시", FLOATING: "부유식", HEATED: "가열", PRESSURE: "압력", DEGRADED: "열화", LEVEL: "레벨", ALARM: "경보", POWER: "전원", DISTRIBUTION: "배전", CONDENSATION: "응축", INDUCED: "유발", HAMMER: "수격", BRANCH: "분기", EROSION: "침식", PERFORATION: "천공", MOLTEN: "용융", MATERIAL: "물질", OPEN: "개방", MANWAY: "맨웨이", REACTOR: "반응기", DISC: "디스크", PRIOR: "사전", DEMOLITION: "철거", GROOVE: "홈", BOTTOM: "바닥", CLOUD: "구름", PINHOLE: "핀홀", AGING: "노후", DIESEL: "경유", STATIC: "정전기", DISCHARGE: "방전", ILLEGAL: "불법", WASTE: "폐기물", PROCESSING: "처리", LONGITUDINAL: "길이방향", EFFECT: "영향", OFFSHORE: "해상", DRILLING: "시추", CRACK: "균열", DELAYED: "지연", RESPONSE: "대응", FREEZE: "동결", THAW: "해동", ELECTROCHEMICAL: "전기화학", CONNECTION: "연결부", MANUFACTURING: "제조", DEFECT: "결함", STORM: "폭풍", SURGE: "서지", MULTI: "복합", MULTIPLE: "복합", MAJOR: "대형", SCC: "응력부식균열", AFTER: "이후", MECHANICAL: "기계", HAZARDOUS: "위험", WAREHOUSE: "창고", EXPLOSIONS: "폭발", HURRICANE: "허리케인", OVERTURN: "전도", WILDFIRE: "산불", OVERHEAT: "과열", RISK: "위험", OPERATIONAL: "운영", EQUIPMENT: "설비", SERVICE: "서비스", OUTAGE: "중단", BUTADIENE: "부타디엔", OVERLOAD: "과부하", WELDING: "용접", SPARK: "스파크", LIGHTNING: "낙뢰", DOMINO: "도미노", EARTH: "지반", MOVEMENT: "이동", ANCHOR: "앵커", TANKER: "탱커", MIGRATION: "이동", MARINE: "해양", VESSEL: "선박", BRIDGE: "교량", COLLISION: "충돌", SPILL: "유출", };
function koVal(v) {
  const t = String(v == null ? "" : v).trim();
  if (!t || !/^[A-Za-z_ ]+$/.test(t)) return v;          // 한글이 섞인 값은 그대로
  if (KO_EXACT[t]) return KO_EXACT[t];
  const w = t.toUpperCase().split(/[_ ]+/).filter(Boolean);
  return w.every((x) => KO_TOKEN[x] !== undefined) ? w.map((x) => KO_TOKEN[x]).filter(Boolean).join(" ") : v;
}
// 건설공사 코드 문구 "4. 마감공사 4.8 판넬 … 4.8.2 판넬 …" → "마감공사 › 판넬 … › 판넬 …"
function koWork(v) {
  const t = String(v == null ? "" : v);
  if (!/^\s*\d+\.\s/.test(t)) return v;
  return t.replace(/^\s*\d+\.\s*/, "").split(/\s+\d+(?:\.\d+)+\s+/).map((x) => x.trim()).filter(Boolean).join(" › ");
}
// ---- 자료 신뢰도·피해 규모 태그 (TR_ / DM_) ----
const META_TAGS = {
  TR_A: { g: "자료 신뢰도", l: "신뢰도 A(정밀)" }, TR_B: { g: "자료 신뢰도", l: "신뢰도 B(표준)" }, TR_C: { g: "자료 신뢰도", l: "신뢰도 C(요약)" },
  DM_MAJOR: { g: "피해 규모", l: "피해 대형" }, DM_FATAL: { g: "피해 규모", l: "피해 사망" }, DM_INJURY: { g: "피해 규모", l: "피해 부상·환경" },
  DM_PROPERTY: { g: "피해 규모", l: "피해 설비·재산" }, DM_NONE: { g: "피해 규모", l: "피해 미상·무피해" }
};
function applyMeta(c) {
  Object.keys(META_TAGS).forEach((k) => { if (typeof TAG_DICT !== "undefined" && !TAG_DICT[k]) TAG_DICT[k] = META_TAGS[k]; });
  const base = c.tags.filter((t) => !/^(TR|DM)_/.test(t));
  c.dmg = dmgOf(Object.assign({}, c, { tagSet: new Set(base) }));
  c.tags = base.concat(["TR_" + c.grade, "DM_" + c.dmg.toUpperCase()]);
  c.tagSet = new Set(c.tags);
}
function buildAll() {
  loadOvr();
  ALL = DB_ROWS.map((r) => { const o = {}; DB_COLUMNS.forEach((c, i) => (o[c] = r[i])); return enrich(o); });
  OVR.added.forEach((a) => ALL.push(enrich(Object.assign({}, a))));
  ALL.forEach((c) => {
    const g = OVR.grade[c.id]; if (g && g.grade) c.grade = g.grade;
    const en = OVR.enrich[c.id]; if (en) { Object.assign(c, en); if (en.TAGS != null) { c.tags = String(en.TAGS).split(";").filter(Boolean); c.tagSet = new Set(c.tags); } }
    ["ACCIDENT_TYPE", "FACILITY_TYPE", "ACCIDENT_CATEGORY", "OPERATION_MODE"].forEach((k) => { if (c[k]) { c[k + "_RAW"] = c[k]; c[k] = koVal(c[k]); } });
    if (c.WORK_ACTIVITY) { c.WORK_ACTIVITY_RAW = c.WORK_ACTIVITY; c.WORK_ACTIVITY = koWork(c.WORK_ACTIVITY); }
    applyMeta(c);
  });
  BYID = new Map(ALL.map((c) => [c.id, c]));
}
const gradeCounts = (arr) => { const o = { A: 0, B: 0, C: 0 }; arr.forEach((c) => (o[c.grade] = (o[c.grade] || 0) + 1)); return o; };
const tagLabel = (code) => (TAG_DICT[code] ? TAG_DICT[code].l : code);
const dmgBadge = (c) => `<span class="dm dm-${c.dmg}" title="피해 규모: ${esc(DMG[c.dmg].name)} — ${esc(DMG[c.dmg].desc)}">${esc(DMG[c.dmg].name)}</span>`;
const gradeBadge = (g) => `<span class="gr gr-${g}" title="자료 신뢰도 ${g} (${esc(GRADE[g].short)}) — ${esc(GRADE[g].desc)} · 사고 피해 크기와는 무관합니다">신뢰 ${g}</span>`;
function tagChips(c, groups, limit) {
  return c.tags.filter((t) => !groups || groups.includes((TAG_DICT[t] || {}).g)).slice(0, limit || 12).map((t) => `<button type="button" class="tg tg-${t.split("_")[0]}" data-tag="${t}">${esc(tagLabel(t))}</button>`).join("");
}
function tagCounts(arr, prefix) {
  const m = {};
  arr.forEach((c) => c.tags.forEach((t) => { if (t.startsWith(prefix + "_")) m[t] = (m[t] || 0) + 1; }));
  return Object.entries(m).sort((a, b) => b[1] - a[1]);
}
function csvDownload(name, rows) {
  const body = rows.map((r) => r.map((v) => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"').join(",")).join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["﻿" + body], { type: "text/csv;charset=utf-8" }));
  a.download = name; document.body.appendChild(a); a.click(); a.remove();
}

// =====================================================================
// 조건(COND) — 대화·칩·직접선택이 모두 이 한 곳을 바꾼다
// =====================================================================
const blankCond = () => ({ grade: "", dmg: "", region: "", country: "", yearFrom: null, yearTo: null, fatal: false, tags: [], terms: [], exTags: [], exTerms: [] });
let COND = blankCond();
let HISTORY = [];
const LIST = { strict: true, prevN: null, prevParts: [], page: 1, sort: "rel", selected: new Set(), results: [], baseCounts: { A: 0, B: 0, C: 0 }, dmgCounts: {} };

function pushHistory() { /* 구버전 호환용(미사용): 단계 기록은 commitState()가 담당 */ }
// 한 단계가 끝날 때마다 "조건 + 대화 길이 + 추천버튼 + 정렬"을 통째로 저장 → 되돌리기는 대화까지 함께 돌아간다
const STATES = [];
function commitState() {
  STATES.push({ cond: JSON.stringify(COND), logLen: CHAT.log.length, sugg: CHAT.sugg.slice(), sort: LIST.sort });
  if (STATES.length > 50) STATES.shift();
  updateUndoBtn();
}
function updateUndoBtn() { const b = $("btn-undo"); if (b) b.disabled = STATES.length <= 1; }
function syncControls() {
  const set = (id, v) => { const e = $(id); if (e) e.value = v == null ? "" : v; };
  set("f-region", COND.region); set("f-country", COND.country); set("f-yf", COND.yearFrom); set("f-yt", COND.yearTo); set("sort-sel", LIST.sort);
}
function undoStep() {
  if (STATES.length <= 1) { CHAT.log.push({ who: "bot", html: "되돌릴 이전 단계가 없습니다." }); return renderChat(); }
  STATES.pop();
  const s = STATES[STATES.length - 1];
  COND = JSON.parse(s.cond); LIST.sort = s.sort;
  CHAT.log.length = Math.min(s.logLen, CHAT.log.length); CHAT.sugg = s.sugg.slice();
  computeResults(); syncControls(); renderConds(); renderList(); renderChat();
  CHAT.log.push({ who: "bot", html: `↩ 이전 단계로 돌아왔습니다. (현재 <b>${fmt(LIST.results.length)}건</b>)` }); renderChat();
  updateUndoBtn();
}
// ---- 실행 여부 확인창 (브라우저 alert 대신 화면 안 대화상자: 파일 실행/자동화 환경에서도 안정적) ----
function confirmDialog(title, body, okLabel) {
  return new Promise((resolve) => {
    const old = document.getElementById("cfm-overlay"); if (old) old.remove();
    const ov = document.createElement("div"); ov.id = "cfm-overlay"; ov.className = "cfm-overlay"; ov.setAttribute("role", "alertdialog"); ov.setAttribute("aria-modal", "true");
    ov.innerHTML = `<div class="cfm-box"><div class="cfm-title">${esc(title)}</div><div class="cfm-body">${body}</div><div class="cfm-btns"><button type="button" class="btn" id="cfm-no">취소</button><button type="button" class="btn btn-danger" id="cfm-ok">${esc(okLabel || "확인")}</button></div></div>`;
    document.body.appendChild(ov);
    const done = (v) => { document.removeEventListener("keydown", onKey, true); ov.remove(); resolve(v); };
    const onKey = (e) => { if (e.key === "Escape") { e.preventDefault(); done(false); } };
    document.addEventListener("keydown", onKey, true);
    ov.querySelector("#cfm-no").addEventListener("click", () => done(false));
    ov.querySelector("#cfm-ok").addEventListener("click", () => done(true));
    ov.addEventListener("click", (e) => { if (e.target === ov) done(false); });
    ov.querySelector("#cfm-no").focus();
  });
}
// 완전 초기화: 조건·대화·되돌리기 기록·선택·정렬·직접선택 입력을 모두 처음 상태로
function hardReset() {
  COND = blankCond(); HISTORY.length = 0; STATES.length = 0; LIST.prevN = null; LIST.prevParts = [];
  CHAT.log = []; CHAT.sugg = [];
  LIST.selected.clear(); LIST.sort = "rel"; LIST.page = 1;
  const inp = $("chat-input"); if (inp) inp.value = "";
  syncControls();
  computeResults(); renderConds(); renderList();
  greet();
  const top = $("chat-log"); if (top) top.scrollTop = 0; window.scrollTo(0, 0);
}
async function resetWithConfirm() {
  const nCond = condEmpty(COND) ? "" : `현재 검색 조건과 `;
  const ok = await confirmDialog("대화를 초기화할까요?", `${nCond}지금까지의 <b>대화 내용 전체</b>, 선택한 사례, 되돌리기 기록이 모두 삭제되고 처음 상태로 돌아갑니다.<br><span class="hint-text">초기화 후에는 이전 작업으로 되돌릴 수 없습니다.</span>`, "초기화 실행");
  if (ok) hardReset();
  else { CHAT.log.push({ who: "bot", html: "초기화를 취소했습니다. 이어서 진행하세요." }); renderChat(); }
}
function condEmpty(c) { return !(c.grade || c.dmg || c.region || c.country || c.yearFrom || c.yearTo || c.fatal || c.tags.length || c.terms.length || c.exTags.length || c.exTerms.length); }

function computeResults() {
  const noGrade = Object.assign({}, COND, { grade: "" });
  noGrade.strict = LIST.strict;
  let r = NL.rank(noGrade, ALL);
  if (COND.exTags.length) r = r.filter((x) => !COND.exTags.some((t) => x.c.tagSet.has(t)));
  if (COND.exTerms.length) r = r.filter((x) => !COND.exTerms.some((w) => NL.textHit(x.c, w)));
  // 신뢰도 탭 건수는 '피해 규모 조건'을, 피해 규모 탭 건수는 '신뢰도 조건'을 반영해 센다
  LIST.baseCounts = gradeCounts(r.filter((x) => !COND.dmg || x.c.dmg === COND.dmg).map((x) => x.c));
  const dc = {}; DMGS.forEach((k) => (dc[k] = 0));
  r.forEach((x) => { if (!COND.grade || x.c.grade === COND.grade) dc[x.c.dmg] = (dc[x.c.dmg] || 0) + 1; });
  LIST.dmgCounts = dc;
  if (COND.grade) r = r.filter((x) => x.c.grade === COND.grade);
  if (COND.dmg) r = r.filter((x) => x.c.dmg === COND.dmg);
  const so = LIST.sort;
  if (so === "new") r = r.slice().sort((a, b) => (b.c.sortDate || "").localeCompare(a.c.sortDate || ""));
  else if (so === "grade") r = r.slice().sort((a, b) => a.c.grade.localeCompare(b.c.grade) || a.tier - b.tier || b.score - a.score);
  else if (so === "dmg") r = r.slice().sort((a, b) => DMGS.indexOf(a.c.dmg) - DMGS.indexOf(b.c.dmg) || a.tier - b.tier || b.score - a.score);
  LIST.results = r;
  LIST.page = 1;
}

// =====================================================================
// 대화형 검색
// =====================================================================
const CHAT = { log: [], sugg: [] };
function botSay(html, sugg) { CHAT.log.push({ who: "bot", html }); CHAT.sugg = sugg || []; renderChat(); }
function meSay(text) { CHAT.log.push({ who: "me", html: esc(text) }); }

function mergeParsed(p) {
  const c = COND;
  if (p.grade) c.grade = p.grade;
  if (p.region) c.region = p.region;
  if (p.country) c.country = p.country;
  if (p.yearFrom || p.yearTo) { c.yearFrom = p.yearFrom; c.yearTo = p.yearTo; }
  if (p.fatal) c.fatal = true;
  if (p.dmg) c.dmg = p.dmg;
  p.tags.forEach((t) => { if (!c.tags.includes(t)) c.tags.push(t); c.exTags = c.exTags.filter((x) => x !== t); });
  p.terms.forEach((w) => { if (!c.terms.includes(w)) c.terms.push(w); });
}

function handleText(text) {
  text = String(text || "").trim();
  if (!text) return;
  if (/^(초기화|대화 ?초기화|처음부터|처음으로|새로 ?검색|다시 ?시작)/.test(text)) return resetWithConfirm();
  if (/^(되돌|이전|취소|방금 .*취소|뒤로)/.test(text)) return undoStep();
  meSay(text);
  if (/(확정|결과 ?보|이대로|이걸로|완료)/.test(text) && !/찾|검색/.test(text)) return finalize();
  pushHistory();
  // "~ 빼고/제외/말고": 앞말은 제외 조건으로
  const ex = text.match(/(\S+?)\s*(?:은|는|을|를)?\s*(?:빼고|제외하고|제외|말고|없이)/);
  let rest = text, exRegion = "";
  if (ex) {
    const pe = NL.parse(ex[1]);
    pe.tags.forEach((t) => { if (!COND.exTags.includes(t)) COND.exTags.push(t); COND.tags = COND.tags.filter((x) => x !== t); });
    pe.terms.forEach((w) => { if (!COND.exTerms.includes(w)) COND.exTerms.push(w); COND.terms = COND.terms.filter((x) => x !== w); });
    exRegion = pe.region === "해외" || (pe.country && pe.country !== "대한민국") ? "해외" : (pe.region === "국내" || pe.country === "대한민국" ? "국내" : "");
    if (pe.country && COND.country === pe.country) COND.country = "";
    rest = text.replace(ex[0], " ");
  }
  const p = NL.parse(rest);
  // '해외 말고' 처럼 한쪽을 빼라고만 하면 반대쪽 지역으로 교체, 새 지역을 함께 말하면 그 지역으로 교체
  if (exRegion && !p.region && !p.country) p.region = exRegion === "해외" ? "국내" : "해외";
  if (p.region && COND.region && p.region !== COND.region && !p.country) COND.country = "";
  mergeParsed(p);
  const nothing = !p.tags.length && !p.terms.length && !p.grade && !p.region && !p.country && !p.yearFrom && !p.yearTo && !p.fatal && !ex;
  if (nothing) { HISTORY.pop(); return botSay("말씀하신 내용에서 검색 조건을 찾지 못했습니다. 설비·작업·사고유형(예: <b>탱크 정비 중 화재</b>)이나 지역·연도(<b>해외 2018년 이후</b>)를 넣어 말씀해 주세요."); }
  afterChange();
}

function afterChange(prefix) {
  const prevN = LIST.prevN, prevParts = LIST.prevParts;
  computeResults();
  renderConds(); renderList();
  const n = LIST.results.length, bc = LIST.baseCounts;
  const cs = describeCond();
  let msg = (prefix ? prefix + "<br>" : "") + (cs ? `현재 조건: <b>${esc(cs)}</b><br>` : "");
  msg += `<b>${fmt(n)}건</b>을 찾았습니다 — ${GRADES.map((g) => `${gradeBadge(g)} ${fmt(bc[g])}`).join(" ")}`;
  const parts = cs ? cs.split(" · ") : [];
  const added = parts.filter((x) => !prevParts.includes(x)), dropped = prevParts.filter((x) => !parts.includes(x));
  if (prevN != null && (added.length || dropped.length || prevN !== n)) {
    const d = n - prevN;
    msg += `<br><span class="delta">${added.length ? "추가 조건: <b>" + esc(added.join(" · ")) + "</b> · " : ""}${dropped.length ? "해제: " + esc(dropped.join(" · ")) + " · " : ""}직전 ${fmt(prevN)}건 → ${fmt(n)}건 (${d === 0 ? "변동 없음" : (d < 0 ? "▼ " + fmt(-d) : "▲ " + fmt(d)) + "건"})</span>`;
  }
  LIST.prevN = n; LIST.prevParts = parts;
  let sugg = [];
  if (n === 0) {
    msg += `<br>일치하는 사례가 없습니다. 조건을 하나 풀어 볼까요?`;
    sugg = relaxChips();
    if (LIST.strict) sugg.unshift({ label: "일부 조건만 맞는 사례도 보기", kind: "relax", run: () => { LIST.strict = false; const sw = $("strict-sw"); if (sw) sw.checked = false; afterChange("일부 조건만 맞는 사례도 하위 순위에 포함합니다."); } });
  } else if (condEmpty(COND)) {
    msg = (prefix ? prefix + "<br>" : "") + `전체 ${fmt(n)}건입니다. 무엇이 궁금하신가요? 예) “탱크 내부 용접 중 질식 사고”`;
  } else if (n > 40) {
    msg += `<br>범위가 넓습니다. 아래에서 더 좁혀 볼까요?`;
    sugg = suggestChips();
  } else {
    msg += `<br>확인하기 적당한 건수입니다. <b>결과 보기</b>를 누르거나 더 좁혀 주세요.`;
    sugg = suggestChips().slice(0, 4);
  }
  if (n > 0) sugg.push({ label: "✔ 이 조건으로 결과 보기", kind: "final", run: finalize });
  botSay(msg, sugg);
  commitState();
}

function describeCond() {
  const c = COND, a = [];
  if (c.grade) a.push("신뢰도 " + c.grade); if (c.region) a.push(c.region); if (c.country && c.country !== "대한민국") a.push(countryName(c.country));
  if (c.yearFrom || c.yearTo) a.push(c.yearFrom && c.yearTo ? (c.yearFrom === c.yearTo ? c.yearFrom + "년" : c.yearFrom + "~" + c.yearTo + "년") : c.yearFrom ? c.yearFrom + "년 이후" : c.yearTo + "년 이전");
  c.tags.forEach((t) => a.push(tagLabel(t))); c.terms.forEach((w) => a.push(w)); if (c.fatal) a.push("사망");
  if (c.dmg) a.push("피해 " + DMG[c.dmg].name); c.exTags.forEach((t) => a.push("제외:" + tagLabel(t))); c.exTerms.forEach((w) => a.push("제외:" + w));
  return a.join(" · ");
}

// 다음에 물어볼 만한 조건: 아직 정하지 않은 분류 중, 결과가 가장 고르게 갈리는 2개 묶음
function suggestChips() {
  const res = LIST.results.map((x) => x.c);
  const groups = [];
  const has = (p) => COND.tags.some((t) => t.startsWith(p + "_"));
  const cand = [["AT", "어떤 사고유형이 궁금하신가요?"], ["EQ", "어떤 설비와 관련이 있나요?"], ["WK", "어떤 작업 중 사고인가요?"], ["PTW", "어떤 허가 작업인가요?"], ["HZ", "어떤 위험요인인가요?"]];
  cand.forEach(([p, q]) => {
    if (has(p)) return;
    const tc = tagCounts(res, p).slice(0, 5);
    if (tc.length < 2) return;
    const tot = tc.reduce((s, x) => s + x[1], 0);
    const ent = -tc.reduce((s, [, n]) => s + (n / tot) * Math.log(n / tot), 0);
    groups.push({ ent, q, items: tc.map(([code, n]) => ({ label: `${tagLabel(code)} ${fmt(n)}`, kind: "tag", run: () => addTag(code) })) });
  });
  if (!COND.region) { const d = res.filter((c) => c.region === "국내").length, o = res.length - d; if (d && o) groups.push({ ent: 0.65, q: "국내/해외 중 어디를 볼까요?", items: [{ label: `국내 ${fmt(d)}`, kind: "geo", run: () => setCond({ region: "국내" }) }, { label: `해외 ${fmt(o)}`, kind: "geo", run: () => setCond({ region: "해외" }) }] }); }
  if (!COND.grade) { const bc = LIST.baseCounts; const items = GRADES.filter((g) => bc[g]).map((g) => ({ label: `신뢰도 ${g}(${GRADE[g].short}) ${fmt(bc[g])}`, kind: "grade", run: () => setCond({ grade: g }) })); if (items.length > 1) groups.push({ ent: 0.6, q: "자료 신뢰도은요? (A=상세조사 · 원인·대책 풍부)", items }); }
  if (!COND.dmg) { const dc = LIST.dmgCounts || {}; const items = DMGS.filter((k) => dc[k]).map((k) => ({ label: `피해 ${DMG[k].name} ${fmt(dc[k])}`, kind: "dmg", run: () => setCond({ dmg: k }) })); if (items.length > 1) groups.push({ ent: 0.55, q: "피해 규모는요? (사고가 얼마나 컸는지)", items }); }
  if (!COND.yearFrom && !COND.yearTo) { const y0 = new Date().getFullYear(); const n5 = res.filter((c) => c.year && c.year >= y0 - 5).length; if (n5 && n5 < res.length) groups.push({ ent: 0.5, q: "기간은요?", items: [{ label: `최근 5년 ${fmt(n5)}`, kind: "year", run: () => setCond({ yearFrom: y0 - 5, yearTo: y0 }) }] }); }
  groups.sort((a, b) => b.ent - a.ent);
  const top = groups.slice(0, 2);
  const out = [];
  top.forEach((g) => { out.push({ label: g.q, kind: "q" }); out.push(...g.items); });
  return out;
}
function relaxChips() {
  const c = COND, out = [];
  if (c.yearFrom || c.yearTo) out.push({ label: "연도 조건 빼기", kind: "relax", run: () => setCond({ yearFrom: null, yearTo: null }) });
  if (c.fatal) out.push({ label: "사망 조건 빼기", kind: "relax", run: () => setCond({ fatal: false }) });
  if (c.region || c.country) out.push({ label: "지역 조건 빼기", kind: "relax", run: () => setCond({ region: "", country: "" }) });
  if (c.grade) out.push({ label: "신뢰도 조건 빼기", kind: "relax", run: () => setCond({ grade: "" }) });
  c.terms.forEach((w) => out.push({ label: `‘${w}’ 빼기`, kind: "relax", run: () => { pushHistory(); COND.terms = COND.terms.filter((x) => x !== w); afterChange(); } }));
  c.tags.forEach((t) => out.push({ label: `${tagLabel(t)} 빼기`, kind: "relax", run: () => { pushHistory(); COND.tags = COND.tags.filter((x) => x !== t); afterChange(); } }));
  return out.slice(0, 6);
}
function setCond(patch) { pushHistory(); Object.assign(COND, patch); afterChange(); }
function addTag(code) { pushHistory(); if (!COND.tags.includes(code)) COND.tags.push(code); COND.exTags = COND.exTags.filter((x) => x !== code); afterChange(); }

function finalize() {
  CHAT.log.push({ who: "bot", html: `확정했습니다. <b>${fmt(LIST.results.length)}건</b>을 아래 목록에 정리했습니다. 선택해서 인쇄·요약하거나, 계속 말씀해 주시면 더 좁힐 수 있습니다.` });
  CHAT.sugg = [];
  renderChat(); commitState();
  const el = $("ar-results"); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderChat() {
  const log = $("chat-log"); if (!log) return;
  log.innerHTML = CHAT.log.map((m) => `<div class="msg msg-${m.who}"><div class="bubble">${m.html}</div></div>`).join("");
  const sg = $("chat-sugg");
  sg.innerHTML = CHAT.sugg.map((s, i) => s.kind === "q" ? `<div class="sugg-q">${esc(s.label)}</div>` : `<button type="button" class="sugg sugg-${s.kind}" data-i="${i}">${esc(s.label)}</button>`).join("");
  sg.querySelectorAll(".sugg").forEach((b) => b.addEventListener("click", () => { const s = CHAT.sugg[+b.dataset.i]; if (!s) return; CHAT.log.push({ who: "me", html: esc(String(s.label).replace(/\s+\d+$/, "")) }); s.run(); }));
  log.scrollTop = log.scrollHeight;
}

// ---------------- 조건 칩(편집 가능) ----------------
function renderConds() {
  const el = $("ar-conds"); if (!el) return;
  const items = [];
  const c = COND;
  if (c.region) items.push(["region", c.region, ""]);
  if (c.country) items.push(["country", countryName(c.country), ""]);
  if (c.yearFrom || c.yearTo) items.push(["year", c.yearFrom && c.yearTo ? (c.yearFrom === c.yearTo ? c.yearFrom + "년" : c.yearFrom + "~" + c.yearTo + "년") : c.yearFrom ? c.yearFrom + "년 이후" : c.yearTo + "년 이전", ""]);
  if (c.fatal) items.push(["fatal", "사망 사고", ""]);
  if (c.dmg) items.push(["dmg", "피해 규모: " + DMG[c.dmg].name, ""]);
  c.tags.forEach((t) => items.push(["tag:" + t, tagLabel(t), (TAG_DICT[t] || {}).g]));
  c.terms.forEach((w) => items.push(["term:" + w, "“" + w + "”", "키워드"]));
  c.exTags.forEach((t) => items.push(["extag:" + t, "제외 " + tagLabel(t), ""]));
  c.exTerms.forEach((w) => items.push(["exterm:" + w, "제외 “" + w + "”", ""]));
  el.innerHTML = items.length ? items.map(([k, l, g]) => `<span class="cchip">${g ? `<i>${esc(g)}</i>` : ""}${esc(l)}<button type="button" data-k="${esc(k)}" aria-label="${esc(l)} 조건 제거">×</button></span>`).join("") + `<button type="button" class="btn btn-text" id="ar-clear">모두 지우기</button>` : `<span class="hint-text">적용된 조건이 없습니다 (전체 사례)</span>`;
  el.querySelectorAll("button[data-k]").forEach((b) => b.addEventListener("click", () => {
    pushHistory(); const k = b.dataset.k;
    if (k === "region") COND.region = ""; else if (k === "country") COND.country = ""; else if (k === "year") COND.yearFrom = COND.yearTo = null; else if (k === "fatal") COND.fatal = false; else if (k === "dmg") COND.dmg = "";
    else if (k.startsWith("tag:")) COND.tags = COND.tags.filter((x) => x !== k.slice(4)); else if (k.startsWith("term:")) COND.terms = COND.terms.filter((x) => x !== k.slice(5));
    else if (k.startsWith("extag:")) COND.exTags = COND.exTags.filter((x) => x !== k.slice(6)); else if (k.startsWith("exterm:")) COND.exTerms = COND.exTerms.filter((x) => x !== k.slice(7));
    CHAT.log.push({ who: "me", html: "조건 제거: " + esc(b.parentElement.textContent.replace("×", "").trim()) }); afterChange();
  }));
  const clr = $("ar-clear"); if (clr) clr.addEventListener("click", () => { pushHistory(); COND = blankCond(); afterChange("조건을 모두 지웠습니다."); });
}

// =====================================================================
// 목록
// =====================================================================
function renderGradeTabs() {
  const bc = LIST.baseCounts, tot = bc.A + bc.B + bc.C;
  $("grade-tabs").innerHTML = `<button type="button" class="gtab ${!COND.grade ? "on" : ""}" data-g=""><b>전체</b><span>${fmt(tot)}건</span></button>` +
    GRADES.map((g) => `<button type="button" class="gtab gtab-${g} ${COND.grade === g ? "on" : ""}" data-g="${g}"><b>신뢰도 ${g} <em>${GRADE[g].short}</em></b><span>${fmt(bc[g])}건</span></button>`).join("");
  $("grade-tabs").querySelectorAll(".gtab").forEach((b) => b.addEventListener("click", () => { pushHistory(); COND.grade = b.dataset.g; computeResults(); renderConds(); renderList(); commitState(); }));
  $("grade-note").innerHTML = COND.grade ? `<b>${GRADE[COND.grade].name}</b> — ${esc(GRADE[COND.grade].desc)}. 인쇄·요약: ${esc(GRADE[COND.grade].doc)}` : `<span class="hint-text">신뢰도 = 자료가 얼마나 상세한가 (A 정밀 · B 표준 · C 요약). 사고가 얼마나 컸는지와는 무관합니다.</span>`;
  // 피해 규모 탭
  const dc = LIST.dmgCounts || {}, dt = DMGS.reduce((a, k) => a + (dc[k] || 0), 0), dh = $("dmg-tabs"); if (!dh) return;
  dh.innerHTML = `<button type="button" class="gtab dtab ${!COND.dmg ? "on" : ""}" data-d=""><b>전체</b><span>${fmt(dt)}건</span></button>` +
    DMGS.map((k) => `<button type="button" class="gtab dtab dtab-${k} ${COND.dmg === k ? "on" : ""}" data-d="${k}" title="${esc(DMG[k].desc)}"><b>${DMG[k].name}</b><span>${fmt(dc[k] || 0)}건</span></button>`).join("");
  dh.querySelectorAll(".dtab").forEach((b) => b.addEventListener("click", () => { pushHistory(); COND.dmg = b.dataset.d; computeResults(); renderConds(); renderList(); commitState(); }));
  const dn = $("dmg-note"); if (dn) dn.innerHTML = COND.dmg ? `<b>피해 규모 ${DMG[COND.dmg].name}</b> — ${esc(DMG[COND.dmg].desc)}` : `<span class="hint-text">피해 규모 = 사고가 얼마나 컸는가 (대형 · 사망 · 부상·환경 · 설비·재산). 자료 신뢰도와는 별개입니다.</span>`;
}

function renderList() {
  renderGradeTabs();
  const R = LIST.results, per = 20, pages = Math.max(1, Math.ceil(R.length / per));
  LIST.page = Math.min(LIST.page, pages);
  const slice = R.slice((LIST.page - 1) * per, LIST.page * per);
  try { window.renderResultDash && window.renderResultDash(R); } catch (e) { console.warn("통계 그래프", e); }
  $("ar-count").innerHTML = `검색결과 <b>${fmt(R.length)}</b>건 · 선택 <b id="sel-n">${LIST.selected.size}</b>건`;
  $("ar-list").innerHTML = slice.length ? slice.map(({ c, tier, hits }) => `
    <article class="case gcase-${c.grade}" data-id="${esc(c.id)}">
      <label class="case-check"><input type="checkbox" class="row-check" data-id="${esc(c.id)}" ${LIST.selected.has(c.id) ? "checked" : ""} aria-label="선택"></label>
      <div class="case-body">
        <div class="case-head">${gradeBadge(c.grade)}${dmgBadge(c)}<span class="case-id">${esc(c.id)}</span><span class="case-meta">${esc(countryName(c.COUNTRY))}${c.ACCIDENT_DATE ? " · " + esc(c.ACCIDENT_DATE) : ""}${c.ACCIDENT_TYPE ? " · " + esc(c.ACCIDENT_TYPE) : ""}</span>
          ${(COND.tags.length || COND.terms.length) ? `<span class="tier tier-${tier}">${tier === 1 ? "조건 모두 일치" : "일부 일치"}</span>` : ""}${c.fatal ? `<span class="fatal">사망</span>` : ""}</div>
        <div class="case-sum">${esc(c.ACCIDENT_SUMMARY || "")}</div>
        <div class="case-tags">${tagChips(c, ["설비", "작업유형", "사고유형", "허가유형"], 6)}</div>
      </div>
    </article>`).join("") : `<div class="empty">조건에 맞는 사례가 없습니다. 위 대화창에서 조건을 바꿔 말씀해 주세요.</div>`;
  $("ar-list").querySelectorAll(".case").forEach((el) => el.addEventListener("click", (e) => { if (e.target.closest(".case-check") || e.target.closest(".tg")) return; location.hash = "#/case/" + encodeURIComponent(el.dataset.id); }));
  $("ar-list").querySelectorAll(".tg").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); addTag(b.dataset.tag); CHAT.log.push({ who: "me", html: "태그 추가: " + esc(tagLabel(b.dataset.tag)) }); }));
  $("ar-list").querySelectorAll(".row-check").forEach((cb) => cb.addEventListener("change", () => { cb.checked ? LIST.selected.add(cb.dataset.id) : LIST.selected.delete(cb.dataset.id); $("sel-n").textContent = LIST.selected.size; updateActions(); }));
  // 페이지
  const pg = $("ar-pages"); let h = "";
  if (pages > 1) { const a = Math.max(1, LIST.page - 3), b = Math.min(pages, LIST.page + 3); h += `<button class="btn" data-p="${LIST.page - 1}" ${LIST.page === 1 ? "disabled" : ""}>이전</button>`; for (let i = a; i <= b; i++) h += `<button class="btn ${i === LIST.page ? "btn-primary" : ""}" data-p="${i}">${i}</button>`; h += `<button class="btn" data-p="${LIST.page + 1}" ${LIST.page === pages ? "disabled" : ""}>다음</button>`; }
  pg.innerHTML = h; pg.querySelectorAll("button[data-p]").forEach((b) => b.addEventListener("click", () => { LIST.page = +b.dataset.p; renderList(); $("ar-results").scrollIntoView(); }));
  updateActions();
}
function updateActions() {
  const n = LIST.selected.size;
  ["act-print", "act-brief", "act-csv"].forEach((id) => { const b = $(id); if (b) b.disabled = n === 0; });
  const r = $("act-report"); if (r) r.disabled = LIST.results.length === 0;
}

function greet() {
  botSay(`안녕하세요. 찾으시는 사고를 <b>문장으로</b> 말씀해 주세요. 제가 조건으로 풀어서 건수를 알려드리고, 더 좁힐 질문을 드리겠습니다.<br><span class="hint-text">예) 탱크 내부 용접 중 질식한 해외 사망사고 · 국내 펌프 정비 중 끼임 · 신뢰도 A 배관 누출</span>`, []);
  commitState();
}

function initSearchView() {
  const sw = $("strict-sw"); if (sw) sw.addEventListener("change", () => { LIST.strict = sw.checked; afterChange(sw.checked ? "모든 조건이 일치하는 사례만 보여 드립니다." : "일부 조건만 맞는 사례도 하위 순위에 포함합니다."); });
  $("chat-form").addEventListener("submit", (e) => { e.preventDefault(); const v = $("chat-input").value; $("chat-input").value = ""; handleText(v); });
  document.querySelectorAll(".ex").forEach((b) => b.addEventListener("click", () => handleText(b.textContent)));
  $("btn-undo").addEventListener("click", undoStep);
  $("btn-reset").addEventListener("click", resetWithConfirm);
  $("sort-sel").addEventListener("change", (e) => { LIST.sort = e.target.value; computeResults(); renderList(); });
  $("sel-page").addEventListener("click", () => { LIST.results.slice((LIST.page - 1) * 20, LIST.page * 20).forEach((x) => LIST.selected.add(x.c.id)); renderList(); });
  $("sel-all").addEventListener("click", () => { LIST.results.forEach((x) => LIST.selected.add(x.c.id)); renderList(); });
  $("sel-none").addEventListener("click", () => { LIST.selected.clear(); renderList(); });
  $("act-print").addEventListener("click", () => openPrint("detail"));
  $("act-brief").addEventListener("click", () => openPrint("brief"));
  $("act-report").addEventListener("click", () => openPrint("report"));
  $("act-csv").addEventListener("click", () => { const ids = [...LIST.selected]; csvDownload("사고사례_선택.csv", [["자료신뢰도", "피해규모", "사고ID", "국가", "사고일", "사고유형", "사고개요", "직접원인", "시정조치", "출처문서", "분류태그"]].concat(ids.map((id) => { const c = BYID.get(id); return [c.grade, DMG[c.dmg].name, c.id, countryName(c.COUNTRY), c.ACCIDENT_DATE, c.ACCIDENT_TYPE, c.ACCIDENT_SUMMARY, c.IMMEDIATE_CAUSE, c.CORRECTIVE_ACTION, c.SOURCE_DOCUMENT, c.tags.map(tagLabel).join("; ")]; }))); });
  // 직접 선택(보조)
  const cs = [...new Set(ALL.map((c) => c.COUNTRY).filter(Boolean))].sort();
  $("f-country").innerHTML = `<option value="">전체</option>` + cs.map((c) => `<option value="${esc(c)}">${esc(countryName(c))}</option>`).join("");
  ["f-region", "f-country", "f-yf", "f-yt"].forEach((id) => $(id).addEventListener("change", () => {
    pushHistory(); COND.region = $("f-region").value; COND.country = $("f-country").value; COND.yearFrom = +$("f-yf").value || null; COND.yearTo = +$("f-yt").value || null;
    CHAT.log.push({ who: "me", html: "직접 조건을 바꿨습니다." }); afterChange();
  }));
  const facet = $("facet-tags"); let fh = "";
  [["EQ", "설비"], ["AT", "사고유형"], ["WK", "작업유형"], ["PTW", "허가유형"], ["HZ", "위험요인"]].forEach(([p, nm]) => {
    const tc = tagCounts(ALL, p).filter((x) => x[1] >= 1);
    fh += `<div class="facet-row"><b>${nm}</b>${tc.map(([code, n]) => `<button type="button" class="tg tg-${p}" data-tag="${code}">${esc(tagLabel(code))} <small>${fmt(n)}</small></button>`).join("")}</div>`;
  });
  facet.innerHTML = fh; facet.querySelectorAll(".tg").forEach((b) => b.addEventListener("click", () => { addTag(b.dataset.tag); CHAT.log.push({ who: "me", html: "직접 선택: " + esc(tagLabel(b.dataset.tag)) }); }));
  greet();
  computeResults(); renderConds(); renderList();
}

// 어디서든 조건을 넣고 검색 화면으로 이동 (대시보드·위험확인 등에서 사용)
function goSearch(patch, say) {
  pushHistory(); COND = Object.assign(blankCond(), patch);
  if (patch.tags) COND.tags = patch.tags.slice();
  location.hash = "#/";
  setTimeout(() => { CHAT.log.push({ who: "me", html: esc(say || "조건을 넘겨 검색합니다.") }); afterChange(); }, 30);
}

// =====================================================================
// 상세 (신뢰도별 양식)
// =====================================================================
function fieldRows(c, keys) {
  return keys.filter((k) => c[k]).map((k) => `<div class="fr"><div class="fk">${esc(FL[k] || k)}</div><div class="fv">${esc(c[k]).replace(/\n/g, "<br>")}</div></div>`).join("");
}
function similarAB(c, limit) {
  const eq = c.tags.filter((t) => t.startsWith("EQ_")), at = c.tags.filter((t) => t.startsWith("AT_"));
  const sc = [];
  ALL.forEach((x) => {
    if (x.id === c.id || x.grade === "C") return;
    const e = eq.filter((t) => x.tagSet.has(t)).length, a = at.filter((t) => x.tagSet.has(t)).length;
    if (!a && !e) return;
    sc.push([a * 3 + e * 2 + (x.grade === "A" ? 2 : 0) + (x.IMMEDIATE_CAUSE ? 1 : 0), x]);
  });
  return sc.sort((a, b) => b[0] - a[0]).slice(0, limit || 5).map((x) => x[1]);
}
function renderDetail(id) {
  const c = BYID.get(id), root = $("detail-root");
  if (!c) { root.innerHTML = `<div class="empty">사례를 찾을 수 없습니다.</div>`; return; }
  const g = c.grade;
  const secs = DOC_SECTIONS[g].map(([t, keys]) => { const r = fieldRows(c, keys); return r ? `<section class="dsec"><h3>${esc(t)}</h3>${r}</section>` : ""; }).join("");
  const sim = g !== "A" ? similarAB(c, 5) : similarAB(c, 3);
  root.innerHTML = `
    <div class="detail-top gcase-${g}">
      <div class="dt-head">${gradeBadge(g)}${dmgBadge(c)}<span class="case-id">${esc(c.id)}</span><span class="case-meta">${esc(countryName(c.COUNTRY))}${c.STATE ? " · " + esc(c.STATE) : ""}${c.CITY ? " · " + esc(c.CITY) : ""}${c.ACCIDENT_DATE ? " · " + esc(c.ACCIDENT_DATE) : ""}</span>${c.fatal ? `<span class="fatal">사망</span>` : ""}</div>
      <h1 class="dt-sum">${esc(c.ACCIDENT_SUMMARY)}</h1>
      <div class="btn-row"><button class="btn" id="d-print">이 사례 인쇄(신뢰도 ${g} 양식)</button><button class="btn" id="d-brief">1페이지 요약</button></div>
    </div>
    <div class="grade-note gn-${g}"><b>${GRADE[g].name} — ${esc(GRADE[g].short)}</b> · ${esc(GRADE[g].desc)}${g === "C" ? `<br>이 사례는 요약형이라 원인·대책 항목이 거의 없습니다. 아래 “원인·대책을 확인할 수 있는 유사 A/B 사례”를 함께 참고하세요.` : ""}</div>
    <div class="detail-grid"><div>${secs || `<div class="empty">표시할 상세 항목이 없습니다.</div>`}
      <section class="dsec"><h3>출처</h3>${fieldRows(c, ["SOURCE_TYPE", "SOURCE_GROUP", "SOURCE_DOCUMENT"])}${c.SOURCE_URL ? `<div class="fr"><div class="fk">출처 링크</div><div class="fv"><a href="${esc(c.SOURCE_URL)}" target="_blank" rel="noopener">${esc(c.SOURCE_URL)}</a></div></div>` : ""}</section></div>
      <aside><section class="dsec"><h3>분류 태그</h3><div class="case-tags">${tagChips(c, null, 30) || "-"}</div><p class="hint-text">태그를 누르면 같은 분류의 사례를 검색합니다.</p></section>
      <section class="dsec"><h3>${g === "A" ? "비슷한 사례" : "원인·대책을 확인할 수 있는 유사 A/B 사례"}</h3>${sim.length ? sim.map((s) => `<a class="sim" href="#/case/${encodeURIComponent(s.id)}">${gradeBadge(s.grade)}<span>${esc((s.ACCIDENT_SUMMARY || "").slice(0, 90))}</span></a>`).join("") : `<p class="hint-text">유사 사례가 없습니다.</p>`}</section>
      <section class="dsec" id="d-field"></section></aside></div><div id="d-docmap"></div>`;
  $("d-print").addEventListener("click", () => openPrint("detail", [c.id]));
  $("d-brief").addEventListener("click", () => openPrint("brief", [c.id]));
  root.querySelectorAll(".tg").forEach((b) => b.addEventListener("click", () => goSearch({ tags: [b.dataset.tag] }, "태그 검색: " + tagLabel(b.dataset.tag))));
  if (window.renderRelatedField) window.renderRelatedField(c, $("d-field"));
  if (window.renderDocMap) window.renderDocMap(c, $("d-docmap"));
}

// =====================================================================
// 라우터
// =====================================================================
const VIEWS = ["search", "detail", "risk", "field", "board", "upgrade", "docs", "dashboard", "admin", "print"];
let inited = {};
function show(name) { VIEWS.forEach((v) => { const el = $("view-" + v); if (el) el.style.display = v === name ? "" : "none"; }); document.querySelectorAll(".main-nav a").forEach((a) => a.classList.toggle("active", a.dataset.route === name)); window.scrollTo(0, 0); }
function route() {
  const h = location.hash || "#/";
  const gb = $("global-back-btn"); if (gb) gb.style.visibility = h === "#/" || h === "" ? "hidden" : "visible";
  if (h.startsWith("#/case/")) { show("detail"); renderDetail(decodeURIComponent(h.slice(7))); }
  else if (h.startsWith("#/risk")) { show("risk"); if (!inited.risk) { inited.risk = 1; window.initRisk(); } }
  else if (h.startsWith("#/field")) { show("field"); if (!inited.field) { inited.field = 1; window.initField(); } window.applyPendingField && window.applyPendingField(); }
  else if (h.startsWith("#/board")) { show("board"); window.renderUserBoard(); }
  else if (h.startsWith("#/upgrade")) { show("upgrade"); window.renderUpgrade(); }
  else if (h.startsWith("#/docs")) { show("docs"); window.renderDocs(); }
  else if (h.startsWith("#/dashboard")) { show("dashboard"); window.renderDashboard(); }
  else if (h.startsWith("#/admin")) { show("admin"); window.renderAdmin(); }
  else if (h.startsWith("#/print")) { show("print"); window.renderPrint(); }
  else { show("search"); }
}
window.addEventListener("hashchange", route);
document.addEventListener("auth:changed", () => { if (typeof route === "function") route(); });

function boot() {
  buildAll();
  $("hero-n").textContent = fmt(ALL.length);
  const bc = gradeCounts(ALL); $("hero-a").textContent = fmt(bc.A); $("hero-b").textContent = fmt(bc.B); $("hero-c").textContent = fmt(bc.C);
  initSearchView();
  $("global-back-btn").addEventListener("click", () => history.back());
  route();
}
window.addEventListener("DOMContentLoaded", boot);
