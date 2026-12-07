// =====================================================================
// docs.js — 문서 DB(KOSHA GUIDE·법령·기술기준·산안규칙·작업표준 …) + 사고↔문서 연관 마인드맵
//  직접 연관 = 실선, 간접 연관 = 점선
// =====================================================================
"use strict";
const DOC_TYPES = [
  { k: "KOSHA GUIDE", c: "#1e7d4a" }, { k: "법령", c: "#1e4d8c" }, { k: "산안규칙", c: "#b3261e" },
  { k: "기술기준", c: "#9a6700" }, { k: "작업표준", c: "#6b3fa0" }, { k: "사내규정", c: "#0f766e" }, { k: "기타", c: "#626a7d" }
];
const DT_COLOR = Object.fromEntries(DOC_TYPES.map((t) => [t.k, t.c]));
const TAG_W = { AT: 3, WK: 3, PTW: 3, HZ: 2, EQ: 2, BR: 2, FAC: 1, HF: 1, FM: 1, CT: 1, CS: 1 };
const STRONG = ["AT", "WK", "PTW", "HZ"];

// 기본 등록(메타데이터만) — 조문 번호·원문은 업로드 후 확인 필요 (verified:false)
const SEED_DOCS = [
  { id: "D-SEED-01", type: "산안규칙", title: "산업안전보건기준에 관한 규칙 — 밀폐공간 작업 관련 조항", issuer: "고용노동부", tags: ["WK_CONFINED", "PTW_CONF", "HZ_OXY", "AT_TOXIC", "BR_GAS"], keywords: ["밀폐공간", "질식", "산소결핍", "맨홀"] },
  { id: "D-SEED-02", type: "산안규칙", title: "산업안전보건기준에 관한 규칙 — 화재·폭발 위험 작업(화기작업) 관련 조항", issuer: "고용노동부", tags: ["WK_HOT", "PTW_HOT", "AT_FIRE", "AT_EXP", "HZ_FLAM", "HZ_IGN"], keywords: ["용접", "화기", "인화성", "불티"] },
  { id: "D-SEED-03", type: "산안규칙", title: "산업안전보건기준에 관한 규칙 — 추락 위험 방지 관련 조항", issuer: "고용노동부", tags: ["AT_FALL", "WK_HEIGHT", "PTW_HEIGHT", "EQ_HEIGHT_EQUIP", "BR_FALL", "HZ_HEIGHT"], keywords: ["추락", "고소", "비계", "안전대", "개구부"] },
  { id: "D-SEED-04", type: "산안규칙", title: "산업안전보건기준에 관한 규칙 — 중량물 취급·양중기계(크레인) 관련 조항", issuer: "고용노동부", tags: ["WK_LIFT", "EQ_CRANE", "PTW_LIFT", "AT_STRUCK", "HZ_FALLING"], keywords: ["크레인", "양중", "인양", "호이스트", "낙하"] },
  { id: "D-SEED-05", type: "산안규칙", title: "산업안전보건기준에 관한 규칙 — 전기 작업 관련 조항", issuer: "고용노동부", tags: ["WK_ELEC", "PTW_ELEC", "AT_ELEC", "HZ_ELEC", "EQ_ELEC"], keywords: ["감전", "전기", "활선"] },
  { id: "D-SEED-06", type: "산안규칙", title: "산업안전보건기준에 관한 규칙 — 기계·기구 방호 및 정비 시 잠금장치(끼임) 관련 조항", issuer: "고용노동부", tags: ["AT_CAUGHT", "HZ_MOVING", "EQ_PRODMACH", "BR_ISO", "EQ_CONVEYOR"], keywords: ["끼임", "협착", "회전체", "잠금", "LOTO"] },
  { id: "D-SEED-07", type: "산안규칙", title: "산업안전보건기준에 관한 규칙 — 굴착·붕괴 위험 작업 관련 조항", issuer: "고용노동부", tags: ["WK_EXCAV", "PTW_EXC", "AT_COLLAPSE", "HZ_COLLAPSE", "EQ_HEAVY"], keywords: ["굴착", "붕괴", "토사", "흙막이"] },
  { id: "D-SEED-08", type: "법령", title: "산업안전보건법 (도급·안전보건조치·작업중지 등)", issuer: "고용노동부", tags: ["HF_CONTR", "HF_SUPV", "HF_PROC", "BR_PTW"], keywords: ["도급", "협력업체", "작업중지"] },
  { id: "D-SEED-09", type: "법령", title: "산업안전보건법 — 공정안전보고서(PSM) 제도", issuer: "고용노동부", tags: ["FAC_REFIN", "FAC_TERM", "HF_MOC", "BR_RELIEF", "AT_EXP", "AT_LEAK"], keywords: ["PSM", "공정안전", "변경관리", "MOC"] },
  { id: "D-SEED-10", type: "법령", title: "중대재해 처벌 등에 관한 법률", issuer: "법무부·고용노동부", tags: ["CS_MAJOR_DISASTER", "CS_FATALITY"], keywords: ["중대재해", "사망"] },
  { id: "D-SEED-11", type: "법령", title: "송유관 안전관리법", issuer: "산업통상자원부", tags: ["FAC_PIPE", "EQ_PIPE", "EQ_PIPE_BURIED", "WK_EXCAV", "AT_LEAK", "EQ_LDS"], keywords: ["송유관", "굴착", "매설배관", "누유"] },
  { id: "D-SEED-12", type: "법령", title: "위험물안전관리법 (옥외저장탱크 등)", issuer: "소방청", tags: ["EQ_TANK", "FAC_TERM", "HZ_FLAM", "AT_FIRE", "AT_OVERFILL"], keywords: ["위험물", "저장탱크", "옥외탱크", "유류"] }
].map((d) => Object.assign({ no: "", rev: "", clause: "", summary: "기본 등록 항목입니다. 조문·세부 기준은 원문 업로드 후 확인하세요.", rel: [], file: null, url: "", seed: true, verified: false }, d));

