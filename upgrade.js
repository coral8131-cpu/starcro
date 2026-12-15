// =====================================================================
// upgrade.js — 신뢰도 상향 관리 (B·C → A)  : "무엇을 보강해야 A가 되는지" 기준 · 보강 입력 · 관리자 승인
// 신청: 편집자 이상 / 승인·반려: 관리자 / 승인되면 보강 내용이 사례에 반영되고 신뢰도이 바뀝니다.
// =====================================================================
"use strict";
// ---- 신뢰도 기준표 (항목 모두 충족해야 해당 신뢰도 신청 가능) ----
const UP_RULES = {
  B: [
    { id: "story", label: "사고 경위(무엇을·어떻게)", keys: ["WHAT", "HOW"], any: true, hint: "사고가 어떻게 진행됐는지 2~3문장으로 (사고개요 복사 금지, 경과 중심)" },
    { id: "impact", label: "피해·영향", keys: ["IMPACT"], hint: "사망·부상 인원, 설비·환경 피해 등" },
    { id: "cause", label: "직접원인", keys: ["IMMEDIATE_CAUSE"], hint: "사고를 직접 일으킨 물리적·행동적 원인" },
    { id: "action", label: "시정조치(또는 대책)", keys: ["CORRECTIVE_ACTION", "ENGINEERING_CONTROL", "ADMINISTRATIVE_CONTROL", "PREVENTIVE_ACTION"], any: true, hint: "재발방지를 위해 조사기관·사업자가 취한/권고한 조치" }
  ],
  A: [
    { id: "story", label: "6하원칙 경위 (5개 중 4개 이상)", keys: ["WHO", "WHEN_DETAIL", "WHERE_DETAIL", "WHAT", "HOW"], min: 4, hint: "누가·언제·어디서·무엇을·어떻게 — 조사보고서 근거로 작성" },
    { id: "impact", label: "피해·영향", keys: ["IMPACT"], hint: "사망·부상·재산·환경 피해를 수치로" },
    { id: "cause", label: "직접원인", keys: ["IMMEDIATE_CAUSE"], hint: "직접 원인 (조사 결과 기준)" },
    { id: "root", label: "근본원인", keys: ["ROOT_CAUSE"], hint: "관리체계·조직 요인까지 (예: 절차 미비, 변경관리 누락, 감독 소홀)" },
    { id: "action", label: "시정·예방조치", keys: ["CORRECTIVE_ACTION", "PREVENTIVE_ACTION"], any: true, hint: "재발방지 대책(공학적·관리적) — 누가 무엇을 하는지" },
    { id: "lesson", label: "교훈", keys: ["LESSON_LEARNED"], hint: "우리 사업장에 주는 시사점 1~2문장" },
    { id: "srcdoc", label: "공식 근거 문서(조사보고서 등)", keys: ["SOURCE_DOCUMENT"], hint: "조사기관·보고서명 (예: CSB Final Report, KOSHA 재해조사의견서)" },
    { id: "srcurl", label: "출처 링크", keys: ["SOURCE_URL"], hint: "근거 문서 URL" },
    { id: "tags", label: "분류 태그 (사고유형 + 설비 또는 작업)", tags: true, hint: "아래 ‘분류 태그’에서 사고유형과 설비/작업유형을 지정" }
  ]
};
const UP = { tab: "cand", from: "", to: "A", q: "", region: "", maxMiss: "", page: 1, sel: null };
const hasV = (v) => v != null && String(v).trim().length > 1;
function evalRule(c, to, patch) {
  const val = (k) => (patch && patch[k] != null ? patch[k] : c[k]);
  const res = UP_RULES[to].map((r) => {
    let ok;
    if (r.tags) { const t = (patch && patch.TAGS != null ? String(patch.TAGS).split(";") : c.tags); ok = t.some((x) => x.startsWith("AT_")) && t.some((x) => x.startsWith("EQ_") || x.startsWith("WK_")); }
    else { const n = r.keys.filter((k) => hasV(val(k))).length; ok = r.min ? n >= r.min : r.any ? n >= 1 : n === r.keys.length; }
    return Object.assign({ ok }, r);
  });
  return { items: res, miss: res.filter((x) => !x.ok), done: res.filter((x) => x.ok).length, total: res.length, pct: Math.round(res.filter((x) => x.ok).length / res.length * 100) };
}
const upList = () => DBX.list("upgrades").sort((a, b) => (b.at || "").localeCompare(a.at || ""));

