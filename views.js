// =====================================================================
// 사고사례 Archive (신 DB) - 화면: 인쇄·요약 / 위험 확인 / 현장 이력 / 대시보드 / 관리
// =====================================================================
"use strict";

// ---------------------------------------------------------------------
// 1) 인쇄 · 1페이지 요약 · 신뢰도별 요약 보고서
// ---------------------------------------------------------------------
let PRINT = null;
function openPrint(mode, ids) {
  const list = ids || (mode === "report" ? LIST.results.map((x) => x.c.id) : [...LIST.selected]);
  if (!list.length) { alert("인쇄할 사례를 먼저 선택해 주세요."); return; }
  PRINT = { mode, ids: list, cond: describeCond() };
  location.hash = "#/print";
}
const cut = (s, n) => { s = String(s || ""); return s.length > n ? s.slice(0, n) + "…" : s; };
const today = () => new Date().toLocaleDateString("ko-KR");
function ppFooter(c) { return `<div class="pp-foot">대한송유관공사 사고사례 Archive · ${esc(c.id)} · ${esc(c.SOURCE_DOCUMENT || c.SOURCE_TYPE || "")} · 출력 ${today()}</div>`; }
function ppHead(c, kind) { return `<div class="pp-head gh-${c.grade}"><span class="gr gr-${c.grade}">${c.grade}</span><div><div class="pp-id">${esc(c.id)} · ${esc(GRADE[c.grade].name)} (${esc(GRADE[c.grade].short)})</div><div class="pp-meta">${esc(countryName(c.COUNTRY))}${c.STATE ? " " + esc(c.STATE) : ""}${c.CITY ? " " + esc(c.CITY) : ""} · ${esc(c.ACCIDENT_DATE || "일자 미상")} · ${esc(c.ACCIDENT_TYPE || "")}${kind ? " · " + kind : ""}</div></div></div>`; }
function ppDetail(c) {
  const secs = DOC_SECTIONS[c.grade].map(([t, keys]) => { const rows = keys.filter((k) => c[k]).map((k) => `<tr><th>${esc(FL[k] || k)}</th><td>${esc(c[k]).replace(/\n/g, "<br>")}</td></tr>`).join(""); return rows ? `<h4>${esc(t)}</h4><table class="pp-tbl">${rows}</table>` : ""; }).join("");
  return `<section class="pp-page">${ppHead(c, "상세")}<div class="pp-sum">${esc(c.ACCIDENT_SUMMARY)}</div>${secs}<div class="pp-tags">${c.tags.map((t) => `<span>${esc(tagLabel(t))}</span>`).join("")}</div>${c.grade === "C" ? `<div class="pp-note">※ 신뢰도 C(요약형) 자료입니다. 원인·대책 정보가 제한적이므로 동일 설비·사고유형의 A/신뢰도 B 사례를 함께 확인하세요.</div>` : ""}${ppFooter(c)}</section>`;
}
function ppBrief(c) {
  const cause = c.IMMEDIATE_CAUSE || c.CAUSE_CATEGORY, act = c.CORRECTIVE_ACTION || c.ENGINEERING_CONTROL || c.ADMINISTRATIVE_CONTROL, les = c.LESSON_LEARNED || c.RECOMMENDED_ACTION;
  const box = (t, v) => `<div class="pp-box"><h4>${t}</h4><p>${v ? esc(cut(v, 420)) : '<span class="hint-text">자료에 기재 없음</span>'}</p></div>`;
  return `<section class="pp-page pp-one">${ppHead(c, "1페이지 요약")}<div class="pp-sum">${esc(c.ACCIDENT_SUMMARY)}</div>
    ${box("무엇이 일어났나", c.WHAT || c.HOW)}${box("왜 일어났나(직접원인)", cause)}${box("조치·대책", act)}${box("교훈·권고", les)}
    <div class="pp-tags">${c.tags.slice(0, 14).map((t) => `<span>${esc(tagLabel(t))}</span>`).join("")}</div>${ppFooter(c)}</section>`;
}
function ppCompactList(cs) {
  return `<section class="pp-page"><h3 class="pp-h3">신뢰도 C(요약형) 사례 목록 — ${fmt(cs.length)}건</h3><table class="pp-tbl pp-list"><thead><tr><th>사고ID</th><th>일자</th><th>국가</th><th>사고유형</th><th>개요</th></tr></thead><tbody>${cs.map((c) => `<tr><td>${esc(c.id)}</td><td>${esc(c.ACCIDENT_DATE || "")}</td><td>${esc(countryName(c.COUNTRY))}</td><td>${esc(c.ACCIDENT_TYPE || "")}</td><td>${esc(cut(c.ACCIDENT_SUMMARY, 150))}</td></tr>`).join("")}</tbody></table><div class="pp-note">※ 신뢰도 C은 요약형 자료로 원인·대책 정보가 제한적입니다. 원인·대책이 필요하면 A/B 사례를 참조하세요.</div><div class="pp-foot">대한송유관공사 사고사례 Archive · 출력 ${today()}</div></section>`;
}
function topList(arr, prefix, n) { return tagCounts(arr, prefix).slice(0, n).map(([c, k]) => `${esc(tagLabel(c))} ${fmt(k)}`).join(" · ") || "-"; }
function ppReport(ids) {
  const all = ids.map((i) => BYID.get(i)).filter(Boolean);
  const bc = gradeCounts(all);
  const part = GRADES.map((g) => {
    const cs = all.filter((c) => c.grade === g);
    if (!cs.length) return `<div class="rp-g"><h3>${gradeBadge(g)} ${GRADE[g].name} — 0건</h3></div>`;
    const ys = cs.map((c) => c.year).filter(Boolean); const cn = {}; cs.forEach((c) => (cn[countryName(c.COUNTRY)] = (cn[countryName(c.COUNTRY)] || 0) + 1));
    const fatal = cs.filter((c) => c.fatal).length;
    const top = cs.slice().sort((a, b) => (b.sortDate || "").localeCompare(a.sortDate || "")).slice(0, 8);
    return `<div class="rp-g"><h3>${gradeBadge(g)} ${GRADE[g].name} (${GRADE[g].short}) — ${fmt(cs.length)}건 <small>(${pct(cs.length, all.length)}%)</small></h3>
      <table class="pp-tbl"><tr><th>국가</th><td>${Object.entries(cn).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => `${esc(k)} ${fmt(v)}`).join(" · ")}</td></tr>
      <tr><th>기간</th><td>${ys.length ? Math.min(...ys) + "~" + Math.max(...ys) + "년" : "-"} · 사망 관련 ${fmt(fatal)}건</td></tr>
      <tr><th>사고유형</th><td>${topList(cs, "AT", 5)}</td></tr><tr><th>설비</th><td>${topList(cs, "EQ", 5)}</td></tr><tr><th>작업유형</th><td>${topList(cs, "WK", 5)}</td></tr>
      ${g !== "C" ? `<tr><th>개선대책 분류</th><td>${topList(cs, "CT", 6)}</td></tr><tr><th>예방·완화 방호계층</th><td>${topList(cs, "BR", 5)}</td></tr>` : `<tr><th>비고</th><td>요약형 자료 — 원인·대책 통계는 A/B 사례 기준으로 확인</td></tr>`}</table>
      <h4>대표 사례 (최근순 ${top.length}건)</h4><ol class="rp-top">${top.map((c) => `<li><b>${esc(c.id)}</b> ${esc(c.ACCIDENT_DATE || "")} · ${esc(cut(c.ACCIDENT_SUMMARY, 130))}</li>`).join("")}</ol></div>`;
  }).join("");
  return `<section class="pp-page"><h2 class="pp-h2">사고사례 검색결과 — 신뢰도별 요약 보고서</h2>
    <div class="pp-meta">검색 조건: <b>${esc(PRINT.cond || "전체")}</b> · 총 ${fmt(all.length)}건 (A ${fmt(bc.A)} · B ${fmt(bc.B)} · C ${fmt(bc.C)}) · 출력 ${today()}</div>${part}
    <div class="pp-note">신뢰도 기준: A=상세조사보고서 기반(고신뢰), B=중간 수준, C=요약형(원인·대책 제한). 통계는 이 검색결과 안에서의 집계입니다.</div></section>`;
}
window.renderPrint = function () {
  const root = $("print-root");
  if (!PRINT) { location.hash = "#/"; return; }
  const cs = PRINT.ids.map((i) => BYID.get(i)).filter(Boolean).sort((a, b) => a.grade.localeCompare(b.grade));
  const modes = [["detail", "신뢰도별 상세 인쇄"], ["brief", "1페이지 요약"], ["report", "신뢰도별 요약 보고서"]];
  let body = "";
  if (PRINT.mode === "detail") { const ab = cs.filter((c) => c.grade !== "C"), c3 = cs.filter((c) => c.grade === "C"); body = ab.map(ppDetail).join("") + (c3.length <= 6 ? c3.map(ppDetail).join("") : ppCompactList(c3)); }
  else if (PRINT.mode === "brief") { const ab = cs.filter((c) => c.grade !== "C"), c3 = cs.filter((c) => c.grade === "C"); body = ab.map(ppBrief).join("") + (c3.length ? ppCompactList(c3) : ""); }
  else body = ppReport(PRINT.ids);
  root.innerHTML = `<div class="pp-bar no-print"><div>${modes.map(([m, l]) => `<button class="btn ${PRINT.mode === m ? "btn-primary" : ""}" data-m="${m}">${l}</button>`).join(" ")}</div><div><span class="hint-text">${fmt(cs.length)}건 · ${GRADES.map((g) => g + " " + cs.filter((c) => c.grade === g).length).join(" · ")}</span> <button class="btn btn-primary" id="pp-go">인쇄 / PDF 저장</button> <button class="btn" id="pp-back">돌아가기</button></div></div><div class="pp-doc">${body}</div>`;
  root.querySelectorAll("[data-m]").forEach((b) => b.addEventListener("click", () => { PRINT.mode = b.dataset.m; window.renderPrint(); }));
  $("pp-go").addEventListener("click", () => window.print());
  $("pp-back").addEventListener("click", () => history.back());
};