const DOCS_API = (function () {
  const gl = () => { // 문서 목록: 시드 + 사용자 등록
    const tb = DBX.tombs("docs"), m = new Map(SEED_DOCS.filter((d) => !tb.has(d.id)).map((d) => [d.id, d]));
    DBX.list("docs").forEach((d) => m.set(d.id, d));
    return [...m.values()];
  };
  const hayOf = (c) => c._dh || (c._dh = [c.ACCIDENT_SUMMARY, c.WHAT, c.HOW, c.WORK_ACTIVITY, c.EQUIPMENT_TYPE, c.IMMEDIATE_CAUSE, c.MATERIAL, c.ACCIDENT_TYPE].filter(Boolean).join(" ").toLowerCase());
  function score(c, d) {
    const shared = (d.tags || []).filter((t) => c.tagSet.has(t));
    let s = 0, strong = false;
    shared.forEach((t) => { const p = t.split("_")[0]; s += TAG_W[p] || 1; if (STRONG.includes(p)) strong = true; });
    const h = hayOf(c), kw = (d.keywords || []).filter((k) => k && h.includes(String(k).toLowerCase()));
    s += Math.min(kw.length, 3) * 2;
    const kind = (s >= 6 && (strong || kw.length >= 2)) ? "direct" : (s >= 2 ? "indirect" : "");
    return { s, kind, shared, kw };
  }
  const linkId = (cid, did) => "L|" + cid + "|" + did;
  function linksFor(c) {
    const out = [];
    const man = new Map(); DBX.list("links").forEach((l) => { if (l.caseId === c.id) man.set(l.docId, l); });
    gl().forEach((d) => {
      const sc = score(c, d), m = man.get(d.id);
      let kind = sc.kind, src = "auto";
      if (m) { kind = m.kind === "none" ? "" : m.kind; src = "manual"; }
      if (kind) out.push({ d, kind, src, sc, note: m && m.note || "" });
    });
    return out.sort((a, b) => (a.kind === b.kind ? b.sc.s - a.sc.s : a.kind === "direct" ? -1 : 1));
  }
  function casesFor(d, limit) {
    const r = [];
    ALL.forEach((c) => { const sc = score(c, d); if (sc.kind) r.push({ c, sc }); });
    r.sort((a, b) => (a.sc.kind === b.sc.kind ? b.sc.s - a.sc.s : a.sc.kind === "direct" ? -1 : 1) || (a.c.grade < b.c.grade ? -1 : 1));
    return { total: r.length, direct: r.filter((x) => x.sc.kind === "direct").length, top: r.slice(0, limit || 15) };
  }
  return { list: gl, score, linksFor, casesFor, linkId };
})();

// ---------------------------------------------------------------------
// 마인드맵 (SVG 트리형: 사고 → 문서유형 → 문서)
// ---------------------------------------------------------------------
const MAP_UI = { indirect: true, sel: null };
function wrapKo(s, n) { s = String(s || ""); const a = []; while (s.length > n && a.length < 1) { a.push(s.slice(0, n)); s = s.slice(n); } a.push(s.length > n ? s.slice(0, n - 1) + "…" : s); return a; }

