// =====================================================================
// board.js — 게시판: ① 일일 SHE 소식(첨부 PDF 양식)  ② 자동생성 사고뉴스 후보 누적
//            + 신규 사고의 Archive DB 등록(사례 수 증가)
// 권한: 열람=전체 / 작성·가져오기=편집자 이상 / 수정·삭제·DB등록=관리자
// =====================================================================
"use strict";
const BD = { admin: false, tab: "she", sel: null, mode: "list", q: "", hide0: true, page: 1 };
const DOW = ["일", "월", "화", "수", "목", "금", "토"];
const dowOf = (ymd) => { const d = new Date(ymd + "T00:00:00"); return isNaN(d) ? "" : DOW[d.getDay()]; };
// 사용자 화면(#/board)은 읽기 전용. 편집·삭제·가져오기는 관리 콘솔 안에서만 가능(BD.admin)
const isAdm = () => BD.admin && window.AUTH && AUTH.isAdmin();
const canEd = () => BD.admin && window.AUTH && AUTH.canEdit();
const toast = (t) => { const n = document.createElement("div"); n.className = "toast"; n.textContent = t; document.body.appendChild(n); setTimeout(() => n.remove(), 4200); };
const CAT = { "안전": ["S", "cat-s"], "보건": ["H", "cat-h"], "환경": ["E", "cat-e"] };