// ---------------------------------------------------------------------
// 2) 현장 이력 연결 도우미 (아차사고 · 작업허가서)
// ---------------------------------------------------------------------
const NM = () => window.NEARMISS_ROWS || [], PM = () => window.PERMIT_ROWS || [];
function tokensOfCase(c) {
  const toks = new Set();
  c.tags.filter((t) => /^(EQ|WK|PTW)_/.test(t)).forEach((t) => tagLabel(t).replace(/\([^)]*\)/g, " ").split(/[·,/ ]+/).forEach((w) => { if (w.length >= 2 && !/^(일반|정상운전|기타)/.test(w)) toks.add(w); }));
  return [...toks];
}
function matchField(rows, toks) { if (!toks.length) return []; return rows.filter((r) => toks.some((w) => String(r.name || "").includes(w))); }
let PENDING_FIELD = null;
window.renderRelatedField = function (c, el) {
  const toks = tokensOfCase(c), nm = matchField(NM(), toks), pm = matchField(PM(), toks);
  const row = (type, r) => `<a class="sim" href="#/field" data-type="${type}" data-id="${esc(r.id)}"><span class="gr gr-${type === "nearmiss" ? "B" : "C"}">${type === "nearmiss" ? "아차" : "허가"}</span><span>${esc(cut(r.name, 70))} <small>${esc(r.site || "")}</small></span></a>`;
  el.innerHTML = `<h3>당사 현장 이력</h3><p class="hint-text">같은 설비·작업 용어가 작업명에 들어있는 건입니다. 용어: ${esc(toks.slice(0, 8).join(", ") || "-")}</p>
    <div class="rl"><b>아차사고 ${fmt(nm.length)}건 · 작업허가서 ${fmt(pm.length)}건</b></div>${nm.slice(0, 3).map((r) => row("nearmiss", r)).join("")}${pm.slice(0, 3).map((r) => row("permit", r)).join("")}`;
  el.querySelectorAll("a[data-type]").forEach((a) => a.addEventListener("click", () => { PENDING_FIELD = { type: a.dataset.type, id: a.dataset.id }; }));
};