function applyUpgrade(u, byWho) {
  const c = BYID.get(u.caseId); if (!c) return false;
  const ts = new Date().toLocaleString("ko-KR");
  OVR.enrich = OVR.enrich || {};
  const prev = OVR.enrich[c.id] || {};
  const patch = Object.assign({}, prev, u.fields || {}); OVR.enrich[c.id] = patch;
  Object.assign(c, u.fields || {});
  if (u.fields && u.fields.TAGS != null) { c.TAGS = u.fields.TAGS; c.tags = c.TAGS.split(";").filter(Boolean); c.tagSet = new Set(c.tags); c._dh = null; }
  const from = c.grade; OVR.grade[c.id] = { grade: u.to, reason: "상향 승인 " + u.id + (u.note ? " — " + u.note : ""), by: byWho, at: ts };
  OVR.log.push({ t: ts, id: c.id, from, to: u.to, reason: "신뢰도 상향 승인(" + u.id + ")", by: byWho });
  c.grade = u.to; saveOvr(); return true;
}

window.renderUpgrade = function () {
  const root = $("upgrade-root"); if (!root) return;
  const pend = upList().filter((u) => u.status === "대기");
  const gc = gradeCounts(ALL);
  const near = ALL.filter((c) => c.grade !== "A" && evalRule(c, "A").miss.length <= 2).length;
  const ok = upList().filter((u) => u.status === "승인").length;
  root.innerHTML = `<p class="page-desc">신뢰도 B·C 사례에 <b>어떤 내용을 보강하면 신뢰도 A이 되는지</b> 확인하고, 보강 내용을 입력해 상향을 신청합니다. <b>관리자가 승인해야</b> 신뢰도이 바뀝니다.</p>
  <div class="risk-tiles"><div class="rtile rt-B"><b>B ${fmt(gc.B)} · C ${fmt(gc.C)}</b><span>상향 대상 사례</span></div><div class="rtile"><b>${fmt(near)}건</b><span>A까지 2개 항목 이하 남음</span></div><div class="rtile rt-C"><b>${fmt(pend.length)}건</b><span>승인 대기</span></div><div class="rtile rt-A"><b>${fmt(ok)}건</b><span>상향 승인 누계 · 전체 ${fmt(ALL.length)}건</span></div></div>
  <details class="fold-card" open><summary class="fold-summary">신뢰도 A 기준 (9개 항목 모두 충족) <span class="hint-text">신뢰도 B은 아래 4개 항목</span></summary><div class="card"><div class="up-rules"><div><b>신뢰도 A</b><ol>${UP_RULES.A.map((r) => `<li><b>${esc(r.label)}</b> — ${esc(r.hint)}</li>`).join("")}</ol></div><div><b>신뢰도 B</b><ol>${UP_RULES.B.map((r) => `<li><b>${esc(r.label)}</b> — ${esc(r.hint)}</li>`).join("")}</ol></div></div><p class="hint-text">기준은 컬럼설명서의 DATA_CONFIDENCE 정의(A=상세조사자료 기반·고신뢰)를 근거로 한 운영안입니다. 항목을 바꾸려면 <code>upgrade.js</code> 상단 UP_RULES 를 수정하세요.</p></div></details>
  <div class="grade-tabs"><button class="gtab ${UP.tab === "cand" ? "on" : ""}" data-t="cand"><b>상향 후보</b><span>보강할 항목 확인·신청</span></button><button class="gtab ${UP.tab === "queue" ? "on" : ""}" data-t="queue"><b>승인 대기 <em>${pend.length}</em></b><span>${isAdm() ? "관리자 승인·반려" : "관리자 승인 필요"}</span></button><button class="gtab ${UP.tab === "hist" ? "on" : ""}" data-t="hist"><b>처리 이력</b><span>승인·반려 기록</span></button></div>
  <div id="up-body"></div>`;
  root.querySelectorAll(".grade-tabs .gtab").forEach((b) => b.addEventListener("click", () => { UP.tab = b.dataset.t; UP.sel = null; window.renderUpgrade(); }));
  if (UP.tab === "cand") upCand($("up-body")); else if (UP.tab === "queue") upQueue($("up-body"), pend); else upHist($("up-body"));
};