window.renderDocMap = function (c, root) {
  if (!root) return;
  const links = DOCS_API.linksFor(c);
  const vis = links.filter((l) => MAP_UI.indirect || l.kind === "direct");
  const total = DOCS_API.list().length;
  const nD = links.filter((l) => l.kind === "direct").length, nI = links.length - nD;
  const canEdit = window.AUTH && AUTH.canEdit();
  // 레이아웃
  const ROW = 44, X0 = 120, XH = 360, XD = 560, DW = 380;
  const groups = DOC_TYPES.map((t) => ({ t, items: vis.filter((l) => l.d.type === t.k) }));
  let y = 30; groups.forEach((g) => { g.y0 = y; const n = Math.max(1, g.items.length); g.h = n * ROW; y += g.h + 14; });
  const H = Math.max(380, y + 10), cy = H / 2;
  let svg = `<svg class="docmap" viewBox="0 0 960 ${H}" role="img" aria-label="연관 문서 마인드맵" preserveAspectRatio="xMidYMin meet">`;
  const _p = c.id.split("-"), centerTxt = [_p.slice(0, 2).join("-"), _p.slice(2).join("-")];
  groups.forEach((g) => {
    const hy = g.y0 + g.h / 2, col = g.t.c, has = g.items.length > 0;
    svg += `<path d="M${X0 + 70} ${cy} C ${X0 + 160} ${cy}, ${XH - 100} ${hy}, ${XH - 62} ${hy}" fill="none" stroke="${col}" stroke-width="${has ? 3 : 1.2}" opacity="${has ? 0.9 : 0.25}"/>`;
    g.items.forEach((l, i) => {
      const ny = g.y0 + i * ROW + ROW / 2, dash = l.kind === "indirect" ? ' stroke-dasharray="7 6"' : "";
      svg += `<path d="M${XH + 62} ${hy} C ${XH + 130} ${hy}, ${XD - 70} ${ny}, ${XD} ${ny}" fill="none" stroke="${col}" stroke-width="${l.kind === "direct" ? 2.6 : 1.6}"${dash} opacity="${l.kind === "direct" ? 1 : 0.75}"/>`;
    });
  });
  svg += `<g><rect x="${X0 - 70}" y="${cy - 34}" width="140" height="68" rx="14" fill="${{ A: "#b3261e", B: "#9a6700", C: "#4a5568" }[c.grade]}"/><text x="${X0}" y="${cy - 8}" text-anchor="middle" fill="#fff" font-size="12" font-weight="700">${c.grade}등급 사고</text><text x="${X0}" y="${cy + 10}" text-anchor="middle" fill="#fff" font-size="10.5">${esc(centerTxt[0])}</text><text x="${X0}" y="${cy + 24}" text-anchor="middle" fill="#fff" font-size="10.5">${esc(centerTxt[1] || "")}</text></g>`;
  groups.forEach((g) => {
    const hy = g.y0 + g.h / 2, col = g.t.c, has = g.items.length > 0, dn = g.items.filter((l) => l.kind === "direct").length;
    svg += `<g opacity="${has ? 1 : 0.4}"><rect x="${XH - 62}" y="${hy - 17}" width="124" height="34" rx="17" fill="${has ? col : "#fff"}" stroke="${col}" stroke-width="1.5" ${has ? "" : 'stroke-dasharray="4 3"'}/><text x="${XH}" y="${hy + (has ? -1 : 4)}" text-anchor="middle" fill="${has ? "#fff" : col}" font-size="11.5" font-weight="700">${esc(g.t.k)}</text>${has ? `<text x="${XH}" y="${hy + 11}" text-anchor="middle" fill="#fff" font-size="9.5">직접 ${dn} · 간접 ${g.items.length - dn}</text>` : ""}</g>`;
    if (!has) svg += `<text x="${XD}" y="${hy + 4}" fill="#8a93a6" font-size="11">연결된 문서 없음 — 문서 DB 에 업로드·등록하면 자동 연결됩니다</text>`;
    g.items.forEach((l, i) => {
      const ny = g.y0 + i * ROW + ROW / 2, t = wrapKo(l.d.title, 36), on = MAP_UI.sel === l.d.id;
      svg += `<g class="dm-node" data-doc="${esc(l.d.id)}" tabindex="0" role="button" aria-label="${esc(l.d.title)}"><rect x="${XD}" y="${ny - 19}" width="${DW}" height="38" rx="8" fill="${on ? "#eaf1fb" : "#fff"}" stroke="${g.t.c}" stroke-width="${on ? 2.4 : 1.3}"${l.kind === "indirect" ? ' stroke-dasharray="5 4"' : ""}/><rect x="${XD}" y="${ny - 19}" width="5" height="38" rx="2" fill="${g.t.c}"/><text x="${XD + 13}" y="${ny - 3}" font-size="11.5" font-weight="600" fill="#171b26">${esc(t[0])}</text><text x="${XD + 13}" y="${ny + 11}" font-size="10" fill="#626a7d">${esc(t[1] || "")}</text><text x="${XD + DW - 8}" y="${ny - 5}" text-anchor="end" font-size="10" font-weight="700" fill="${l.kind === "direct" ? g.t.c : "#8a93a6"}">${l.kind === "direct" ? "직접" : "간접"}${l.src === "manual" ? " ✎" : ""}</text></g>`;
    });
  });
  svg += `</svg>`;

  root.innerHTML = `<section class="dsec docmap-sec"><div class="dm-head"><h3>연관 문서 지도 <small>(코샤가이드 · 법령 · 기술기준 · 산안규칙 · 작업표준)</small></h3>
    <div class="dm-legend"><span><svg width="40" height="8"><line x1="0" y1="4" x2="40" y2="4" stroke="#333" stroke-width="2.6"/></svg> 직접 연관 (실선)</span><span><svg width="40" height="8"><line x1="0" y1="4" x2="40" y2="4" stroke="#333" stroke-width="1.6" stroke-dasharray="7 6"/></svg> 간접 연관 (점선)</span>
    <label class="dm-chk"><input type="checkbox" id="dm-ind" ${MAP_UI.indirect ? "checked" : ""}> 간접 연관 표시</label></div></div>
    <p class="hint-text">이 사고의 분류 태그·핵심어와 문서 DB(${fmt(total)}건)를 대조해 자동 연결했습니다. 직접 ${nD}건 · 간접 ${nI}건 ${canEdit ? "· 노드를 눌러 연결 종류를 수정할 수 있습니다(✎=수동 지정)." : ""} <a href="#/docs">문서 DB 열기</a></p>
    <div class="dm-wrap">${svg}</div><div id="dm-panel" class="dm-panel"></div></section>`;
  const chk = root.querySelector("#dm-ind"); chk.addEventListener("change", () => { MAP_UI.indirect = chk.checked; window.renderDocMap(c, root); });
  const open = (id) => { MAP_UI.sel = id; window.renderDocMap(c, root); docPanel(c, links.find((l) => l.d.id === id), root.querySelector("#dm-panel")); };
  root.querySelectorAll(".dm-node").forEach((n) => { n.addEventListener("click", () => open(n.dataset.doc)); n.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(n.dataset.doc); } }); });
  if (MAP_UI.sel) { const l = links.find((x) => x.d.id === MAP_UI.sel); if (l) docPanel(c, l, root.querySelector("#dm-panel")); }
};