// ---------------------------------------------------------------------
// 3) 작업 전 위험 확인
// ---------------------------------------------------------------------
const RISK = { tags: new Set() };
window.initRisk = function () {
  const grp = [["EQ", "설비·장비"], ["WK", "작업유형"], ["PTW", "허가유형"]];
  $("risk-pick").innerHTML = grp.map(([p, nm]) => `<div class="facet-row"><b>${nm}</b>${tagCounts(ALL, p).map(([code]) => `<button type="button" class="tg tg-${p}" data-tag="${code}" aria-pressed="false">${esc(tagLabel(code))}</button>`).join("")}</div>`).join("");
  $("risk-pick").querySelectorAll(".tg").forEach((b) => b.addEventListener("click", () => { const t = b.dataset.tag; if (RISK.tags.has(t)) RISK.tags.delete(t); else RISK.tags.add(t); b.classList.toggle("on", RISK.tags.has(t)); b.setAttribute("aria-pressed", RISK.tags.has(t)); renderRisk(); }));
  $("risk-reset").addEventListener("click", () => { RISK.tags.clear(); $("risk-pick").querySelectorAll(".tg").forEach((b) => { b.classList.remove("on"); b.setAttribute("aria-pressed", "false"); }); renderRisk(); });
  $("risk-go").addEventListener("click", () => goSearch({ tags: [...RISK.tags] }, "작업 전 위험 확인 조건으로 검색"));
  renderRisk();
};
function riskPool() {
  const by = {}; [...RISK.tags].forEach((t) => (by[tagGroup(t)] = by[tagGroup(t)] || []).push(t));
  const gs = Object.keys(by);
  return ALL.filter((c) => gs.every((g) => by[g].some((t) => c.tagSet.has(t))));   // 같은 묶음 안은 '또는', 묶음끼리는 '그리고'
}
const tagGroup = (t) => (TAG_DICT[t] || {}).g || "";
function bars(items, total, cls) { const max = Math.max(1, ...items.map((x) => x[1])); return items.map(([l, n, h]) => `<div class="bar-row"><div class="bar-l">${esc(l)}</div><div class="bar-t"><div class="bar-f ${cls || ""}" style="width:${(n / max) * 100}%"></div></div><div class="bar-n">${fmt(n)}${total ? ` <small>${pct(n, total)}%</small>` : ""}</div></div>`).join(""); }
function renderRisk() {
  const out = $("risk-out");
  if (!RISK.tags.size) { out.innerHTML = `<div class="empty">위에서 오늘 작업의 <b>설비·작업유형·허가유형</b>을 골라 주세요. 선택한 조건에 해당하는 과거 사고를 신뢰도별로 보여드립니다.</div>`; return; }
  const pool = riskPool(), gc = gradeCounts(pool);
  if (!pool.length) { out.innerHTML = `<div class="empty">선택한 조합에 해당하는 사례가 없습니다. 조건을 줄여 보세요.</div>`; return; }
  const ab = pool.filter((c) => c.grade !== "C");
  const at = tagCounts(pool, "AT").slice(0, 6).map(([c, n]) => [tagLabel(c), n]);
  const hz = tagCounts(pool, "HZ").slice(0, 5).map(([c, n]) => [tagLabel(c), n]);
  const br = tagCounts(ab, "BR").slice(0, 5).map(([c, n]) => [tagLabel(c), n]);
  const ct = tagCounts(ab, "CT").slice(0, 5).map(([c, n]) => [tagLabel(c), n]);
  const hf = tagCounts(ab, "HF").slice(0, 4).map(([c, n]) => [tagLabel(c), n]);
  const acts = pool.filter((c) => c.grade === "A" && (c.RECOMMENDED_ACTION || c.CORRECTIVE_ACTION)).slice(0, 4).concat(pool.filter((c) => c.grade === "B" && c.CORRECTIVE_ACTION).slice(0, 3));
  const toks = [...new Set([...RISK.tags].flatMap((t) => tagLabel(t).replace(/\([^)]*\)/g, " ").split(/[·,/ ]+/)).filter((w) => w.length >= 2))];
  const nm = matchField(NM(), toks), pm = matchField(PM(), toks);
  out.innerHTML = `
    <div class="risk-tiles">${GRADES.map((g) => `<button class="rtile rt-${g}" data-g="${g}"><b>신뢰도 ${g} ${gc[g] ? fmt(gc[g]) : 0}건</b><span>${GRADE[g].short}</span></button>`).join("")}<div class="rtile rt-all"><b>합계 ${fmt(pool.length)}건</b><span>사망 관련 ${fmt(pool.filter((c) => c.fatal).length)}건</span></div></div>
    <div class="risk-cols"><section class="dsec"><h3>사고유형별 발생 현황</h3>${bars(at, pool.length, "bf-red")}</section>
      <section class="dsec"><h3>주요 위험요인</h3>${hz.length ? bars(hz, pool.length) : '<p class="hint-text">위험요인 태그 없음</p>'}</section>
      <section class="dsec"><h3>기능 상실된 예방·완화 방호계층 <small>(A/B 사례 기준)</small></h3>${br.length ? bars(br, ab.length, "bf-green") : '<p class="hint-text">A/B 사례에 방호계층 정보가 없습니다.</p>'}</section>
      <section class="dsec"><h3>재발방지 대책 분류 <small>(A/B 사례 기준)</small></h3>${ct.length ? bars(ct, ab.length, "bf-green") : '<p class="hint-text">대책 정보 없음</p>'}${hf.length ? `<h4 style="margin-top:10px">인적·조직 요인</h4>${bars(hf, ab.length)}` : ""}</section></div>
    <section class="dsec"><h3>작업 전 확인사항 (A·B 사례 조치내용 발췌)</h3>${acts.length ? acts.map((c) => `<a class="sim sim-act" href="#/case/${encodeURIComponent(c.id)}">${gradeBadge(c.grade)}<span class="sim-body"><b>${esc(cut(c.ACCIDENT_SUMMARY, 70))}</b><br>${esc(cut(c.RECOMMENDED_ACTION || c.CORRECTIVE_ACTION, 220))}</span></a>`).join("") : '<p class="hint-text">조치가 기재된 A/B 사례가 없습니다. 신뢰도 C은 요약형이라 조치 정보가 없습니다.</p>'}</section>
    <section class="dsec"><h3>당사 현장 이력</h3><div class="rl"><b>아차사고 ${fmt(nm.length)}건 · 작업허가서 ${fmt(pm.length)}건</b> <span class="hint-text">(작업명에 ${esc(toks.slice(0, 6).join(", "))} 등이 포함된 건)</span></div>${nm.slice(0, 3).concat(pm.slice(0, 3)).map((r) => `<div class="sim"><span class="gr gr-${r.id && String(r.id).startsWith("PTW") ? "C" : "B"}">현장</span><span class="sim-body">${esc(cut(r.name, 80))}</span><small class="sim-meta">${esc(r.site || "")}</small></div>`).join("")}<p class="hint-text">※ 방사선 작업은 새 DB에 대응 분류가 없어 이 확인에서 다루지 못합니다.</p></section>`;
  out.querySelectorAll(".rtile[data-g]").forEach((b) => b.addEventListener("click", () => goSearch({ tags: [...RISK.tags], grade: b.dataset.g }, "신뢰도 " + b.dataset.g + "만 보기")));
}