// ---------------- 시드: 첨부 PDF (2026.12.01) ----------------
const SEED_POSTS = [{
  id: "P20261201", date: "2026-12-01", team: "SHE 실 SHE 기획팀", cutoff: "2026.12.01 08시 기준",
  accidents: [{ region: "해외", country: "인도", date: "11.29", name: "마투라 빈 유조차 용접 중 폭발", overview: "정비소에서 빈 석유 탱크로리 누유 부위를 탱크 안에서 용접하던 중 내부 가스 폭발, 정비사·보조자 2명 사망·운전자 중상. 경찰, 수리 안전기준 위반 여부 조사", url: "https://theprint.in/india/up-explosion-during-welding-work-in-empty-petrol-tanker-two-workers-killed/3112813/" }],
  draftNote: "※ 신규 사고 1건은 사고사례 공유 letter 초안(호수 없음) 별도 작성",
  letterNote: "1호(부승화학)·2호(정일스톨트헤븐): 변경사항 없음",
  news: [
    { cat: "안전", src: "울산종합일보", date: "11.30", title: "울산 남부소방서, 석유화학단지 21곳 겨울철 화재예방 순찰", summary: "11.30~27.2.28 중점관리 사업장 21곳 대상, 의용소방대 40여 명이 4인 1조 주 2회 순찰. 19~21시 집중 순찰, 소방용수·공유배관 점검, 정기보수기간 화기작업 사고 예방", implication: "동절기 정비·화기작업 시기, 우리 사업장도 야간 순찰과 소화설비 점검 강화", url: "https://ujnews.co.kr/news/newsview.php?ncode=1065588251851601" },
    { cat: "안전", src: "조달청", date: "11.30", title: "조달청, 동절기 공공 건설현장 20곳 안전·품질 합동점검", summary: "11.30부터 2주간 안전보건공단·감리·시공사 합동. 용접·절단 작업장 소화기·임시소방시설, 가설물 붕괴위험, 콘크리트 동해 점검, 중대 위험 발견 시 즉시 부분 작업중지", implication: "사업장 내 동절기 공사·화기작업 점검표(소화기·임시소방시설)에 반영", url: "https://www.korea.kr/briefing/pressReleaseView.do?newsId=156791363" },
    { cat: "안전", src: "The National", date: "11.30", title: "이집트 카이로 유조차 폭발 사망 34명…대통령 \"운행시간 제한 어려워\"", summary: "11.25 링로드 전복·화재 사망자 34명으로 늘어. 탱크로리 약 3,500대·연 150만 회 운행으로 시간 제한 위해 증차 시 4.6~5.5억 달러 소요, 교통부는 화물·탱크로리 전용차로 검토", implication: "출하 유조차 운송사의 운행안전(과속·차선변경) 관리와 비상대응 연계 점검", url: "https://www.thenationalnews.com/news/mena/2026/11/30/el-sisi-pained-by-cairo-road-tragedy-but-rules-out-fuel-tanker-restrictions/" },
    { cat: "보건", src: "안전보건공단", date: "11.30", title: "안전보건공단·광주노동청, 건설현장 한랭질환 예방 합동 캠페인", summary: "11.26 광주 학동 4구역 재개발현장 노동자 400여 명에 방한용품 지급·건강상담. 한파특보 시 작업시간 조정·단축, 옥외작업 중지 또는 최소화 당부", implication: "한파특보 시 옥외 순회점검·출하 작업자에 한파안전 5대 기본수칙 적용", url: "https://www.namdonews.com/news/articleView.html?idxno=930802" },
    { cat: "환경", src: "기후에너지환경부", date: "11.30", title: "기후부·공정위, '환경성 표시·광고 지침서' 공동 마련", summary: "그린워싱 예방 위해 8가지 공통원칙과 친환경·탄소배출·재활용 등 13개 유형별 판단기준·사례, 자율점검표 수록. 개별 위반 여부를 확정하는 기준은 아님", implication: "지속가능경영보고서·홍보물의 친환경 표현 사전 점검에 활용", url: "https://www.mcee.go.kr/home/web/board/read.do?menuId=10598&boardId=1911350&boardMasterId=939" }
  ],
  more: [
    { cat: "안전", src: "산림청", date: "11.30", title: "전국 산불 잇따라 국민 협조 당부(11.28 4건 발생)", url: "https://www.korea.kr/briefing/pressReleaseView.do?newsId=156791395" },
    { cat: "보건", src: "질병관리청", date: "11.30", title: "2026년 국가건강조사 결과발표회 개최", url: "https://www.korea.kr/briefing/pressReleaseView.do?newsId=156791391" },
    { cat: "환경", src: "산림청", date: "11.30", title: "영농부산물 파쇄 주간 맞아 소각 산불 예방 캠페인", url: "https://www.korea.kr/briefing/pressReleaseView.do?newsId=156791383" }
  ],
  sources: [{ name: "ThePrint(PTI)", url: "https://theprint.in/india/up-explosion-during-welding-work-in-empty-petrol-tanker-two-workers-killed/3112813/" }, { name: "울산종합일보", url: "https://ujnews.co.kr/news/newsview.php?ncode=1065588251851601" }, { name: "정책브리핑(조달청)", url: "https://www.korea.kr/briefing/pressReleaseView.do?newsId=156791363" }, { name: "The National", url: "https://www.thenationalnews.com/news/mena/2026/11/30/el-sisi-pained-by-cairo-road-tragedy-but-rules-out-fuel-tanker-restrictions/" }, { name: "남도일보", url: "https://www.namdonews.com/news/articleView.html?idxno=930802" }, { name: "기후에너지환경부", url: "https://www.mcee.go.kr/home/web/board/read.do?menuId=10598&boardId=1911350&boardMasterId=939" }],
  _seed: "첨부 PDF(SHE_20261201)에서 이관"
}];
const mkRun = (run, count, items, o) => Object.assign({ id: "I" + run.replace(/\D/g, "").slice(0, 12), run, count, items: items || [], excluded: [], summary: "", imported: "프로젝트 로그에서 이관" }, o || {});
const SEED_INTAKE = [
  mkRun("2026-12-03 08:43", 0, [], { summary: "12/02 20:05 이후 약 12시간 창 수동 보강 검색: 발생일을 확인할 수 있는 신규 후보 없음(검색 결과가 최근 기사로 특정되지 않음). 12/03 정기 회차(09시대) 결과는 추가 시 반영.", imported: "수동 보강 검색(12/03)" }),
  mkRun("2026-12-02 20:05", 0, [], { summary: "약 13시간 창(12/01 20:04~12/02 20:05) 신규 후보 0건. 제외: 인천 남동산단 공장 화재(발생 11/27, 후속보도), 태안 '해광호' 화재(2025년 사고 후속), 여수산단 석탄 더미 붕괴(날짜 특정 불가) 등." }),
  mkRun("2026-12-01 20:04", 0, [], { summary: "약 11시간 창(12/01 09:11~20:04) 신규 후보 0건." }),
  mkRun("2026-12-01 09:11", 0, [], { summary: "약 13시간 창 신규 후보 0건. 제외: 파키스탄 오카라 폭죽공장(전 회차 중복) 등." }),
  mkRun("2026-11-30 20:04", 1, [{ name: "파키스탄 펀자브주 오카라 폭죽(불꽃놀이) 공장 폭발", region: "해외", country: "파키스탄", date: "2026-11-30", summary: "1명 사망·7명 부상 (Xinhua 보도)", url: "https://english.news.cn/20261130/3089a26be12e4abd8137f49f901c2b7d/c.html", source: "Xinhua", status: "신규" }], { summary: "최근 12시간 기준 후보 1건." }),
  mkRun("2026-11-29 20:05", 0, [], { summary: "신규 후보 0건." }), mkRun("2026-11-25 20:05", 0, [], { summary: "신규 후보 0건(안내 행만)." }), mkRun("2026-11-14 09:12", 0, [], { summary: "신규 후보 0건." }),
  mkRun("2026-11-11 09:12", 2, [
    { name: "부산 강서구 미음동 금속제품 제조공장 중량물 낙하 사망", region: "국내", country: "대한민국", date: "2026-11-10", summary: "호이스트에 매달린 약 1.1톤 철제 구조물이 용접 중이던 41세 근로자 머리 위로 낙하·사망. 안전걸이(후크) 이탈 추정(원인 확인 중)", url: "", source: "서울신문", status: "신규" },
    { name: "튀르키예 이즈미르 철강공장 폭발·붕괴 (사상자 수 갱신)", region: "해외", country: "튀르키예", date: "2026-11-09", summary: "사망 17명·부상 13명 이상으로 집계 갱신. 11/9 로그의 동일 사고로 추정 — 중복 등록 주의", url: "", source: "서울신문", status: "중복의심" }], { summary: "국내 1건 + 해외 사상자 갱신 1건." }),
  mkRun("2026-10-28 20:25", 1, [{ name: "경기 김포 자동차부품공장 이주노동자 연마기 파편 사망", region: "국내", country: "대한민국", date: "2026-10-15", summary: "연마기가 정상 회전수(2,000rpm 이하)를 초과한 2,400rpm으로 가동 중 연삭숫돌 파편에 맞아 사망(참고용 — 사고 2주 경과)", url: "", source: "투자 보도", status: "신규" }], { summary: "참고용 1건." }),
  mkRun("2026-10-23 09:12", 1, [{ name: "경기 용인시 처인구 물류창고 공사장 철골 추락사", region: "국내", country: "대한민국", date: "2026-10-21", summary: "50대 근로자가 H빔 구조물 위를 혼자 이동 중 추락사. 철골 일부 부식 확인, 추락방지시설·안전장비 조사 중", url: "https://bizjoongang.co.kr/news/articleView.html?idxno=55039", source: "비즈중앙", status: "신규" }], { summary: "국내 1건." }),
  mkRun("2026-10-20 20:12", 1, [{ name: "현대차그룹 의왕연구소(현대모비스 배터리연구동) 화재", region: "국내", country: "대한민국", date: "2026-10-20", summary: "오전 11:40경 발생, 인명피해 없음, 배터리 추정. 7/28 유사 화재 재발 패턴", url: "https://www.dailian.co.kr/news/view/1703691", source: "데일리안 외", status: "신규" }], { summary: "국내 1건." })
];
window.ARCHIVE_DATA = window.ARCHIVE_DATA || {};   // (store.js 보다 먼저 정의되지 않은 경우 대비)
function seedMerge(col, seed) { DBX.list(col); const have = new Set(DBX.list(col).map((x) => x.id)), tb = DBX.tombs(col); seed.forEach((s) => { if (!have.has(s.id) && !tb.has(s.id) && !localStorage.getItem("archive_seeded_" + s.id)) { DBX.put(col, JSON.parse(JSON.stringify(s)), "시드"); } try { localStorage.setItem("archive_seeded_" + s.id, "1"); } catch (e) {} }); }

