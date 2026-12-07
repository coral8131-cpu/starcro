// ai.js — 검색 결과를 근거로 Claude에게 묻기(중계 서버 경유). 키는 이 파일에 없습니다.
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const cfg = () => (window.ARCHIVE_AI || {});
  function pack(c) { return { id: c.id, date: c.ACCIDENT_DATE, country: c.COUNTRY, facility: c.FACILITY_NAME, type: c.ACCIDENT_TYPE, summary: c.ACCIDENT_SUMMARY, cause: c.IMMEDIATE_CAUSE, action: c.CORRECTIVE_ACTION }; }
  function render(text, sent) {
    const ids = new Set(sent.map((c) => c.id)); let bad = 0;
    const html = esc(text).replace(/\[([^\]\s]{3,60})\]/g, (m, id) => { if (ids.has(id)) return `<a href="#/case/${encodeURIComponent(id)}" class="ai-cite">[${id}]</a>`; bad++; return ""; }).replace(/\n/g, "<br>");
    return { html, bad };
  }
  async function ask(mode) {
    const box = $("ai-out"), q = ($("ai-q").value || "").trim();
    if (!cfg().proxyUrl) { box.innerHTML = "AI 중계 주소가 설정되지 않았습니다. 관리자가 ai_config.js에 주소를 넣으면 사용할 수 있습니다."; return; }
    if (!q) { box.textContent = "질문을 입력해 주십시오."; return; }
    const list = (typeof LIST !== "undefined" && LIST.results ? LIST.results : []).slice(0, 8).map((x) => pack(x.c));
    if (!list.length) { box.textContent = "먼저 위에서 사고를 검색해 근거가 될 결과를 만들어 주십시오."; return; }
    box.textContent = "AI가 검색 결과 " + list.length + "건을 근거로 작성 중입니다…";
    try {
      const r = await fetch(cfg().proxyUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: q, mode, cases: list }) });
      const j = await r.json();
      if (!r.ok) { box.textContent = j.error || "AI 호출에 실패했습니다."; return; }
      const o = render(j.answer || "", list);
      box.innerHTML = `<div class="ai-badge">AI 초안 · 근거 ${list.length}건 · 담당자 검토 필요</div>${o.html}${o.bad ? `<div class="hint-text">※ 근거 목록에 없는 인용 ${o.bad}건은 제거했습니다.</div>` : ""}`;
    } catch (e) { box.textContent = "AI 중계 서버에 연결하지 못했습니다."; }
  }
  function mount() {
    const f = $("chat-form"); if (!f || $("ai-box")) return;
    const d = document.createElement("div"); d.id = "ai-box"; d.className = "ai-box";
    d.innerHTML = `<div class="ai-head">AI에게 묻기 <span class="hint-text">현재 검색 결과 상위 8건을 근거로 답합니다</span></div>
      <div class="ai-row"><input id="ai-q" type="text" autocomplete="off" placeholder="예: 이 사례들의 공통 원인과 점검 항목을 정리해 주세요"><button type="button" class="btn" id="ai-qa">답변</button><button type="button" class="btn" id="ai-task">점검 과제 초안</button></div>
      <div id="ai-out" class="ai-out" aria-live="polite"></div>`;
    f.parentNode.insertBefore(d, f.nextSibling);
    $("ai-qa").addEventListener("click", () => ask("qa")); $("ai-task").addEventListener("click", () => ask("task"));
    $("ai-q").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); ask("qa"); } });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