// ---------------------------------------------------------------------
// 4) 현장 이력 (아차사고 · 작업허가서)
// ---------------------------------------------------------------------
const FH = { type: "nearmiss", page: 1, rows: [] };
window.initField = function () {
  document.querySelectorAll("#fh-tabs .gtab").forEach((b) => b.addEventListener("click", () => { FH.type = b.dataset.t; FH.page = 1; document.querySelectorAll("#fh-tabs .gtab").forEach((x) => x.classList.toggle("on", x === b)); $("fh-detail").innerHTML = ""; fhRender(); }));
  ["fh-q", "fh-branch", "fh-site"].forEach((id) => $(id).addEventListener("input", () => { FH.page = 1; fhRender(); }));
  $("fh-nm-n").textContent = fmt(NM().length); $("fh-pm-n").textContent = fmt(PM().length);
  const br = [...new Set(NM().concat(PM()).map((r) => r.branch).filter(Boolean))].sort(); $("fh-branch").innerHTML = `<option value="">지사 전체</option>` + br.map((b) => `<option>${esc(b)}</option>`).join("");
  fhRender();
};
window.applyPendingField = function () { if (!PENDING_FIELD || !$("fh-tabs")) return; const p = PENDING_FIELD; PENDING_FIELD = null; FH.type = p.type; document.querySelectorAll("#fh-tabs .gtab").forEach((x) => x.classList.toggle("on", x.dataset.t === p.type)); fhRender(); fhDetail(p.id); };
function fhRender() {
  const q = $("fh-q").value.trim(), br = $("fh-branch").value, st = $("fh-site").value.trim();
  const src = FH.type === "nearmiss" ? NM() : PM();
  FH.rows = src.filter((r) => (!q || String(r.name || "").includes(q) || String(r.id || "").includes(q)) && (!br || r.branch === br) && (!st || String(r.site || "").includes(st)));
  const per = 20, pages = Math.max(1, Math.ceil(FH.rows.length / per)); FH.page = Math.min(FH.page, pages);
  const sl = FH.rows.slice((FH.page - 1) * per, FH.page * per);
  $("fh-count").innerHTML = `검색결과 <b>${fmt(FH.rows.length)}</b>건`;
  const cols = FH.type === "nearmiss" ? [["id", "번호"], ["name", "사고명"], ["branch", "지사"], ["site", "사업장"], ["type", "아차사고 유형"], ["date", "사고일"]] : [["id", "작업오더"], ["name", "작업명"], ["branch", "지사"], ["site", "사업장"], ["work_type", "구분"], ["work_date", "작업일"]];
  $("fh-table").innerHTML = `<thead><tr>${cols.map(([, l]) => `<th>${l}</th>`).join("")}</tr></thead><tbody>${sl.map((r) => `<tr data-id="${esc(r.id)}">${cols.map(([k]) => `<td>${esc(r[k] || "")}</td>`).join("")}</tr>`).join("") || `<tr><td colspan="6" class="empty">결과 없음</td></tr>`}</tbody>`;
  $("fh-table").querySelectorAll("tr[data-id]").forEach((tr) => tr.addEventListener("click", () => fhDetail(tr.dataset.id)));
  let h = ""; if (pages > 1) { for (let i = Math.max(1, FH.page - 3); i <= Math.min(pages, FH.page + 3); i++) h += `<button class="btn ${i === FH.page ? "btn-primary" : ""}" data-p="${i}">${i}</button>`; }
  $("fh-pages").innerHTML = h; $("fh-pages").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { FH.page = +b.dataset.p; fhRender(); }));
}
function fhDetail(id) {
  const r = (FH.type === "nearmiss" ? NM() : PM()).find((x) => String(x.id) === String(id)); if (!r) return;
  const labels = FH.type === "nearmiss" ? [["id", "번호"], ["name", "사고명"], ["status", "진행상태"], ["branch", "지사"], ["site", "사업장"], ["area", "사고지역"], ["type", "아차사고 유형"], ["date", "사고일"], ["dept", "담당부서"], ["owner", "담당자"]] : [["id", "작업오더"], ["name", "작업명"], ["status", "진행상태"], ["branch", "지사"], ["site", "사업장"], ["work_type", "화기·일반"], ["work_date", "작업일"], ["contractor", "도급업체"], ["confined", "밀폐"], ["poweroff", "정전"], ["excavation", "굴착"], ["radiation", "방사선"], ["height", "고소"], ["heavy_equip", "중장비"], ["owner", "담당자"]];
  // 이 현장 기록과 연결되는 사고사례: 이름에서 설비·작업·사고유형 태그를 뽑아 A/B 우선으로 보여준다
  const p = NL.parse(r.name || ""); const pool = NL.rank(Object.assign(blankCond(), { tags: p.tags, terms: [] }), ALL);
  const gc = gradeCounts(pool.map((x) => x.c)); const top = pool.filter((x) => x.c.grade !== "C").slice(0, 4);
  $("fh-detail").innerHTML = `<div class="card"><h3>${esc(r.name)}</h3><table class="pp-tbl">${labels.map(([k, l]) => `<tr><th>${l}</th><td>${esc(r[k] || "-")}</td></tr>`).join("")}</table>
    <h3 style="margin-top:16px">연결되는 사고사례</h3>${p.tags.length ? `<p>이름에서 읽은 분류: ${p.tags.map((t) => `<span class="tg tg-${t.split("_")[0]}">${esc(tagLabel(t))}</span>`).join(" ")}</p><p>${GRADES.map((g) => `${gradeBadge(g)} ${fmt(gc[g])}`).join(" ")}</p>${top.map((x) => `<a class="sim" href="#/case/${encodeURIComponent(x.c.id)}">${gradeBadge(x.c.grade)}<span>${esc(cut(x.c.ACCIDENT_SUMMARY, 100))}</span></a>`).join("")}<button class="btn" id="fh-to-search">이 분류로 사고사례 검색</button>` : `<p class="hint-text">작업명에서 설비·작업 분류를 읽지 못했습니다.</p>`}</div>`;
  const b = $("fh-to-search"); if (b) b.addEventListener("click", () => goSearch({ tags: p.tags }, "현장 이력 연결 검색: " + (r.name || "")));
  $("fh-detail").scrollIntoView({ behavior: "smooth" });
}