// ---------------- 공통 ----------------
const COUNTRY_CANON = { "인도": "INDIA", "미국": "USA", "캐나다": "CANADA", "프랑스": "France", "영국": "United Kingdom", "벨기에": "Belgium", "스웨덴": "Sweden", "독일": "Germany", "중국": "China", "쿠바": "Cuba", "인도네시아": "Indonesia" };
const CC = { "대한민국": "KR", INDIA: "IN", USA: "US", CANADA: "CA", France: "FR", "United Kingdom": "GB", Germany: "DE", China: "CN" };
const ymdOf = (s, yr) => { s = String(s || ""); let m = s.match(/(20\d\d)[-./](\d{1,2})[-./](\d{1,2})/); if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`; m = s.match(/(\d{1,2})[./](\d{1,2})/); if (m && yr) return `${yr}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`; return ""; };
window.refreshHero = function () { const bc = gradeCounts(ALL); const set = (i, v) => { const e = $(i); if (e) e.textContent = fmt(v); }; set("hero-n", ALL.length); set("hero-a", bc.A); set("hero-b", bc.B); set("hero-c", bc.C); computeResults(); renderConds(); renderList(); };

// ---------------- 사고 DB 등록 대화상자 ----------------
function registerCase(pre, done) {
  if (!isAdm()) return toast("사고사례 DB 등록은 관리자만 할 수 있습니다.");
  const p = NL.parse(String(pre.summary || "") + " " + String(pre.name || ""));
  const dup = ALL.filter((c) => pre.date && c.ACCIDENT_DATE === pre.date && (!pre.country || c.COUNTRY === (COUNTRY_CANON[pre.country] || pre.country))).slice(0, 3);
  const ov = document.createElement("div"); ov.className = "cfm-overlay"; ov.id = "reg-overlay";
  ov.innerHTML = `<div class="cfm-box cfm-wide"><div class="cfm-title">사고사례 Archive 에 등록</div>
    ${dup.length ? `<div class="notice-box">같은 날짜·국가의 기존 사례가 있습니다 — 중복 여부를 확인하세요: ${dup.map((c) => `<a href="#/case/${encodeURIComponent(c.id)}" target="_blank">${esc(c.id)}</a>`).join(", ")}</div>` : ""}
    <form id="reg-form"><div class="su-grid"><div><label>초기 신뢰도</label><select id="rg-g"><option value="C">C — 요약형(뉴스 기반)</option><option value="B">B — 중간</option></select></div>
    <div><label>국가</label><input id="rg-c" value="${esc(pre.country || (pre.region === "국내" ? "대한민국" : ""))}"></div><div><label>사고일</label><input id="rg-d" value="${esc(pre.date || "")}" placeholder="2026-11-29"></div><div><label>피해·영향</label><input id="rg-i" value="${esc(pre.impact || "")}" placeholder="예: 사망 2명, 중상 1명"></div></div>
    <label>사고개요 (필수)</label><textarea id="rg-s" rows="3" required>${esc(pre.summary || "")}</textarea>
    <div class="su-grid"><div><label>출처 문서·매체</label><input id="rg-doc" value="${esc(pre.source || "")}"></div><div><label>출처 링크</label><input id="rg-u" value="${esc(pre.url || "")}"></div></div>
    <label>분류 태그 <small>(개요에서 자동 추출 — 수정 가능)</small></label><div id="rg-tags" class="rg-tags">${tagPicker(p.tags)}</div>
    <p class="hint-text">뉴스 기반 등록은 C(또는 B)로 시작하고, 원인·대책을 보강해 ‘신뢰도 상향’ 페이지에서 A로 올립니다. 신뢰도 A은 상향 승인으로만 가능합니다.</p>
    <div class="cfm-btns"><button class="btn" type="button" id="rg-no">취소</button><button class="btn btn-primary" type="submit">DB에 등록</button></div></form></div>`;
  document.body.appendChild(ov);
  ov.querySelector("#rg-no").addEventListener("click", () => ov.remove());
  ov.querySelector("#reg-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const country = ov.querySelector("#rg-c").value.trim() || "미상", canon = COUNTRY_CANON[country] || country, date = ov.querySelector("#rg-d").value.trim(), ymd = date.replace(/\D/g, "").padEnd(8, "0").slice(0, 8);
    const tags = [...ov.querySelectorAll("#rg-tags input:checked")].map((i) => i.value); const impact = ov.querySelector("#rg-i").value.trim();
    if (/사망/.test(impact + ov.querySelector("#rg-s").value) && !tags.includes("CS_FATALITY")) tags.push("CS_FATALITY");
    let n = ALL.length + 1, id; do { id = String(n++).padStart(5, "0") + "-" + (CC[canon] || "XX") + "-" + ymd + "-NEWS"; } while (BYID.has(id));
    const o = { ACCIDENT_ID: id, SOURCE_TYPE: pre.srcType || "일일 뉴스 후보", SOURCE_GROUP: "자동수집 뉴스", SOURCE_DOCUMENT: ov.querySelector("#rg-doc").value.trim(), SOURCE_URL: ov.querySelector("#rg-u").value.trim(), COUNTRY: canon, ACCIDENT_DATE: date, ACCIDENT_TYPE: "", ACCIDENT_SUMMARY: ov.querySelector("#rg-s").value.trim(), IMPACT: impact, DATA_CONFIDENCE: ov.querySelector("#rg-g").value, TAGS: tags.join(";") };
    OVR.added.push(o); const c = enrich(Object.assign({}, o)); ALL.push(c); BYID.set(c.id, c);
    OVR.log.push({ t: DBX.now(), id, from: "-", to: o.DATA_CONFIDENCE, reason: "신규 등록(" + (pre.srcLabel || "게시판") + ")", by: (AUTH.getUser && AUTH.getUser()) || "" }); saveOvr();
    DBX.log("사례등록", "archive", id, o.ACCIDENT_SUMMARY.slice(0, 60)); refreshHero(); ov.remove();
    toast(`${id} 등록 완료 — Archive 사례 ${fmt(ALL.length)}건`); if (done) done(id);
  });
}
window.registerCase = registerCase;

// =====================================================================
// 화면
// =====================================================================
window.renderBoard = function () {
  seedMerge("posts", SEED_POSTS); seedMerge("intake", SEED_INTAKE);
  const ub = $("board-root"), an = $("ad-news"), ai = $("ad-intake");
  if (BD.admin) {                      // 관리 콘솔 안: 탭 없이 해당 업무 화면만
    if (ub) ub.innerHTML = "";
    const mine = BD.tab === "she" ? an : ai, other = BD.tab === "she" ? ai : an;
    if (other) other.innerHTML = "";
    if (!mine) return; mine.innerHTML = `<div id="bd-body"></div>`;
    if (BD.tab === "she") sheView(); else intakeView(); return;
  }
  if (an) an.innerHTML = ""; if (ai) ai.innerHTML = "";
  const root = ub; if (!root) return;
  root.innerHTML = `<div class="grade-tabs" id="bd-tabs"><button class="gtab ${BD.tab === "she" ? "on" : ""}" data-t="she"><b>일일 SHE 소식</b><span>${fmt(DBX.list("posts").length)}건 · 매일 발행 게시물</span></button><button class="gtab ${BD.tab === "intake" ? "on" : ""}" data-t="intake"><b>자동생성 사고뉴스 후보</b><span>${fmt(DBX.list("intake").length)}회차 · 오전/오후 자동 수집 누적</span></button></div><div id="bd-body"></div>`;
  root.querySelectorAll("#bd-tabs .gtab").forEach((b) => b.addEventListener("click", () => { BD.tab = b.dataset.t; BD.sel = null; BD.mode = "list"; window.renderBoard(); }));
  if (BD.tab === "she") sheView(); else intakeView();
};
// 관리 콘솔에서 호출: "intake"(사고뉴스 후보 검토) 또는 "news"(SHE 소식 작성·발행)
window.renderAdminBoard = function (kind) {
  const t = kind === "news" ? "she" : "intake";
  if (!BD.admin || BD.tab !== t) { BD.sel = null; BD.mode = "list"; }
  BD.admin = true; BD.tab = t; window.renderBoard();
};
window.renderUserBoard = function () { if (BD.admin) { BD.sel = null; BD.mode = "list"; } BD.admin = false; window.renderBoard(); };

// ---------------- SHE 소식 ----------------
const postsSorted = () => DBX.list("posts").sort((a, b) => (b.date || "").localeCompare(a.date || ""));
function headline(p) {
  const n = (p.accidents || []).length, kr = p.accidents.filter((a) => a.region === "국내").length, os = n - kr;
  return `신규 사고 ${n}건${n ? ` (${[kr ? "국내" : "", os ? "해외" : ""].filter(Boolean).join("·")})` : ""} · ${p.letterNote ? (/변경사항 없음/.test(p.letterNote) ? "발행 letter 변경 없음" : "발행 letter 변경 있음") : "letter 없음"} · SHE 소식 ${(p.news || []).length}건`;
}
function sheView() {
  const body = $("bd-body");
  if (BD.mode === "read" && BD.sel) return sheRead(body, DBX.get("posts", BD.sel));
  if (BD.mode === "edit") return sheEdit(body, BD.sel ? DBX.get("posts", BD.sel) : null);
  const q = BD.q.trim().toLowerCase();
  const rows = postsSorted().filter((p) => !q || JSON.stringify(p).toLowerCase().includes(q));
  const per = 15, pages = Math.max(1, Math.ceil(rows.length / per)); BD.page = Math.min(BD.page, pages);
  body.innerHTML = `<div class="card"><div class="ad-filter"><input id="bd-q" placeholder="날짜·제목·매체·사고명 검색" value="${esc(BD.q)}">${canEd() ? `<button class="btn btn-primary" id="bd-new">＋ 새 게시물 작성</button><label class="btn" for="bd-json" style="cursor:pointer">JSON 가져오기</label><input type="file" id="bd-json" accept=".json,application/json" multiple style="display:none">` : ""}<button class="btn" id="bd-exp">게시물 내보내기(JSON)</button></div>
    <div class="tbl-wrap"><table class="pp-tbl"><thead><tr><th style="width:110px">발행일</th><th>요약</th><th>신규 사고</th><th style="width:70px">소식</th><th style="width:90px">작성</th></tr></thead><tbody>${rows.slice((BD.page - 1) * per, BD.page * per).map((p) => `<tr class="row-click" data-id="${esc(p.id)}"><td><b>${esc(p.date)}</b> (${esc(dowOf(p.date))})</td><td>${esc(headline(p))}</td><td>${(p.accidents || []).map((a) => `<span class="tg tg-AT">${esc(a.region)}·${esc(a.name)}</span>`).join(" ") || '<span class="hint-text">없음</span>'}</td><td>${(p.news || []).length}</td><td>${esc(p._creBy || "-")}</td></tr>`).join("") || `<tr><td colspan="5" class="empty">게시물이 없습니다.</td></tr>`}</tbody></table></div>
    <div class="pages">${Array.from({ length: pages }, (_, i) => `<button class="btn ${i + 1 === BD.page ? "btn-primary" : ""}" data-p="${i + 1}">${i + 1}</button>`).join("")}</div>
    <p class="hint-text">게시물은 이 브라우저의 DB에 누적됩니다. 매일 작성한 뒤 “게시물 내보내기”로 받은 파일을 사이트 폴더에 <code>archive_data.js</code>로 반영하면 모든 PC에서 같은 게시판을 봅니다(서버 이관 전 방식).</p></div>`;
  body.querySelectorAll(".row-click").forEach((r) => r.addEventListener("click", () => { BD.sel = r.dataset.id; BD.mode = "read"; sheView(); window.scrollTo(0, 0); }));
  body.querySelectorAll("[data-p]").forEach((b) => b.addEventListener("click", () => { BD.page = +b.dataset.p; sheView(); }));
  $("bd-q").addEventListener("input", (e) => { BD.q = e.target.value; BD.page = 1; clearTimeout(BD.t); BD.t = setTimeout(() => { sheView(); const i = $("bd-q"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); });
  const nb = $("bd-new"); if (nb) nb.addEventListener("click", () => { BD.sel = null; BD.mode = "edit"; sheView(); });
  const jf = $("bd-json"); if (jf) jf.addEventListener("change", async (e) => { let n = 0; for (const f of e.target.files) { try { const j = JSON.parse(await f.text()); (Array.isArray(j) ? j : j.posts || [j]).forEach((x) => { if (x && x.date) { x.id = x.id || "P" + x.date.replace(/\D/g, ""); DBX.put("posts", x, "JSON 가져오기"); n++; } }); } catch (er) { toast(f.name + ": JSON 형식 오류"); } } toast(n + "건 가져왔습니다."); window.renderBoard(); });
  $("bd-exp").addEventListener("click", () => DBX.saveText("SHE소식_게시물_" + DBX.now().slice(0, 10) + ".json", JSON.stringify(postsSorted(), null, 1), "application/json"));
}

function sheRead(body, p) {
  if (!p) { BD.mode = "list"; return sheView(); }
  const a = p.accidents || [];
  const accRow = (reg) => { const rs = a.filter((x) => x.region === reg); if (!rs.length) return `<tr><th>${reg}</th><td colspan="3">오늘 해당 사고 없음</td></tr>`; return rs.map((x, i) => `<tr>${i === 0 ? `<th rowspan="${rs.length}">${reg}${reg === "해외" && x.country ? " · " + esc(x.country) : ""}</th>` : ""}<td class="c">${esc(x.date)}</td><td>${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener"><b>${esc(x.name)}</b></a>` : `<b>${esc(x.name)}</b>`}${x.caseId ? `<br><a class="k-reg" href="#/case/${encodeURIComponent(x.caseId)}">✔ Archive 등록됨 (${esc(x.caseId)})</a>` : isAdm() ? `<br><button class="btn btn-sm" data-reg="${a.indexOf(x)}">Archive DB 등록</button>` : ""}</td><td>${esc(x.overview)}</td></tr>`).join(""); };
  body.innerHTML = `<div class="no-print btn-row" style="margin-bottom:10px"><button class="btn" id="bd-back">← 목록</button><button class="btn" id="bd-print">인쇄 / PDF 저장</button>${isAdm() ? `<button class="btn btn-primary" id="bd-edit">수정</button><button class="btn btn-danger" id="bd-del">삭제</button>` : ""}</div>
  <article class="she-doc"><header class="she-h"><div class="she-h1">${esc(p.team || "SHE 실 SHE 기획팀")} | ${esc(p.date.replace(/-/g, "."))}(${esc(dowOf(p.date))})</div><div class="she-h2"><h2>SHE 소식</h2><span>${esc(headline(p))}</span></div></header>
  <h3 class="she-sec">■ 사고사례 현황</h3><table class="she-tbl"><thead><tr><th style="width:72px">구분</th><th style="width:64px">발생일</th><th style="width:210px">사고명</th><th>사고개요</th></tr></thead><tbody>${accRow("국내")}${accRow("해외")}</tbody></table>
  ${p.draftNote ? `<p class="she-note">${esc(p.draftNote)}</p>` : ""}${p.letterNote ? `<table class="she-tbl she-letter"><tr><th style="width:110px">발행 letter 후속</th><td>${esc(p.letterNote)}</td></tr></table>` : ""}
  <h3 class="she-sec">■ 오늘의 주요 SHE 소식</h3>${(p.news || []).map((n) => `<div class="she-news"><div class="she-cat ${(CAT[n.cat] || ["", ""])[1]}"><b>[ ${esc(n.cat)} ]</b><span>${esc(n.src)}</span><span>${esc(n.date)}</span></div><div class="she-nb"><a class="she-t" href="${esc(n.url || "#")}" target="_blank" rel="noopener">${esc(n.title)}</a><p>${esc(n.summary)}</p>${n.implication ? `<p class="she-imp">▶ 시사점 : ${esc(n.implication)}</p>` : ""}</div></div>`).join("") || '<p class="hint-text">등록된 소식이 없습니다.</p>'}
  ${(p.more || []).length ? `<h3 class="she-sec">■ SHE 뉴스 더 보기</h3>${p.more.map((m) => `<div class="she-more"><b class="${(CAT[m.cat] || ["", ""])[1]}-t">${(CAT[m.cat] || [""])[0]}(${esc(m.cat)})</b> <a href="${esc(m.url || "#")}" target="_blank" rel="noopener">${esc(m.src)}, ${esc(m.title)}</a> <small>(${esc(m.date)})</small></div>`).join("")}` : ""}
  <footer class="she-f">출처(클릭 시 기사 연결): ${(p.sources || []).map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>`).join(" · ")} (${esc(p.cutoff || "")})</footer></article>
  <p class="hint-text no-print">작성 ${esc(p._cre || "")} ${esc(p._creBy || "")} · 최종 수정 ${esc(p._upd || "")} ${esc(p._by || "")}${p._seed ? " · " + esc(p._seed) : ""}</p>`;
  $("bd-back").addEventListener("click", () => { BD.mode = "list"; sheView(); });
  $("bd-print").addEventListener("click", () => { document.body.classList.add("print-she"); window.print(); setTimeout(() => document.body.classList.remove("print-she"), 500); });
  const e = $("bd-edit"); if (e) e.addEventListener("click", () => { BD.mode = "edit"; sheView(); });
  const d = $("bd-del"); if (d) d.addEventListener("click", async () => { if (await confirmDialog("게시물을 삭제할까요?", `${esc(p.date)} SHE 소식 게시물이 삭제됩니다.<br><span class="hint-text">삭제 기록은 감사 로그에 남습니다.</span>`, "삭제")) { DBX.del("posts", p.id, p.date); BD.mode = "list"; BD.sel = null; window.renderBoard(); } });
  body.querySelectorAll("[data-reg]").forEach((b) => b.addEventListener("click", () => { const x = a[+b.dataset.reg]; registerCase({ region: x.region, country: x.country, date: ymdOf(x.date, p.date.slice(0, 4)), summary: `${x.name}. ${x.overview}`, name: x.name, url: x.url, source: "SHE 소식 " + p.date, srcLabel: "SHE 소식 " + p.date, impact: (x.overview.match(/사망[^,.·]*|중상[^,.·]*/g) || []).join(", ") }, (id) => { x.caseId = id; DBX.put("posts", p, "Archive 등록 연결"); sheRead(body, DBX.get("posts", p.id)); }); }));
}

function sheEdit(body, p) {
  const isNew = !p; const n = p || { id: "", date: new Date().toISOString().slice(0, 10), team: "SHE 실 SHE 기획팀", cutoff: "", accidents: [], draftNote: "", letterNote: "", news: [], more: [], sources: [] };
  const inp = (cls, v, ph, w) => `<input class="${cls}" value="${esc(v || "")}" placeholder="${esc(ph || "")}" ${w ? `style="width:${w}"` : ""}>`;
  const accRow = (x) => `<div class="rep" data-k="acc"><select class="a-reg"><option ${x.region === "국내" ? "selected" : ""}>국내</option><option ${x.region !== "국내" ? "selected" : ""}>해외</option></select>${inp("a-cty", x.country, "국가(해외)", "90px")}${inp("a-date", x.date, "발생일 11.29", "90px")}${inp("a-name", x.name, "사고명", "200px")}${inp("a-url", x.url, "기사 링크", "220px")}<textarea class="a-ov" rows="2" placeholder="사고개요">${esc(x.overview || "")}</textarea><input type="hidden" class="a-case" value="${esc(x.caseId || "")}"><button type="button" class="btn btn-sm rm">삭제</button></div>`;
  const newsRow = (x) => `<div class="rep" data-k="news"><select class="n-cat">${Object.keys(CAT).map((c) => `<option ${x.cat === c ? "selected" : ""}>${c}</option>`).join("")}</select>${inp("n-src", x.src, "매체", "110px")}${inp("n-date", x.date, "11.30", "70px")}${inp("n-title", x.title, "제목", "300px")}${inp("n-url", x.url, "기사 링크", "240px")}<textarea class="n-sum" rows="2" placeholder="요약">${esc(x.summary || "")}</textarea><input class="n-imp" value="${esc(x.implication || "")}" placeholder="시사점 (우리 사업장 적용)" style="flex:1 1 100%"><button type="button" class="btn btn-sm rm">삭제</button></div>`;
  const moreRow = (x) => `<div class="rep" data-k="more"><select class="m-cat">${Object.keys(CAT).map((c) => `<option ${x.cat === c ? "selected" : ""}>${c}</option>`).join("")}</select>${inp("m-src", x.src, "기관", "110px")}${inp("m-title", x.title, "제목", "320px")}${inp("m-date", x.date, "11.30", "70px")}${inp("m-url", x.url, "링크", "240px")}<button type="button" class="btn btn-sm rm">삭제</button></div>`;
  body.innerHTML = `<div class="card"><h3>${isNew ? "새 게시물 작성" : "게시물 수정"} <small>(첨부 PDF 양식과 동일하게 표시됩니다)</small></h3>
  <div class="su-grid"><div><label>발행일</label><input type="date" id="pe-date" value="${esc(n.date)}"></div><div><label>작성 부서</label><input id="pe-team" value="${esc(n.team)}"></div><div><label>기준 시각 문구</label><input id="pe-cut" value="${esc(n.cutoff)}" placeholder="2026.12.01 08시 기준"></div></div>
  <h4>■ 사고사례 현황 <small>(국내 사고가 없으면 비워 두면 “오늘 해당 사고 없음”으로 표시)</small></h4><div id="pe-acc">${(n.accidents || []).map(accRow).join("")}</div><button type="button" class="btn btn-sm" id="pe-addacc">＋ 사고 추가</button>
  <label>사고 안내 문구 (예: ※ 신규 사고 1건은 letter 초안 별도 작성)</label><input id="pe-draft" value="${esc(n.draftNote || "")}"><label>발행 letter 후속</label><input id="pe-letter" value="${esc(n.letterNote || "")}" placeholder="1호(…)·2호(…): 변경사항 없음">
  <h4>■ 오늘의 주요 SHE 소식</h4><div id="pe-news">${(n.news || []).map(newsRow).join("")}</div><button type="button" class="btn btn-sm" id="pe-addnews">＋ 소식 추가</button>
  <h4>■ SHE 뉴스 더 보기</h4><div id="pe-more">${(n.more || []).map(moreRow).join("")}</div><button type="button" class="btn btn-sm" id="pe-addmore">＋ 항목 추가</button>
  <label>출처 목록 (한 줄에 “이름|링크” — 비워 두면 소식·사고의 매체명/링크에서 자동 생성)</label><textarea id="pe-src" rows="3">${esc((n.sources || []).map((s) => s.name + "|" + s.url).join("\n"))}</textarea>
  <div class="btn-row"><button class="btn btn-primary" id="pe-save">저장</button><button class="btn" id="pe-cancel">취소</button></div><div id="pe-msg" class="auth-msg" style="display:none"></div></div>`;
  const wire = (id, fn, el) => $(id).addEventListener("click", () => { const t = document.createElement("div"); t.innerHTML = fn({}); $(el).appendChild(t.firstChild); bindRm(); }); const bindRm = () => body.querySelectorAll(".rm").forEach((b) => (b.onclick = () => b.parentElement.remove())); bindRm();
  wire("pe-addacc", accRow, "pe-acc"); wire("pe-addnews", newsRow, "pe-news"); wire("pe-addmore", moreRow, "pe-more");
  $("pe-cancel").addEventListener("click", () => { BD.mode = BD.sel ? "read" : "list"; sheView(); });
  $("pe-save").addEventListener("click", () => {
    const v = (el, c) => (el.querySelector("." + c) || {}).value || "";
    const o = Object.assign({}, n, { date: $("pe-date").value, team: $("pe-team").value.trim(), cutoff: $("pe-cut").value.trim(), draftNote: $("pe-draft").value.trim(), letterNote: $("pe-letter").value.trim() });
    o.accidents = [...body.querySelectorAll('[data-k="acc"]')].map((r) => ({ region: v(r, "a-reg"), country: v(r, "a-cty").trim(), date: v(r, "a-date").trim(), name: v(r, "a-name").trim(), url: v(r, "a-url").trim(), overview: v(r, "a-ov").trim(), caseId: v(r, "a-case") })).filter((x) => x.name);
    o.news = [...body.querySelectorAll('[data-k="news"]')].map((r) => ({ cat: v(r, "n-cat"), src: v(r, "n-src").trim(), date: v(r, "n-date").trim(), title: v(r, "n-title").trim(), url: v(r, "n-url").trim(), summary: v(r, "n-sum").trim(), implication: v(r, "n-imp").trim() })).filter((x) => x.title);
    o.more = [...body.querySelectorAll('[data-k="more"]')].map((r) => ({ cat: v(r, "m-cat"), src: v(r, "m-src").trim(), title: v(r, "m-title").trim(), date: v(r, "m-date").trim(), url: v(r, "m-url").trim() })).filter((x) => x.title);
    let src = $("pe-src").value.split("\n").map((l) => l.split("|")).filter((x) => x[0] && x[1]).map((x) => ({ name: x[0].trim(), url: x[1].trim() }));
    if (!src.length) { const m = new Map(); o.accidents.concat(o.news).forEach((x) => { if (x.url) m.set(x.src || x.name || x.url, x.url); }); src = [...m].map(([name, url]) => ({ name, url })); }
    o.sources = src;
    const m = $("pe-msg"); m.style.display = "block";
    if (!o.date) { m.textContent = "발행일을 입력하세요."; return; }
    if (isNew) { o.id = "P" + o.date.replace(/\D/g, ""); if (DBX.get("posts", o.id) && !confirm("같은 날짜 게시물이 있습니다. 덮어쓸까요?")) return; }
    DBX.put("posts", o); BD.sel = o.id; BD.mode = "read"; window.renderBoard();
  });
}

// ---------------- 자동생성 후보 ----------------
const KR_WORDS = /(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주|포항|여수|김포|용인|의왕|화성|평택|천안|창원|국내|대한민국)/;
function parseLog(txt, fname) {
  const m = (fname || "").match(/(20\d\d)(\d\d)(\d\d)_(\d\d)(\d\d)/) || txt.match(/(20\d\d)-(\d\d)-(\d\d)[ T]+(\d\d):(\d\d)/);
  const run = m ? `${m[1]}-${m[2]}-${m[3]} ${m[4]}:${m[5]}` : DBX.now();
  const cm = txt.match(/신규 후보[^0-9\n]{0,12}\**\s*(\d+)\s*건/) || txt.match(/후보[^0-9\n]{0,10}\*\*\s*(\d+)\s*건/);
  const lines = txt.split(/\r?\n/); const items = [], excluded = []; let sec = "";
  for (let i = 0; i < lines.length; i++) {
    const L = lines[i]; if (/^#{1,4}\s/.test(L)) { sec = L; continue; }
    const cand = /(결과|선정|포함|신규 후보)/.test(sec) && !/(제외|검토)/.test(sec);
    const exc = /(제외|검토)/.test(sec);
    const mm = L.match(/^\s{0,2}(?:\d+\.|[-*])\s+(.*\S)\s*$/);
    if (!mm) continue; let t = mm[1];
    if (cand && /^\s{0,2}(\d+\.|[-*]\s+\*\*)/.test(L)) {
      const nm = t.replace(/\*\*/g, ""); if (/신규 후보 \d+건|^제외/.test(nm) || nm.length < 6) continue;
      const name = nm.split(/\s[—-]\s|\s\(/)[0].trim(); let url = (nm.match(/https?:\/\/\S+/) || [])[0] || "";
      for (let j = i + 1; j < lines.length && !/^\s{0,2}(\d+\.|[-*]\s+\*\*)/.test(lines[j]) && !/^#/.test(lines[j]); j++) { const u = lines[j].match(/https?:\/\/[^\s)]+/); if (u && !url) url = u[0]; }
      const dm = nm.match(/(?:사고|발생|현지)?\s*(20\d\d-\d\d-\d\d)/);
      const region = KR_WORDS.test(name) || /\(국내|^국내/.test(nm) ? "국내" : "해외";
      items.push({ name, region, country: region === "국내" ? "대한민국" : "", date: dm ? dm[1] : "", summary: nm.slice(0, 400), url, source: "", status: /중복|갱신/.test(nm) ? "중복의심" : "신규" });
    } else if (exc && /^\s{0,2}[-*]\s/.test(L)) excluded.push(t.replace(/\*\*/g, "").slice(0, 200));
  }
  const sm = (txt.match(/##\s*(?:실행 요약|결론)[\s\S]*?(?=\n##|$)/) || [""])[0].replace(/[#*]/g, "").trim().slice(0, 300);
  return mkRun(run, cm ? +cm[1] : items.length, items, { excluded: excluded.slice(0, 20), summary: sm || (items.length ? "" : "신규 후보 0건"), raw: txt.slice(0, 6000), imported: "로그 가져오기: " + (fname || "붙여넣기") });
}
const HMAP = { name: /(사고명|제목|title|name|사건)/i, date: /(발생|사고일|일자|date)/i, country: /(국가|지역|country|장소)/i, summary: /(개요|요약|내용|summary)/i, url: /(url|링크|link|출처.*링크)/i, source: /(출처|매체|source)/i, memo: /(메모|관련도|비고)/i };
async function parseSheet(file) {
  if (!window.XLSX) throw new Error("xlsx 라이브러리(lib/xlsx.full.min.js)가 없습니다.");
  const wb = XLSX.read(await file.arrayBuffer(), { type: "array" }); const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(ws, { defval: "" }); const items = [];
  rows.forEach((r) => { const g = (k) => { const key = Object.keys(r).find((h) => HMAP[k].test(h) && !(k === "source" && /링크|url/i.test(h))); return key ? String(r[key]).trim() : ""; }; const name = g("name"); if (!name || /^(해당|없음|신규 후보 없음)/.test(name)) return; const cty = g("country"); items.push({ name, region: KR_WORDS.test(cty + name) ? "국내" : "해외", country: cty, date: ymdOf(g("date"), new Date().getFullYear()) || g("date"), summary: [g("summary"), g("memo")].filter(Boolean).join(" / "), url: g("url"), source: g("source"), status: /중복|갱신/.test(g("memo")) ? "중복의심" : "신규" }); });
  const m = file.name.match(/(20\d\d)(\d\d)(\d\d)_(\d\d)(\d\d)/);
  return mkRun(m ? `${m[1]}-${m[2]}-${m[3]} ${m[4]}:${m[5]}` : DBX.now(), items.length, items, { summary: items.length ? "" : "신규 후보 0건(헤더만)", imported: "xlsx 가져오기: " + file.name });
}
function intakeView() {
  const body = $("bd-body");
  if (BD.mode === "read" && BD.sel) return intakeRead(body, DBX.get("intake", BD.sel));
  const all = DBX.list("intake").sort((a, b) => b.run.localeCompare(a.run));
  const rows = all.filter((r) => !BD.hide0 || r.count > 0);
  const tot = all.reduce((s, r) => s + r.items.length, 0), reg = all.reduce((s, r) => s + r.items.filter((x) => x.caseId).length, 0), pend = all.reduce((s, r) => s + r.items.filter((x) => !x.caseId && x.status !== "제외").length, 0);
  body.innerHTML = `<div class="risk-tiles"><div class="rtile rt-all"><b>${fmt(all.length)}회차</b><span>누적 수집 회차</span></div><div class="rtile"><b>${fmt(tot)}건</b><span>누적 후보</span></div><div class="rtile rt-B"><b>${fmt(pend)}건</b><span>검토 대기</span></div><div class="rtile rt-A"><b>${fmt(reg)}건</b><span>Archive 등록 완료</span></div></div>
  <div class="card"><div class="ad-filter">${canEd() ? `<label class="btn btn-primary" for="in-file" style="cursor:pointer">로그·엑셀 가져오기 (여러 개 가능)</label><input type="file" id="in-file" multiple accept=".md,.txt,.xlsx,.xls,.csv,.json" style="display:none"><button class="btn" id="in-paste">로그 붙여넣기</button>` : ""}<label class="dm-chk"><input type="checkbox" id="in-h0" ${BD.hide0 ? "checked" : ""}> 후보 0건 회차 숨기기</label></div>
  <div class="tbl-wrap"><table class="pp-tbl"><thead><tr><th style="width:140px">수집 시각</th><th style="width:70px">후보</th><th>내용</th><th style="width:150px">상태</th></tr></thead><tbody>${rows.map((r) => `<tr class="row-click" data-id="${esc(r.id)}"><td><b>${esc(r.run)}</b></td><td>${r.count ? `<span class="gr gr-B" style="min-width:34px">${r.count}건</span>` : '<span class="hint-text">0건</span>'}</td><td>${r.items.map((x) => `<div>• ${esc(x.region)} · ${esc(x.name)}</div>`).join("") || `<span class="hint-text">${esc(r.summary || "신규 후보 없음")}</span>`}</td><td>${r.items.map((x) => `<span class="st st-${x.caseId ? "reg" : x.status === "제외" ? "ex" : x.status === "중복의심" ? "dup" : "new"}">${x.caseId ? "등록" : esc(x.status)}</span>`).join(" ") || "-"}</td></tr>`).join("") || `<tr><td colspan="4" class="empty">수집 기록이 없습니다. 자동 생성된 로그(.md)나 후보 엑셀(.xlsx)을 가져오세요.</td></tr>`}</tbody></table></div>
  <p class="hint-text">오전·오후 자동 생성되는 <b>사고뉴스후보 로그(.md)와 엑셀(.xlsx)</b>을 가져오면 회차별로 누적됩니다. 후보를 검토해 <b>Archive DB 등록</b>하거나 일일 SHE 소식 게시물에 올릴 수 있습니다. (정적 사이트는 외부 파일을 스스로 가져오지 못하므로 현재는 가져오기 방식이며, 서버 이관 시 자동 수집으로 전환합니다.)</p></div>`;
  body.querySelectorAll(".row-click").forEach((r) => r.addEventListener("click", () => { BD.sel = r.dataset.id; BD.mode = "read"; intakeView(); window.scrollTo(0, 0); }));
  $("in-h0").addEventListener("change", (e) => { BD.hide0 = e.target.checked; intakeView(); });
  const f = $("in-file"); if (f) f.addEventListener("change", async (e) => { let n = 0, it = 0; for (const file of e.target.files) { try { let r; if (/\.(xlsx|xls|csv)$/i.test(file.name)) r = await parseSheet(file); else if (/\.json$/i.test(file.name)) { const j = JSON.parse(await file.text()); (Array.isArray(j) ? j : [j]).forEach((x) => { const y = mkRun(x.run || DBX.now(), (x.items || []).length, x.items || [], x); DBX.put("intake", y, "JSON"); n++; }); continue; } else r = parseLog(await file.text(), file.name); const ex = DBX.get("intake", r.id); if (ex) { r.items = r.items.map((x) => { const old = ex.items.find((o) => o.name === x.name); return old ? Object.assign(x, { caseId: old.caseId, status: old.status }) : x; }); } DBX.put("intake", r, file.name); n++; it += r.items.length; } catch (er) { toast(file.name + ": " + er.message); } } toast(`${n}개 회차 · 후보 ${it}건 가져왔습니다.`); window.renderBoard(); });
  const pb = $("in-paste"); if (pb) pb.addEventListener("click", () => { const t = prompt("자동 생성 로그(.md) 내용을 붙여넣으세요."); if (t) { const r = parseLog(t, ""); DBX.put("intake", r, "붙여넣기"); window.renderBoard(); } });
}
function intakeRead(body, r) {
  if (!r) { BD.mode = "list"; return intakeView(); }
  body.innerHTML = `<div class="btn-row no-print"><button class="btn" id="ir-back">← 목록</button>${isAdm() ? `<button class="btn btn-danger" id="ir-del">이 회차 삭제</button>` : ""}</div>
  <div class="card"><h3>${esc(r.run)} 수집 · 후보 ${r.count}건</h3>${r.summary ? `<p>${esc(r.summary)}</p>` : ""}
  <table class="pp-tbl"><thead><tr><th>구분</th><th>사고명</th><th>발생일</th><th>개요</th><th>상태</th><th style="width:230px">처리</th></tr></thead><tbody>${r.items.map((x, i) => `<tr><td>${esc(x.region)}${x.country ? "·" + esc(x.country) : ""}</td><td><b>${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.name)}</a>` : esc(x.name)}</b></td><td>${esc(x.date || "-")}</td><td>${esc(x.summary)}</td><td>${x.caseId ? `<a class="k-reg" href="#/case/${encodeURIComponent(x.caseId)}">등록됨</a>` : `<span class="st st-${x.status === "제외" ? "ex" : x.status === "중복의심" ? "dup" : "new"}">${esc(x.status)}</span>`}</td><td>${isAdm() && !x.caseId ? `<button class="btn btn-sm" data-reg="${i}">DB 등록</button> <button class="btn btn-sm" data-ex="${i}">${x.status === "제외" ? "제외 취소" : "제외"}</button> ` : ""}${canEd() ? `<button class="btn btn-sm" data-post="${i}">SHE 소식에 추가</button>` : ""}</td></tr>`).join("") || `<tr><td colspan="6" class="empty">후보 없음</td></tr>`}</tbody></table>
  ${(r.excluded || []).length ? `<details><summary>제외된 항목 ${r.excluded.length}건(자동 판단 사유)</summary><ul>${r.excluded.map((e) => `<li>${esc(e)}</li>`).join("")}</ul></details>` : ""}${r.raw ? `<details><summary>원본 로그</summary><pre class="rawlog">${esc(r.raw)}</pre></details>` : ""}<p class="hint-text">${esc(r.imported || "")}</p></div>`;
  $("ir-back").addEventListener("click", () => { BD.mode = "list"; intakeView(); });
  const d = $("ir-del"); if (d) d.addEventListener("click", async () => { if (await confirmDialog("회차를 삭제할까요?", esc(r.run) + " 수집 기록이 삭제됩니다.", "삭제")) { DBX.del("intake", r.id, r.run); BD.mode = "list"; window.renderBoard(); } });
  body.querySelectorAll("[data-reg]").forEach((b) => b.addEventListener("click", () => { const x = r.items[+b.dataset.reg]; registerCase({ region: x.region, country: x.country, date: x.date, summary: x.name + ". " + x.summary, name: x.name, url: x.url, source: x.source || "자동수집 " + r.run, srcLabel: "자동수집 " + r.run, impact: (x.summary.match(/사망[^,.·)]*/g) || []).join(", ") }, (id) => { x.caseId = id; x.status = "등록"; DBX.put("intake", r, "Archive 등록"); intakeRead(body, DBX.get("intake", r.id)); }); }));
  body.querySelectorAll("[data-ex]").forEach((b) => b.addEventListener("click", () => { const x = r.items[+b.dataset.ex]; x.status = x.status === "제외" ? "신규" : "제외"; DBX.put("intake", r, "제외 토글"); intakeRead(body, DBX.get("intake", r.id)); }));
  body.querySelectorAll("[data-post]").forEach((b) => b.addEventListener("click", () => {
    const x = r.items[+b.dataset.post]; const day = (x.date || r.run).slice(0, 10), pd = r.run.slice(0, 10), id = "P" + pd.replace(/\D/g, "");
    const p = DBX.get("posts", id) || { id, date: pd, team: "SHE 실 SHE 기획팀", cutoff: "", accidents: [], draftNote: "", letterNote: "", news: [], more: [], sources: [] };
    if (p.accidents.some((a) => a.name === x.name)) return toast("이미 이 날짜 게시물에 있습니다.");
    p.accidents.push({ region: x.region, country: x.country, date: x.date ? x.date.slice(5).replace("-", ".") : "", name: x.name, overview: x.summary, url: x.url, caseId: x.caseId || "" }); DBX.put("posts", p, "후보→게시물"); toast(`${pd} SHE 소식 게시물에 추가했습니다.`);
  }));
}