function upCand(body) {
  if (UP.sel) return upEditor(body, BYID.get(UP.sel));
  const q = UP.q.trim();
  let rows = ALL.filter((c) => c.grade !== "A" && (!UP.from || c.grade === UP.from) && (!UP.region || c.region === UP.region) && (!q || (c.id + " " + (c.ACCIDENT_SUMMARY || "")).includes(q)));
  const pendIds = new Set(upList().filter((u) => u.status === "대기").map((u) => u.caseId));
  rows = rows.map((c) => ({ c, e: evalRule(c, UP.to) })).filter((x) => UP.maxMiss === "" || x.e.miss.length <= +UP.maxMiss).sort((a, b) => a.e.miss.length - b.e.miss.length || (a.c.grade < b.c.grade ? -1 : 1));
  const per = 25, pages = Math.max(1, Math.ceil(rows.length / per)); UP.page = Math.min(UP.page, pages);
  body.innerHTML = `<div class="card"><div class="ad-filter"><select id="uf-from"><option value="">B+C 전체</option><option ${UP.from === "B" ? "selected" : ""}>B</option><option ${UP.from === "C" ? "selected" : ""}>C</option></select><select id="uf-to"><option value="A" ${UP.to === "A" ? "selected" : ""}>목표 A</option><option value="B" ${UP.to === "B" ? "selected" : ""}>목표 B</option></select><select id="uf-reg"><option value="">국내+해외</option><option ${UP.region === "국내" ? "selected" : ""}>국내</option><option ${UP.region === "해외" ? "selected" : ""}>해외</option></select><select id="uf-miss"><option value="">부족 항목 전체</option>${[1, 2, 3, 4].map((n) => `<option value="${n}" ${String(UP.maxMiss) === String(n) ? "selected" : ""}>부족 ${n}개 이하</option>`).join("")}</select><input id="uf-q" placeholder="ID·개요 검색" value="${esc(UP.q)}"></div>
  <div class="hint-text" style="margin:6px 0">${fmt(rows.length)}건 · 목표 신뢰도까지 <b>부족한 항목이 적은 순</b>으로 정렬했습니다. 행을 눌러 보강 내용을 입력하세요.</div>
  <div class="tbl-wrap"><table class="pp-tbl"><thead><tr><th>ID</th><th>현재</th><th>개요</th><th style="width:130px">신뢰도 ${UP.to} 충족도</th><th>보강해야 할 항목</th></tr></thead><tbody>${rows.slice((UP.page - 1) * per, UP.page * per).map(({ c, e }) => `<tr class="row-click" data-id="${esc(c.id)}"><td><small>${esc(c.id)}</small>${pendIds.has(c.id) ? ' <span class="st st-dup">대기중</span>' : ""}</td><td>${gradeBadge(c.grade)}</td><td>${esc(cut(c.ACCIDENT_SUMMARY, 60))}</td><td><div class="fillbar"><i style="width:${e.pct}%"></i></div><small>${e.done}/${e.total} (${e.pct}%)</small></td><td>${e.miss.map((m) => `<span class="tg tg-AT">${esc(m.label.replace(/ \(.*\)/, ""))}</span>`).join(" ") || '<span class="k-reg">충족 — 신청 가능</span>'}</td></tr>`).join("") || `<tr><td colspan="5" class="empty">조건에 맞는 사례가 없습니다.</td></tr>`}</tbody></table></div>
  <div class="pages">${Array.from({ length: Math.min(pages, 12) }, (_, i) => `<button class="btn ${i + 1 === UP.page ? "btn-primary" : ""}" data-p="${i + 1}">${i + 1}</button>`).join("")}${pages > 12 ? "…" : ""}</div></div>`;
  const rr = () => { UP.page = 1; upCand(body); };
  $("uf-from").addEventListener("change", (e) => { UP.from = e.target.value; rr(); }); $("uf-to").addEventListener("change", (e) => { UP.to = e.target.value; rr(); }); $("uf-reg").addEventListener("change", (e) => { UP.region = e.target.value; rr(); }); $("uf-miss").addEventListener("change", (e) => { UP.maxMiss = e.target.value; rr(); });
  $("uf-q").addEventListener("input", (e) => { UP.q = e.target.value; clearTimeout(UP.t); UP.t = setTimeout(() => { rr(); const i = $("uf-q"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 300); });
  body.querySelectorAll(".row-click").forEach((r) => r.addEventListener("click", () => { UP.sel = r.dataset.id; upCand(body); window.scrollTo(0, 0); }));
  body.querySelectorAll("[data-p]").forEach((b) => b.addEventListener("click", () => { UP.page = +b.dataset.p; upCand(body); }));
}

function upEditor(body, c) {
  if (!c) { UP.sel = null; return upCand(body); }
  const target = UP.to, rules = UP_RULES[target], e0 = evalRule(c, target), canEdit = canEd();
  const keysAll = [...new Set(rules.flatMap((r) => r.keys || []))];
  const pend = upList().find((u) => u.status === "대기" && u.caseId === c.id);
  const fld = (k) => { const v = c[k] || ""; return `<div class="up-f ${hasV(v) ? "" : "up-miss"}"><label>${esc(FL[k] || k)}${hasV(v) ? "" : " <em>(비어 있음)</em>"}</label><textarea data-k="${k}" rows="${hasV(v) ? 2 : 3}" ${canEdit ? "" : "disabled"}>${esc(v)}</textarea></div>`; };
  body.innerHTML = `<div class="btn-row"><button class="btn" id="ue-back">← 목록</button><a class="btn" href="#/case/${encodeURIComponent(c.id)}" target="_blank">사례 상세 보기</a></div>
  <div class="card"><div class="dt-head">${gradeBadge(c.grade)}<span class="case-id">${esc(c.id)}</span><span class="case-meta">→ 목표</span><select id="ue-to"><option ${target === "A" ? "selected" : ""}>A</option><option ${target === "B" ? "selected" : ""}>B</option></select></div><p>${esc(c.ACCIDENT_SUMMARY)}</p>
  ${pend ? `<div class="notice-box">이미 승인 대기 중인 신청(${esc(pend.id)})이 있습니다. 관리자 처리 후 다시 신청할 수 있습니다.</div>` : ""}
  <div id="ue-prog"></div></div>
  <div class="card"><h3>보강 입력</h3><p class="hint-text">비어 있는 항목(붉은 테두리)을 채우면 충족도가 올라갑니다. 근거가 되는 조사보고서·공식 자료에서 확인한 내용만 입력하세요.</p>
  ${keysAll.map(fld).join("")}
  ${rules.some((r) => r.tags) ? `<h4>분류 태그</h4><div id="ue-tags">${tagPicker(c.tags)}</div>` : ""}
  <label>신청 사유·근거 요약 (필수)</label><textarea id="ue-note" rows="2" placeholder="예: CSB Final Report(2024) 3.2절 기준으로 근본원인·권고 반영" ${canEdit ? "" : "disabled"}></textarea>
  <div class="btn-row">${canEdit && !pend ? `<button class="btn btn-primary" id="ue-submit">상향 신청</button>` : ""}${isAdm() && !pend ? `<button class="btn" id="ue-now">신청 + 즉시 승인(관리자)</button>` : ""}</div><div id="ue-msg" class="auth-msg" style="display:none"></div>${canEdit ? "" : '<p class="hint-text">편집자 이상만 신청할 수 있습니다.</p>'}</div>`;
  const collect = () => { const f = {}; body.querySelectorAll("textarea[data-k]").forEach((t) => { const v = t.value.trim(); if (v !== String(c[t.dataset.k] || "").trim()) f[t.dataset.k] = v; }); const tg = [...body.querySelectorAll("#ue-tags input:checked")].map((i) => i.value); if ($("ue-tags") && tg.join(";") !== c.tags.join(";")) f.TAGS = tg.join(";"); return f; };
  const prog = () => { const e = evalRule(c, UP.to, collect()); $("ue-prog").innerHTML = `<div class="fillbar"><i style="width:${e.pct}%"></i></div><b>신뢰도 ${UP.to} 충족도 ${e.done}/${e.total} (${e.pct}%)</b> ${e.miss.length ? "— 남은 항목: " + e.miss.map((m) => `<span class="tg tg-AT" title="${esc(m.hint)}">${esc(m.label)}</span>`).join(" ") : '<span class="k-reg">모든 항목 충족 — 신청할 수 있습니다</span>'}`; return e; };
  prog(); body.addEventListener("input", prog); body.addEventListener("change", prog);
  $("ue-back").addEventListener("click", () => { UP.sel = null; upCand(body); });
  $("ue-to").addEventListener("change", (ev) => { UP.to = ev.target.value; upEditor(body, c); });
  const msg = (t) => { const m = $("ue-msg"); m.style.display = "block"; m.textContent = t; };
  const submit = (now) => {
    const f = collect(), e = evalRule(c, UP.to, f), note = $("ue-note").value.trim();
    if (e.miss.length) return msg(`신뢰도 ${UP.to} 기준을 아직 충족하지 못했습니다 — ${e.miss.map((m) => m.label).join(", ")}`);
    if (!Object.keys(f).length && c.grade === UP.to) return msg("변경 내용이 없습니다.");
    if (!note) return msg("신청 사유·근거 요약을 입력하세요.");
    const u = { id: DBX.uid("U"), caseId: c.id, from: c.grade, to: UP.to, fields: f, note, status: "대기", at: DBX.now(), by: (AUTH.getUser && AUTH.getUser()) || "" };
    if (now) { u.status = "승인"; u.decidedBy = u.by; u.decidedAt = DBX.now(); applyUpgrade(u, u.by); DBX.put("upgrades", u, "즉시 승인"); refreshHero(); toast(`${c.id} 를 신뢰도 ${u.to}으로 승인했습니다.`); }
    else { DBX.put("upgrades", u, "상향 신청"); toast("상향 신청을 접수했습니다. 관리자 승인 후 반영됩니다."); }
    UP.sel = null; window.renderUpgrade();
  };
  const s = $("ue-submit"); if (s) s.addEventListener("click", () => submit(false)); const n = $("ue-now"); if (n) n.addEventListener("click", () => submit(true));
}

function diffTable(u) {
  const c = BYID.get(u.caseId) || {};
  const rows = Object.entries(u.fields || {}).map(([k, v]) => { const was = k === "TAGS" ? (c.TAGS || "") : (c[k] || ""); return `<tr><th>${esc(k === "TAGS" ? "분류 태그" : FL[k] || k)}</th><td>${was ? esc(k === "TAGS" ? was.split(";").map(tagLabel).join(", ") : was) : '<span class="hint-text">비어 있음</span>'}</td><td><b>${esc(k === "TAGS" ? v.split(";").map(tagLabel).join(", ") : v)}</b></td></tr>`; }).join("");
  return `<table class="pp-tbl"><thead><tr><th style="width:140px">항목</th><th>변경 전</th><th>변경 후(신청)</th></tr></thead><tbody>${rows || '<tr><td colspan="3">필드 변경 없음(신뢰도만 변경)</td></tr>'}</tbody></table>`;
}
function upQueue(body, pend) {
  body.innerHTML = pend.length ? pend.map((u) => { const c = BYID.get(u.caseId); const chk = c ? evalRule(c, u.to, u.fields) : { miss: [] }; return `<div class="card"><div class="dt-head">${gradeBadge(u.from)}<span>→</span>${gradeBadge(u.to)}<a class="case-id" href="#/case/${encodeURIComponent(u.caseId)}" target="_blank">${esc(u.caseId)}</a><span class="case-meta">신청 ${esc(u.at)} · ${esc(u.by)}</span></div><p>${esc(c ? cut(c.ACCIDENT_SUMMARY, 120) : "")}</p><p><b>사유:</b> ${esc(u.note)}</p>${diffTable(u)}${chk.miss.length ? `<div class="notice-box">현재 기준 미충족: ${chk.miss.map((m) => esc(m.label)).join(", ")}</div>` : ""}${isAdm() ? `<div class="btn-row"><button class="btn btn-primary" data-ok="${esc(u.id)}">승인</button><input class="rj" data-rj="${esc(u.id)}" placeholder="반려 사유" style="max-width:260px"><button class="btn btn-danger" data-no="${esc(u.id)}">반려</button></div>` : '<p class="hint-text">관리자가 승인하면 반영됩니다.</p>'}</div>`; }).join("") : `<div class="card empty">승인 대기 중인 신청이 없습니다.</div>`;
  body.querySelectorAll("[data-ok]").forEach((b) => b.addEventListener("click", () => { const u = DBX.get("upgrades", b.dataset.ok); const c = BYID.get(u.caseId); if (!c) return; const e = evalRule(c, u.to, u.fields); if (e.miss.length && !confirm("현재 기준을 충족하지 않는 신청입니다. 그래도 승인할까요?")) return; const by = (AUTH.getUser && AUTH.getUser()) || ""; applyUpgrade(u, by); u.status = "승인"; u.decidedBy = by; u.decidedAt = DBX.now(); DBX.put("upgrades", u, "승인"); refreshHero(); toast(`${u.caseId} → 신뢰도 ${u.to} 승인 완료`); window.renderUpgrade(); }));
  body.querySelectorAll("[data-no]").forEach((b) => b.addEventListener("click", () => { const u = DBX.get("upgrades", b.dataset.no); const rj = body.querySelector(`[data-rj="${u.id}"]`).value.trim(); if (!rj) return toast("반려 사유를 입력하세요."); u.status = "반려"; u.reason = rj; u.decidedBy = (AUTH.getUser && AUTH.getUser()) || ""; u.decidedAt = DBX.now(); DBX.put("upgrades", u, "반려"); window.renderUpgrade(); }));
}
function upHist(body) {
  const rows = upList().filter((u) => u.status !== "대기");
  body.innerHTML = `<div class="card"><table class="pp-tbl"><thead><tr><th>처리일</th><th>사례</th><th>변경</th><th>결과</th><th>신청자</th><th>처리자</th><th>사유</th></tr></thead><tbody>${rows.map((u) => `<tr><td>${esc(u.decidedAt || u.at)}</td><td><a href="#/case/${encodeURIComponent(u.caseId)}">${esc(u.caseId)}</a></td><td>${esc(u.from)} → ${esc(u.to)}</td><td><span class="st st-${u.status === "승인" ? "reg" : "ex"}">${esc(u.status)}</span></td><td>${esc(u.by)}</td><td>${esc(u.decidedBy || "")}</td><td>${esc(u.status === "반려" ? u.reason : u.note)}</td></tr>`).join("") || `<tr><td colspan="7" class="empty">처리 이력이 없습니다.</td></tr>`}</tbody></table></div>`;
}