// ---------------------------------------------------------------------
// 5) 대시보드
// ---------------------------------------------------------------------
window.renderDashboard = function () {
  const n = ALL.length, gc = gradeCounts(ALL), dom = ALL.filter((c) => c.region === "국내").length;
  const donut = `conic-gradient(var(--gA) 0 ${pct(gc.A, n)}%, var(--gB) ${pct(gc.A, n)}% ${pct(gc.A + gc.B, n)}%, var(--gC) ${pct(gc.A + gc.B, n)}% 100%)`;
  const y0 = new Date().getFullYear(), years = []; for (let y = y0 - 11; y <= y0; y++) years.push(y);
  const ym = {}; years.forEach((y) => (ym[y] = { A: 0, B: 0, C: 0 })); ALL.forEach((c) => { if (c.year && ym[c.year]) ym[c.year][c.grade]++; });
  const ymax = Math.max(1, ...years.map((y) => ym[y].A + ym[y].B + ym[y].C));
  const cn = {}; ALL.forEach((c) => (cn[c.COUNTRY] = (cn[c.COUNTRY] || 0) + 1));
  const link = (arr, patchFn) => arr.map(([l, v, key]) => `<button class="bar-row bar-btn" data-p='${esc(JSON.stringify(patchFn(key)))}'><div class="bar-l">${esc(l)}</div><div class="bar-t"><div class="bar-f" style="width:${(v / Math.max(1, arr[0][1])) * 100}%"></div></div><div class="bar-n">${fmt(v)} <small>${pct(v, n)}%</small></div></button>`).join("");
  const tops = (p) => tagCounts(ALL, p).slice(0, 8).map(([c, v]) => [tagLabel(c), v, c]);
  const keyFields = [["IMMEDIATE_CAUSE", "직접원인"], ["ROOT_CAUSE", "근본원인"], ["CORRECTIVE_ACTION", "시정조치"], ["LESSON_LEARNED", "교훈"], ["SOURCE_URL", "출처 링크"]];
  const fill = (g, k) => { const cs = ALL.filter((c) => c.grade === g); return pct(cs.filter((c) => c[k]).length, cs.length); };
  $("dash-root").innerHTML = `
    <div class="dash-kpis"><div class="kpi"><b>${fmt(n)}</b><span>전체 사고사례</span></div>${GRADES.map((g) => `<button class="kpi kpi-${g}" data-p='${JSON.stringify({ grade: g })}'><b>${fmt(gc[g])}</b><span>신뢰도 ${g} · ${GRADE[g].short} (${pct(gc[g], n)}%)</span></button>`).join("")}<button class="kpi" data-p='${JSON.stringify({ region: "국내" })}'><b>${fmt(dom)}</b><span>국내 (${pct(dom, n)}%)</span></button><button class="kpi" data-p='${JSON.stringify({ region: "해외" })}'><b>${fmt(n - dom)}</b><span>해외 (${pct(n - dom, n)}%)</span></button></div>
    <div class="dash-grid">
      <section class="dsec"><h3>신뢰도 구성</h3><div class="donut-wrap"><div class="donut" style="background:${donut}"><div class="donut-in">${fmt(n)}</div></div><div class="legend">${GRADES.map((g) => `<div>${gradeBadge(g)} ${GRADE[g].short} <b>${fmt(gc[g])}</b></div>`).join("")}</div></div><p class="hint-text">신뢰도 C이 ${pct(gc.C, n)}%로 대부분이라, 원인·대책 정보가 풍부한 A/B는 ${fmt(gc.A + gc.B)}건입니다.</p></section>
      <section class="dsec wide"><h3>연도별 건수 (신뢰도별 누적)</h3><div class="ybars">${years.map((y) => { const v = ym[y], t = v.A + v.B + v.C; return `<button class="ybar" data-p='${JSON.stringify({ yearFrom: y, yearTo: y })}' title="${y}년 ${fmt(t)}건"><div class="ycol" style="height:${(t / ymax) * 100}%"><i class="yc-A" style="flex:${v.A}"></i><i class="yc-B" style="flex:${v.B}"></i><i class="yc-C" style="flex:${v.C}"></i></div><span>${String(y).slice(2)}</span></button>`; }).join("")}</div><p class="hint-text">막대를 누르면 해당 연도 사례를 검색합니다. (사고일이 없는 ${fmt(ALL.filter((c) => !c.year).length)}건은 제외)</p></section>
      <section class="dsec"><h3>국가별</h3>${link(Object.entries(cn).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => [countryName(k), v, k]), (k) => ({ country: k, region: k === "대한민국" ? "국내" : "해외" }))}</section>
      <section class="dsec"><h3>사고유형 상위</h3>${link(tops("AT"), (k) => ({ tags: [k] }))}</section>
      <section class="dsec"><h3>설비 상위</h3>${link(tops("EQ"), (k) => ({ tags: [k] }))}</section>
      <section class="dsec"><h3>작업유형 상위</h3>${link(tops("WK"), (k) => ({ tags: [k] }))}</section>
      <section class="dsec wide"><h3>신뢰도별 정보 충실도 <small>(항목이 채워진 비율)</small></h3><table class="pp-tbl"><thead><tr><th>항목</th>신뢰도 ${GRADES.map((g) => `<th>${g}</th>`).join("")}</tr></thead><tbody>${keyFields.map(([k, l]) => `<tr><th>${l}</th>${GRADES.map((g) => { const v = fill(g, k); return `<td><div class="fillbar"><i style="width:${v}%"></i></div> ${v}%</td>`; }).join("")}</tr>`).join("")}</tbody></table><p class="hint-text">신뢰도이 낮을수록 원인·대책이 비어 있어, 예방 활동에는 A/B 사례를 우선 활용하는 것이 좋습니다.</p></section>
    </div>`;
  $("dash-root").querySelectorAll("[data-p]").forEach((b) => b.addEventListener("click", () => goSearch(JSON.parse(b.dataset.p), "대시보드에서 선택")));
};