function docPanel(c, l, el) {
  if (!l || !el) return;
  const d = l.d, canEdit = window.AUTH && AUTH.canEdit();
  const tagsShared = l.sc.shared.map((t) => `<span class="tg tg-${t.split("_")[0]}">${esc(tagLabel(t))}</span>`).join("") || "-";
  const kws = l.sc.kw.map((k) => `<span class="tg">“${esc(k)}”</span>`).join("");
  el.innerHTML = `<div class="dm-card" style="border-left:5px solid ${DT_COLOR[d.type] || "#999"}">
    <div class="dm-card-h"><span class="dt-badge" style="background:${DT_COLOR[d.type] || "#999"}">${esc(d.type)}</span> <b>${esc(d.title)}</b> <span class="${l.kind === "direct" ? "k-direct" : "k-indirect"}">${l.kind === "direct" ? "직접 연관" : "간접 연관"}</span></div>
    <div class="fr"><div class="fk">문서번호·조항</div><div class="fv">${esc([d.no, d.clause].filter(Boolean).join(" · ")) || "<span class='hint-text'>미입력</span>"}</div></div>
    <div class="fr"><div class="fk">연결 근거</div><div class="fv">${l.src === "manual" ? `관리자 수동 지정${l.note ? " — " + esc(l.note) : ""}<br>` : ""}공통 태그: ${tagsShared} ${kws ? "<br>핵심어 일치: " + kws : ""} <span class="hint-text">(점수 ${l.sc.s})</span></div></div>
    <div class="fr"><div class="fk">문서 상태</div><div class="fv">${d.file ? `원문 업로드됨 (${esc(d.file.name)})` : d.url ? `외부 링크 연결` : `<span class="hint-text">원문 미업로드${d.seed ? " · 기본 등록 항목(조문 번호는 원문으로 확인 필요)" : ""}</span>`}</div></div>
    <div class="btn-row"><button class="btn" id="dm-open">문서 상세·원문 열기</button>${canEdit ? `<select id="dm-kind"><option value="direct" ${l.kind === "direct" ? "selected" : ""}>직접 연관(실선)</option><option value="indirect" ${l.kind === "indirect" ? "selected" : ""}>간접 연관(점선)</option><option value="none">연결 해제(숨김)</option></select><input id="dm-note" placeholder="수동 지정 사유(선택)" style="max-width:240px"><button class="btn btn-primary" id="dm-save">연결 저장</button>` : ""}</div></div>`;
  el.querySelector("#dm-open").addEventListener("click", () => { DOCS_UI.sel = d.id; location.hash = "#/docs"; });
  const sv = el.querySelector("#dm-save");
  if (sv) sv.addEventListener("click", () => {
    DBX.put("links", { id: DOCS_API.linkId(c.id, d.id), caseId: c.id, docId: d.id, kind: el.querySelector("#dm-kind").value, note: el.querySelector("#dm-note").value.trim() }, c.id + "↔" + d.title);
    MAP_UI.sel = d.id; window.renderDocMap(c, el.closest(".docmap-sec").parentElement);
  });
}