// ---------------------------------------------------------------------
// 6) 관리 (관리자 전용): 회원 승인 · 신뢰도 관리 · 사례 등록 · 변경분/기록 내보내기
// ---------------------------------------------------------------------
const AD = { tab: "members", g: "", q: "" };
window.renderAdmin = function () {
  const ok = window.AUTH && (AUTH.isAdmin() || (AUTH.canEdit && AUTH.canEdit() && (AD.tab === "intake" || AD.tab === "news")));
  $("admin-lock").style.display = ok ? "none" : "block"; $("admin-main").style.display = ok ? "block" : "none";
  if (!$("admin-lock").dataset.b) { $("admin-lock").dataset.b = 1; $("btn-admin-login").addEventListener("click", () => AUTH.promptAdminLogin()); document.querySelectorAll("#admin-tabs .gtab").forEach((b) => b.addEventListener("click", () => { AD.tab = b.dataset.t; window.renderAdmin(); })); }
  if (!ok) return;
  document.querySelectorAll("#admin-tabs .gtab").forEach((b) => b.classList.toggle("on", b.dataset.t === AD.tab));
  ["members", "grades", "add", "intake", "news", "export"].forEach((t) => ($("ad-" + t).style.display = t === AD.tab ? "block" : "none"));
  if (AD.tab === "intake" || AD.tab === "news") return window.renderAdminBoard(AD.tab);
  if (AD.tab === "members") AUTH.renderMembersPanel();
  else if (AD.tab === "grades") adGrades(); else if (AD.tab === "add") adAdd(); else adExport();
};
function completeness(c) { return ["IMMEDIATE_CAUSE", "CORRECTIVE_ACTION", "SOURCE_URL"].filter((k) => c[k]).length; }
function adGrades() {
  const gc = gradeCounts(ALL);
  const matches = ALL.filter((c) => (!AD.g || c.grade === AD.g) && (!AD.q || (c.id + " " + (c.ACCIDENT_SUMMARY || "")).includes(AD.q)));
  const show = matches.slice(0, 30);
  $("ad-grades").innerHTML = `<div class="risk-tiles">${GRADES.map((g) => `<div class="rtile rt-${g}"><b>신뢰도 ${g} ${fmt(gc[g])}건</b><span>${GRADE[g].desc}</span></div>`).join("")}</div>
    <div class="ad-filter"><select id="ag-g"><option value="">전체 신뢰도</option>${GRADES.map((g) => `<option value="${g}" ${AD.g === g ? "selected" : ""}>신뢰도 ${g}</option>`).join("")}</select><input id="ag-q" placeholder="ID 또는 개요 검색" value="${esc(AD.q)}"><span class="hint-text">${fmt(matches.length)}건 중 ${show.length}건 표시</span>
      <span class="ad-bulk">표시 결과 전체를 <select id="ag-bulk">${GRADES.map((g) => `<option>${g}</option>`).join("")}</select>신뢰도으로 <button class="btn" id="ag-bulk-go">일괄 변경</button></span></div>
    <table class="pp-tbl"><thead><tr><th>ID</th><th>개요</th><th>근거 충족<br><small>원인·조치·출처</small></th><th>현재</th><th>변경</th><th>사유</th><th></th></tr></thead><tbody>${show.map((c) => `<tr><td>${esc(c.id)}</td><td>${esc(cut(c.ACCIDENT_SUMMARY, 70))}</td><td>${completeness(c)}/3</td><td>${gradeBadge(c.grade)}</td><td><select data-ng="${esc(c.id)}">${GRADES.map((g) => `<option ${g === c.grade ? "selected" : ""}>${g}</option>`).join("")}</select></td><td><input data-rs="${esc(c.id)}" placeholder="변경 사유"></td><td><button class="btn" data-ap="${esc(c.id)}">적용</button></td></tr>`).join("")}</tbody></table>
    <p class="hint-text">신뢰도 A은 상세조사보고서 등 근거가 있어야 합니다. 근거 충족이 낮은 사례를 A로 올릴 때는 사유를 꼭 적어 주세요. 변경은 이 브라우저에 저장되며, 다른 PC에 적용하려면 “내보내기” 탭의 변경분 파일을 사이트 폴더에 덮어쓰세요.</p>
    <h3 style="margin-top:18px">최근 변경 이력</h3><table class="pp-tbl"><thead><tr><th>시각</th><th>ID</th><th>변경</th><th>사유</th><th>처리자</th></tr></thead><tbody>${OVR.log.slice(-15).reverse().map((l) => `<tr><td>${esc(l.t)}</td><td>${esc(l.id)}</td><td>${esc(l.from)} → ${esc(l.to)}</td><td>${esc(l.reason || "")}</td><td>${esc(l.by || "")}</td></tr>`).join("") || `<tr><td colspan="5" class="hint-text">변경 이력이 없습니다.</td></tr>`}</tbody></table>`;
  $("ag-g").addEventListener("change", (e) => { AD.g = e.target.value; adGrades(); });
  $("ag-q").addEventListener("change", (e) => { AD.q = e.target.value.trim(); adGrades(); });
  const apply = (id, to, reason) => { const c = BYID.get(id); if (!c || c.grade === to) return; const ts = new Date().toLocaleString("ko-KR"); OVR.grade[id] = { grade: to, reason, by: AUTH.getUser ? AUTH.getUser() : "", at: ts }; OVR.log.push({ t: ts, id, from: c.grade, to, reason, by: AUTH.getUser ? AUTH.getUser() : "" }); c.grade = to; };
  $("ad-grades").querySelectorAll("[data-ap]").forEach((b) => b.addEventListener("click", () => { const id = b.dataset.ap; apply(id, $("ad-grades").querySelector(`[data-ng="${id}"]`).value, $("ad-grades").querySelector(`[data-rs="${id}"]`).value); saveOvr(); computeResults(); adGrades(); }));
  $("ag-bulk-go").addEventListener("click", () => { const to = $("ag-bulk").value; if (!matches.length) return; if (!confirm(`현재 조건의 ${fmt(matches.length)}건을 모두 신뢰도 ${to}로 변경합니다. 계속할까요?`)) return; const reason = prompt("변경 사유를 입력해 주세요.", "") || ""; matches.forEach((c) => apply(c.id, to, reason)); saveOvr(); computeResults(); adGrades(); });
}
function adAdd() {
  const opt = (p) => tagCounts(ALL, p).map(([c]) => `<option value="${c}">${esc(tagLabel(c))}</option>`).join("");
  $("ad-add").innerHTML = `<form id="add-form" class="reg-form">
    <div class="reg-row r4"><div><label>자료 신뢰도</label><select id="n-grade"><option value="C">C — 요약형</option><option value="B">B — 중간</option><option value="A">A — 상세조사(고신뢰)</option></select></div>
    <div><label>국가</label><input id="n-country" value="대한민국"></div>
    <div><label>사고일 (YYYY-MM-DD)</label><input id="n-date" placeholder="2026-11-20"></div>
    <div><label>사고유형(자유 입력)</label><input id="n-type" placeholder="예: 누출·방출"></div></div>
    <div class="reg-row r4"><div><label>설비 분류</label><select id="n-eq" multiple size="4">${opt("EQ")}</select></div>
    <div><label>사고유형 분류</label><select id="n-at" multiple size="4">${opt("AT")}</select></div>
    <div><label>작업유형 분류</label><select id="n-wk" multiple size="4">${opt("WK")}</select></div>
    <div><label>허가유형 분류</label><select id="n-ptw" multiple size="4">${opt("PTW")}</select></div></div>
    <div class="reg-row r1"><div><label>사고개요 (필수)</label><textarea id="n-sum" rows="3" required></textarea></div></div>
    <div class="reg-row r3"><div><label>직접원인</label><textarea id="n-cause" rows="3"></textarea></div><div><label>시정조치</label><textarea id="n-act" rows="3"></textarea></div><div><label>교훈</label><textarea id="n-les" rows="3"></textarea></div></div>
    <div class="reg-row r2"><div><label>출처 문서</label><input id="n-doc"></div><div><label>출처 링크</label><input id="n-url"></div></div>
    <div id="n-msg" class="auth-msg" style="display:none"></div><button class="btn btn-primary" type="submit">사례 등록</button></form>`;
  $("add-form").addEventListener("submit", (e) => {
    e.preventDefault(); const sel = (id) => [...$(id).selectedOptions].map((o) => o.value);
    const date = $("n-date").value.trim(), ymd = date.replace(/\D/g, "").padEnd(8, "0").slice(0, 8);
    const o = { ACCIDENT_ID: String(ALL.length + 1).padStart(5, "0") + "-" + ($("n-country").value.trim() === "대한민국" ? "KR" : "XX") + "-" + ymd + "-USER", SOURCE_TYPE: "관리자 등록", SOURCE_GROUP: "관리자 등록", SOURCE_DOCUMENT: $("n-doc").value.trim() || "관리자 등록", SOURCE_URL: $("n-url").value.trim() || null, COUNTRY: $("n-country").value.trim() || "대한민국", ACCIDENT_DATE: date || null, ACCIDENT_TYPE: $("n-type").value.trim() || null, ACCIDENT_SUMMARY: $("n-sum").value.trim(), WHAT: $("n-sum").value.trim(), IMMEDIATE_CAUSE: $("n-cause").value.trim() || null, CORRECTIVE_ACTION: $("n-act").value.trim() || null, LESSON_LEARNED: $("n-les").value.trim() || null, DATA_CONFIDENCE: $("n-grade").value, TAGS: [...sel("n-eq"), ...sel("n-at"), ...sel("n-wk"), ...sel("n-ptw")].join(";") || null };
    OVR.added.push(o); const c = enrich(Object.assign({}, o)); ALL.push(c); BYID.set(c.id, c); saveOvr(); computeResults();
    const m = $("n-msg"); m.style.display = "block"; m.textContent = `${o.ACCIDENT_ID} 를 신뢰도 ${o.DATA_CONFIDENCE}로 등록했습니다. (이 브라우저에 저장 — 다른 PC 적용은 내보내기 탭 참고)`; $("add-form").reset();
  });
}
function adExport() {
  $("ad-export").innerHTML = `<div class="dsec"><h3>확장 DB 내보내기 (게시판·후보·문서·연결·상향신청)</h3><p>게시물 ${fmt(DBX.list("posts").length)} · 후보 회차 ${fmt(DBX.list("intake").length)} · 문서 ${fmt(DBX.list("docs").length)} · 연결 수정 ${fmt(DBX.list("links").length)} · 상향신청 ${fmt(DBX.list("upgrades").length)} · 감사로그 ${fmt(DBX.list("audit").length)}</p><button class="btn btn-primary" id="ex-data">archive_data.js 내보내기</button><p class="hint-text">내보낸 파일을 사이트 폴더의 archive_data.js 에 덮어쓰면 모든 PC에 같은 데이터가 보입니다. 문서 원문 파일은 각 브라우저의 문서 보관함(IndexedDB)에 있으므로 별도 보관하세요(서버 이관 시 파일 저장소로 이동).</p></div><div class="dsec"><h3>감사 로그 (최근 30건)</h3><table class="pp-tbl"><thead><tr><th>시각</th><th>작업</th><th>대상</th><th>내용</th><th>처리자</th></tr></thead><tbody>${DBX.list("audit").sort((x, y) => y.t.localeCompare(x.t)).slice(0, 30).map((l) => `<tr><td>${esc(l.t)}</td><td>${esc(l.act)}</td><td>${esc(l.col)} ${esc(l.ref)}</td><td>${esc(l.note)}</td><td>${esc(l.by)}</td></tr>`).join("") || `<tr><td colspan="5" class="empty">기록 없음</td></tr>`}</tbody></table></div>`;
  $("ad-export").innerHTML += `<div class="dsec"><h3>변경분 내보내기</h3><p>신뢰도 변경 ${fmt(Object.keys(OVR.grade).length)}건 · 신규 등록 ${fmt(OVR.added.length)}건 · 변경 이력 ${fmt(OVR.log.length)}건</p><button class="btn btn-primary" id="ex-ovr">data_overrides.js 내보내기</button><p class="hint-text">내보낸 파일을 사이트 폴더의 data_overrides.js 에 덮어쓰면 모든 PC에 같은 변경이 적용됩니다. (본 DB 파일 data.js 는 변경하지 않습니다)</p></div>
    <div class="dsec"><h3>접속 기록</h3><button class="btn" id="ex-log">접속 기록(CSV) 내보내기</button><p class="hint-text">로그인·인증실패·승인·권한변경·화면이동 기록 (이 브라우저 탭 기준)</p></div>
    <div class="dsec"><h3>신뢰도 기준 안내</h3><p>A = 사고조사보고서 등 상세조사자료 기반(고신뢰) · B = 중간 수준 · C = 요약형(SIF 등) 자료, 원인·대책 정보 제한적. (원본 컬럼설명서 DATA_CONFIDENCE 정의)</p></div>`;
  $("ex-data").addEventListener("click", () => DBX.saveText("archive_data.js", DBX.exportJs()));
  $("ex-ovr").addEventListener("click", () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["// 사고사례 Archive 변경분 (관리자 내보내기)\nwindow.ARCHIVE_OVERRIDES = " + JSON.stringify(OVR, null, 1) + ";\n"], { type: "text/javascript;charset=utf-8" })); a.download = "data_overrides.js"; document.body.appendChild(a); a.click(); a.remove(); });
  $("ex-log").addEventListener("click", () => AUTH.exportLog());
}