// ---------------------------------------------------------------------
// 문서 DB 화면 (#view-docs)
// ---------------------------------------------------------------------
const DOCS_UI = { type: "", q: "", sel: null, page: 1 };
const guessType = (n) => /kosha|코샤|guide|가이드/i.test(n) ? "KOSHA GUIDE" : /산안|안전보건기준|기준에 관한 규칙/.test(n) ? "산안규칙" : /법|령|시행규칙/.test(n) ? "법령" : /작업표준|sop|표준/i.test(n) ? "작업표준" : /기준|kgs|ks|api|nfpa|nfsc|기술/i.test(n) ? "기술기준" : /규정|지침|내규/.test(n) ? "사내규정" : "기타";
const readableText = (f) => /^(text\/|application\/json)/.test(f.type) || /\.(txt|md|csv|json|html?)$/i.test(f.name);

window.renderDocs = function () {
  const root = $("docs-root"); if (!root) return;
  const canEdit = window.AUTH && AUTH.canEdit(), isAdm = window.AUTH && AUTH.isAdmin();
  const all = DOCS_API.list();
  const q = DOCS_UI.q.trim().toLowerCase();
  const rows = all.filter((d) => (!DOCS_UI.type || d.type === DOCS_UI.type) && (!q || (d.title + " " + d.no + " " + d.clause + " " + (d.keywords || []).join(" ")).toLowerCase().includes(q)));
  const cnt = (k) => all.filter((d) => d.type === k).length;
  const up = all.filter((d) => d.file).length;
  root.innerHTML = `<p class="page-desc">KOSHA GUIDE·법령·기술기준·산안규칙·작업표준을 <b>별도 문서 DB</b>로 보관하고, 사고사례 상세 화면의 연관 문서 지도와 자동 연결합니다. 문서마다 분류 태그·핵심어를 달면 모든 사고사례와 연결됩니다.</p>
  <div class="grade-tabs" id="doc-types"><button class="gtab ${!DOCS_UI.type ? "on" : ""}" data-k=""><b>전체</b><span>${fmt(all.length)}건 · 원문 ${up}건</span></button>${DOC_TYPES.map((t) => `<button class="gtab ${DOCS_UI.type === t.k ? "on" : ""}" data-k="${esc(t.k)}" style="border-top:4px solid ${t.c}"><b>${esc(t.k)}</b><span>${cnt(t.k)}건</span></button>`).join("")}</div>
  <div class="card"><div class="ad-filter"><input id="doc-q" placeholder="제목·문서번호·조항·핵심어 검색" value="${esc(DOCS_UI.q)}">${canEdit ? `<button class="btn btn-primary" id="doc-new">＋ 문서 등록</button><label class="btn" for="doc-bulk" style="cursor:pointer">여러 파일 한꺼번에 올리기</label><input type="file" id="doc-bulk" multiple style="display:none">` : ""}<button class="btn" id="doc-exp">문서 DB 내보내기(JSON)</button></div>
  <div class="tbl-wrap"><table class="pp-tbl"><thead><tr><th>유형</th><th>문서번호</th><th>제목 / 조항</th><th>태그</th><th>원문</th><th>상태</th><th></th></tr></thead><tbody>${rows.map((d) => `<tr><td><span class="dt-badge" style="background:${DT_COLOR[d.type] || "#999"}">${esc(d.type)}</span></td><td>${esc(d.no || "-")}</td><td><b>${esc(d.title)}</b>${d.clause ? `<br><small>${esc(d.clause)}</small>` : ""}</td><td>${(d.tags || []).length}개</td><td>${d.file ? "✔ " + esc(d.file.name) : d.url ? "링크" : "—"}</td><td>${d.needTag ? `<span class="k-warn">태그 지정 필요</span>` : d.seed && !d._upd ? `<span class="hint-text">기본 등록</span>` : "등록"}</td><td><button class="btn btn-sm" data-open="${esc(d.id)}">열기</button></td></tr>`).join("") || `<tr><td colspan="7" class="empty">등록된 문서가 없습니다.</td></tr>`}</tbody></table></div></div>
  <div id="doc-detail"></div>`;
  root.querySelectorAll("#doc-types .gtab").forEach((b) => b.addEventListener("click", () => { DOCS_UI.type = b.dataset.k; window.renderDocs(); }));
  $("doc-q").addEventListener("input", (e) => { DOCS_UI.q = e.target.value; clearTimeout(DOCS_UI.t); DOCS_UI.t = setTimeout(() => { window.renderDocs(); const i = $("doc-q"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); });
  root.querySelectorAll("[data-open]").forEach((b) => b.addEventListener("click", () => { DOCS_UI.sel = b.dataset.open; docDetail(); }));
  const nb = $("doc-new"); if (nb) nb.addEventListener("click", () => docForm(null));
  const bulk = $("doc-bulk"); if (bulk) bulk.addEventListener("change", bulkUpload);
  $("doc-exp").addEventListener("click", () => DBX.saveText("문서DB_" + DBX.now().slice(0, 10) + ".json", JSON.stringify({ docs: DBX.list("docs"), links: DBX.list("links") }, null, 1), "application/json"));
  if (DOCS_UI.sel) docDetail();
};

async function bulkUpload(e) {
  const files = [...e.target.files]; if (!files.length) return; let ok = 0;
  for (const f of files) {
    const id = DBX.uid("d");
    try { await DBX.putFile(id, f); } catch (er) { alert("원문 저장 실패(브라우저 저장소): " + f.name); continue; }
    let tags = [], kw = []; const title = f.name.replace(/\.[^.]+$/, "");
    if (readableText(f)) { try { const t = (await f.text()).slice(0, 60000); const p = NL.parse(t); tags = p.tags.slice(0, 14); } catch (er) {} }
    DBX.put("docs", { id, type: guessType(f.name), no: "", title, issuer: "", rev: "", clause: "", summary: "", tags, keywords: kw, rel: [], file: { name: f.name, size: f.size, mime: f.type }, url: "", needTag: !tags.length }, "일괄 업로드 " + f.name);
    ok++;
  }
  e.target.value = ""; DOCS_UI.sel = null; window.renderDocs();
  const n = document.createElement("div"); n.className = "toast"; n.textContent = `${ok}개 문서를 등록했습니다. 유형·태그를 확인해 주세요(‘태그 지정 필요’ 표시).`; document.body.appendChild(n); setTimeout(() => n.remove(), 4500);
}

function tagPicker(sel) {
  const groups = [["AT", "사고유형"], ["WK", "작업유형"], ["PTW", "허가유형"], ["HZ", "위험요인"], ["EQ", "설비"], ["BR", "예방·완화 방호계층"], ["HF", "인적·조직"], ["FM", "고장메커니즘"], ["CT", "개선대책"], ["FAC", "시설유형"], ["CS", "피해유형"]];
  const set = new Set(sel || []);
  return groups.map(([p, nm]) => `<details class="tp-g" ${[...set].some((t) => t.startsWith(p + "_")) ? "open" : ""}><summary>${nm} <small>(${[...set].filter((t) => t.startsWith(p + "_")).length})</small></summary><div class="tp-in">${Object.keys(TAG_DICT).filter((k) => k.startsWith(p + "_")).map((k) => `<label class="tp-i"><input type="checkbox" value="${k}" ${set.has(k) ? "checked" : ""}> ${esc(TAG_DICT[k].l)}</label>`).join("")}</div></details>`).join("");
}

function docForm(d) {
  const el = $("doc-detail"); const n = d || { type: "KOSHA GUIDE", tags: [], keywords: [], rel: [] };
  el.innerHTML = `<div class="card"><h3>${d ? "문서 수정" : "문서 등록"}</h3><form id="doc-form"><div class="su-grid">
    <div><label>문서 유형</label><select id="df-type">${DOC_TYPES.map((t) => `<option ${n.type === t.k ? "selected" : ""}>${esc(t.k)}</option>`).join("")}</select></div>
    <div><label>문서번호 (예: 가이드 번호·고시번호)</label><input id="df-no" value="${esc(n.no || "")}"></div>
    <div><label>발행기관</label><input id="df-iss" value="${esc(n.issuer || "")}"></div><div><label>제·개정일</label><input id="df-rev" value="${esc(n.rev || "")}" placeholder="2026-01-01"></div></div>
    <label>제목 (필수)</label><input id="df-title" required value="${esc(n.title || "")}"><label>관련 조항·절 (예: 제○조, 4.2절)</label><input id="df-clause" value="${esc(n.clause || "")}">
    <label>요약·적용 대상</label><textarea id="df-sum" rows="2">${esc(n.summary || "")}</textarea>
    <label>핵심어 (쉼표로 구분 — 사고 개요에 이 단어가 있으면 연결 점수 가산)</label><input id="df-kw" value="${esc((n.keywords || []).join(", "))}">
    <label>분류 태그 <small>(사고 태그와 겹칠수록 연결이 강해집니다 · 직접 연관은 사고유형·작업·허가·위험요인 태그가 겹칠 때)</small></label><div id="df-tags">${tagPicker(n.tags)}</div>
    <div class="su-grid"><div><label>원문 파일 (PDF·HWP·DOCX·TXT 등 — 이 브라우저 문서 보관함에 저장)</label><input type="file" id="df-file"></div><div><label>또는 외부 링크(URL)</label><input id="df-url" value="${esc(n.url || "")}"></div></div>
    <div class="btn-row"><button class="btn btn-primary" type="submit">저장</button><button class="btn" type="button" id="df-auto">텍스트 파일에서 태그·핵심어 자동 추출</button><button class="btn" type="button" id="df-cancel">취소</button></div><div id="df-msg" class="auth-msg" style="display:none"></div></form></div>`;
  $("df-cancel").addEventListener("click", () => { el.innerHTML = ""; if (DOCS_UI.sel) docDetail(); });
  const msg = (t) => { const m = $("df-msg"); m.style.display = "block"; m.textContent = t; };
  $("df-auto").addEventListener("click", async () => {
    const f = $("df-file").files[0]; if (!f) return msg("먼저 텍스트 파일(.txt .md .csv .html)을 선택하세요. PDF 원문은 브라우저에서 글자 추출을 하지 않으므로 태그를 직접 선택해 주세요.");
    if (!readableText(f)) return msg("이 형식은 자동 추출을 지원하지 않습니다(텍스트 파일만). 태그를 직접 선택해 주세요.");
    const p = NL.parse((await f.text()).slice(0, 80000));
    el.querySelectorAll("#df-tags input").forEach((i) => { if (p.tags.includes(i.value)) i.checked = true; });
    msg(`태그 ${p.tags.length}개를 추출해 체크했습니다. 확인 후 저장하세요.`);
  });
  $("doc-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const o = Object.assign({}, n, { type: $("df-type").value, no: $("df-no").value.trim(), issuer: $("df-iss").value.trim(), rev: $("df-rev").value.trim(), title: $("df-title").value.trim(), clause: $("df-clause").value.trim(), summary: $("df-sum").value.trim(), keywords: $("df-kw").value.split(/[,，]/).map((s) => s.trim()).filter(Boolean), tags: [...el.querySelectorAll("#df-tags input:checked")].map((i) => i.value), url: $("df-url").value.trim(), needTag: false });
    if (!o.id) o.id = DBX.uid("d");
    const f = $("df-file").files[0];
    if (f) { try { await DBX.putFile(o.id, f); o.file = { name: f.name, size: f.size, mime: f.type }; } catch (er) { return msg("원문 저장 실패: 브라우저 저장소를 사용할 수 없습니다."); } }
    if (!o.tags.length) o.needTag = true;
    DBX.put("docs", o); DOCS_UI.sel = o.id; el.innerHTML = ""; window.renderDocs();
  });
}

function docDetail() {
  const d = DOCS_API.list().find((x) => x.id === DOCS_UI.sel); const el = $("doc-detail"); if (!d || !el) return;
  const canEdit = window.AUTH && AUTH.canEdit(), isAdm = window.AUTH && AUTH.isAdmin();
  const cf = DOCS_API.casesFor(d, 12);
  el.innerHTML = `<div class="card" style="border-left:5px solid ${DT_COLOR[d.type] || "#999"}"><div class="dm-card-h"><span class="dt-badge" style="background:${DT_COLOR[d.type] || "#999"}">${esc(d.type)}</span> <b style="font-size:16px">${esc(d.title)}</b></div>
    <div class="detail-grid"><div>
      <div class="fr"><div class="fk">문서번호</div><div class="fv">${esc(d.no || "-")}</div></div><div class="fr"><div class="fk">발행기관·개정일</div><div class="fv">${esc([d.issuer, d.rev].filter(Boolean).join(" · ") || "-")}</div></div>
      <div class="fr"><div class="fk">관련 조항</div><div class="fv">${esc(d.clause || "-")}</div></div><div class="fr"><div class="fk">요약</div><div class="fv">${esc(d.summary || "-")}</div></div>
      <div class="fr"><div class="fk">핵심어</div><div class="fv">${(d.keywords || []).map((k) => `<span class="tg">${esc(k)}</span>`).join(" ") || "-"}</div></div>
      <div class="fr"><div class="fk">분류 태그</div><div class="fv">${(d.tags || []).map((t) => `<span class="tg tg-${t.split("_")[0]}">${esc(tagLabel(t))}</span>`).join(" ") || '<span class="k-warn">태그 미지정 — 사고사례와 연결되지 않습니다</span>'}</div></div>
      <div class="fr"><div class="fk">원문</div><div class="fv">${d.file ? `<button class="btn btn-sm" id="dd-file">원문 열기 (${esc(d.file.name)} · ${fmt(Math.round(d.file.size / 1024))}KB)</button>` : d.url ? `<a href="${esc(d.url)}" target="_blank" rel="noopener">${esc(d.url)}</a>` : "미업로드"}</div></div>
      <div class="btn-row">${canEdit ? `<button class="btn" id="dd-edit">수정</button>` : ""}${isAdm ? `<button class="btn btn-danger" id="dd-del">삭제</button>` : ""}<button class="btn" id="dd-search">연관 사고 검색으로 이동</button></div></div>
    <aside><div class="dsec"><h3>연관 사고사례 <small>직접 ${fmt(cf.direct)} · 전체 ${fmt(cf.total)}건</small></h3>${cf.top.map((x) => `<a class="sim" href="#/case/${encodeURIComponent(x.c.id)}">${gradeBadge(x.c.grade)}<span>${esc(cut(x.c.ACCIDENT_SUMMARY, 54))}</span><em class="${x.sc.kind === "direct" ? "k-direct" : "k-indirect"}">${x.sc.kind === "direct" ? "직접" : "간접"}</em></a>`).join("") || '<p class="hint-text">연결된 사고가 없습니다. 태그·핵심어를 추가해 보세요.</p>'}</div></aside></div></div>`;
  const ff = $("dd-file"); if (ff) ff.addEventListener("click", async () => { const b = await DBX.getFile(d.id).catch(() => null); if (!b) return alert("이 브라우저에 원문이 없습니다(다른 PC에서 등록된 문서이거나 저장소가 비워졌습니다). 다시 업로드해 주세요."); window.open(URL.createObjectURL(b), "_blank"); });
  const ed = $("dd-edit"); if (ed) ed.addEventListener("click", () => docForm(d));
  const dl = $("dd-del"); if (dl) dl.addEventListener("click", async () => { if (!confirm(`‘${d.title}’ 문서를 삭제할까요? 연결된 사고 링크도 함께 사라집니다.`)) return; if (d.file) await DBX.delFile(d.id); DBX.list("links").filter((l) => l.docId === d.id).forEach((l) => DBX.del("links", l.id)); DBX.del("docs", d.id, d.title); DOCS_UI.sel = null; window.renderDocs(); });
  $("dd-search").addEventListener("click", () => goSearch({ tags: (d.tags || []).filter((t) => /^(AT|WK|PTW|HZ)_/.test(t)).slice(0, 3) }, "문서 연관 검색: " + d.title));
  el.scrollIntoView({ behavior: "smooth", block: "nearest" });
}
