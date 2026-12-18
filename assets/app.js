/* ==========================================================
   Interview Prep — shared page logic
   - sidebar, search, theme, revision mode, progress
   - topic header, TL;DR, gotchas, Q&A, revision card, pager
   - small JS syntax highlighter
   ========================================================== */
(function () {
  const LS = {
    get(k, d) { try { const v = localStorage.getItem("ip:" + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("ip:" + k, JSON.stringify(v)); } catch (e) {} }
  };
  IP.LS = LS;

  /* Apply the theme early to stop a flash of the wrong theme. */
  const theme = LS.get("theme", window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  document.documentElement.setAttribute("data-theme", theme);

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const strip = s => String(s).replace(/<[^>]+>/g, "");
  IP.esc = esc;
  /* Stable anchor ids for the home page: "nodejs", "nodejs-core" */
  IP.anchor = (subjectId, section) =>
    (subjectId + (section ? "-" + section : "")).toLowerCase().replace(/[^a-z0-9]+/g, "-");

  function el(tag, attrs, html) {
    const e = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      if (k === "class") e.className = attrs[k];
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), attrs[k]);
      else e.setAttribute(k, attrs[k]);
    }
    if (html !== undefined) e.innerHTML = html;
    return e;
  }
  IP.el = el;

  /* ---------- Progress ---------- */
  IP.getProgress = () => LS.get("progress", {});
  IP.setStatus = (id, status) => {
    const p = IP.getProgress();
    if (p[id] === status) delete p[id]; else p[id] = status;
    LS.set("progress", p);
    return p[id];
  };

  /* ---------- Syntax highlight (JS/TS, small and fast) ---------- */
  const KW = /^(?:const|let|var|function|return|if|else|for|while|do|switch|case|break|continue|new|class|extends|super|this|import|export|from|default|async|await|try|catch|finally|throw|typeof|instanceof|in|of|null|undefined|true|false|yield|delete|void|static|get|set)$/;
  const BUILTIN = /^(?:console|process|require|module|exports|Promise|setTimeout|setImmediate|setInterval|clearTimeout|queueMicrotask|Buffer|JSON|Object|Array|Math|Error|globalThis|__dirname|__filename|Symbol|Date|Map|Set|WeakMap|WeakRef|AbortController|structuredClone)$/;
  function highlight(code) {
    const re = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|(?<=^|\n)[ \t]*#[ !][^\n]*)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|(\b\d[\d_.]*\b)|([A-Za-z_$][\w$]*)(\s*\()?|([\s\S])/g;
    let out = "", m;
    while ((m = re.exec(code))) {
      if (m[1]) out += `<span class="tok-c">${esc(m[1])}</span>`;
      else if (m[2]) out += `<span class="tok-s">${esc(m[2])}</span>`;
      else if (m[3]) out += `<span class="tok-n">${esc(m[3])}</span>`;
      else if (m[4]) {
        const w = m[4];
        if (KW.test(w)) out += `<span class="tok-k">${w}</span>`;
        else if (BUILTIN.test(w)) out += `<span class="tok-b">${w}</span>`;
        else if (m[5]) out += `<span class="tok-f">${w}</span>`;
        else out += w;
        if (m[5]) out += esc(m[5]);
      } else out += esc(m[6]);
    }
    return out;
  }
  IP.highlight = highlight;
  function highlightAll(root) {
    (root || document).querySelectorAll("pre:not(.out):not(.nohl) code").forEach(c => {
      if (c.dataset.hl) return;
      c.innerHTML = highlight(c.textContent);
      c.dataset.hl = "1";
    });
  }
  IP.highlightAll = highlightAll;

  /* ---------- Build sidebar ---------- */
  function buildSidebar(root, currentId) {
    const sb = document.getElementById("sidebar");
    if (!sb) return;
    const prog = IP.getProgress();
    let html = `<a class="brand" href="${root}/index.html">Interview<span>Prep</span></a>
      <div class="search"><input id="ip-search" type="search" placeholder="Search topics & questions  ( / )" autocomplete="off"><div class="search-results" id="ip-search-results"></div></div>
      <div class="toggles">
        <button class="toggle-btn" id="ip-rev-toggle" title="Shortcut: r">Revision mode <span class="sw"></span></button>
        <button class="toggle-btn" id="ip-theme-toggle">Dark theme <span class="sw"></span></button>
      </div>
      <ul>
        <li><a href="${root}/flashcards.html">🃏 Flashcards</a></li>
        <li><a href="${root}/cheatsheet.html">📄 Cheat sheet (print)</a></li>
      </ul>`;
    IP.subjects.forEach(s => {
      const topics = IP.allTopics().filter(t => t.subject.id === s.id);
      const learned = topics.filter(t => prog[t.id] === "learned").length;
      html += `<h4>${esc(s.title)}</h4>
        <div class="progress-mini">${learned}/${topics.length} learned<div class="bar"><i style="width:${(learned / topics.length) * 100}%"></i></div></div>`;
      s.sections.forEach(sec => {
        html += `<h4>${esc(sec.title)}</h4><ul>`;
        sec.topics.forEach(t => {
          const full = topics.find(x => x.id === t.id);
          html += `<li><a href="${root}/${s.folder}/${t.file}" class="${t.id === currentId ? "active" : ""}">
            <span class="num">${String(full.n).padStart(2, "0")}</span><span>${esc(t.title)}</span>
            <span class="dot ${prog[t.id] || ""}" title="${prog[t.id] || "not started"}"></span></a></li>`;
        });
        html += `</ul>`;
      });
    });
    sb.innerHTML = html;

    // Mobile menu button
    const main = document.querySelector(".main");
    if (main && !document.querySelector(".menu-btn")) {
      const mb = el("button", { class: "btn menu-btn", onclick: () => sb.classList.toggle("open") }, "☰ Menu");
      main.prepend(mb);
    }

    // Toggles
    const revBtn = document.getElementById("ip-rev-toggle");
    const themeBtn = document.getElementById("ip-theme-toggle");
    const syncToggles = () => {
      revBtn.classList.toggle("on", document.body.classList.contains("revision"));
      themeBtn.classList.toggle("on", document.documentElement.getAttribute("data-theme") === "dark");
    };
    revBtn.onclick = () => toggleRevision();
    themeBtn.onclick = () => {
      const t = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", t);
      LS.set("theme", t);
      syncToggles();
    };
    IP._syncToggles = syncToggles;
    syncToggles();
    setupSearch(root);
  }

  function toggleRevision(force) {
    const on = force !== undefined ? force : !document.body.classList.contains("revision");
    document.body.classList.toggle("revision", on);
    LS.set("revision", on);
    if (on) document.querySelectorAll("details.qa").forEach(d => (d.open = false));
    IP._syncToggles && IP._syncToggles();
  }

  /* ---------- Search ---------- */
  function setupSearch(root) {
    const input = document.getElementById("ip-search");
    const box = document.getElementById("ip-search-results");
    const index = [];
    IP.allTopics().forEach(t => {
      const url = `${root}/${t.subject.folder}/${t.file}`;
      const d = IP.data[t.id] || {};
      index.push({ title: t.title, sub: `${t.subject.title} · ${t.desc}`, url, text: (t.title + " " + t.desc + " " + strip(d.tldr || "") + " " + (d.keywords || "")).toLowerCase() });
      (d.qa || []).forEach((qa, i) => index.push({ title: strip(qa.q), sub: `Q&A · ${t.title}`, url: `${url}#qa-${i}`, text: (strip(qa.q) + " " + strip(qa.a)).toLowerCase() }));
    });
    input.addEventListener("input", () => {
      const q = input.value.trim().toLowerCase();
      if (!q) { box.classList.remove("open"); return; }
      const words = q.split(/\s+/);
      const hits = index.filter(x => words.every(w => x.text.includes(w) || x.title.toLowerCase().includes(w))).slice(0, 25);
      box.innerHTML = hits.length ? hits.map(h => `<a href="${h.url}">${esc(h.title)}<small>${esc(h.sub)}</small></a>`).join("") : `<a>No result</a>`;
      box.classList.add("open");
    });
    input.addEventListener("keydown", e => {
      if (e.key === "Escape") { input.value = ""; box.classList.remove("open"); input.blur(); }
      if (e.key === "Enter") { const a = box.querySelector("a[href]"); if (a) location.href = a.href; }
    });
    document.addEventListener("click", e => { if (!e.target.closest(".search")) box.classList.remove("open"); });
  }

  /* ---------- Topic page decoration ---------- */
  function buildTopic(root, id) {
    const all = IP.allTopics();
    const idx = all.findIndex(t => t.id === id);
    const t = all[idx];
    const d = IP.data[id] || {};
    const content = document.querySelector(".content");
    if (!t || !content) return;
    document.title = `${t.title} · ${t.subject.title} · Interview Prep`;

    const prog = IP.getProgress();
    const head = el("div");
    head.innerHTML = `
      <nav class="crumbs" aria-label="Breadcrumb">
        <a href="${root}/index.html">Home</a> /
        <a href="${root}/index.html#${IP.anchor(t.subject.id)}">${esc(t.subject.title)}</a> /
        <a href="${root}/index.html#${IP.anchor(t.subject.id, t.section)}">${esc(t.section)}</a> /
        <span aria-current="page">${esc(t.title)}</span>
      </nav>
      <h1>${String(t.n).padStart(2, "0")}. ${esc(t.title)}</h1>
      <div class="topic-meta">
        <span class="pill ${t.freq === "high" ? "freq-high" : "freq-med"}">Interview frequency: ${t.freq === "high" ? "High" : "Medium"}</span>
        ${d.time ? `<span class="pill">⏱ ${esc(d.time)}</span>` : ""}
        <span class="status-btns">
          <button class="btn" data-st="learned">✓ Learned</button>
          <button class="btn" data-st="revise">↻ Revise again</button>
        </span>
      </div>
      <div class="rev-banner">Revision mode is on. Long explanations are hidden. Press <kbd>r</kbd> to show them.</div>
      ${d.tldr ? `<div class="tldr"><b class="label">TL;DR</b>${d.tldr}</div>` : ""}`;
    content.prepend(head);

    const sync = () => {
      const s = IP.getProgress()[id];
      head.querySelectorAll("[data-st]").forEach(b => {
        b.classList.toggle("on-learned", b.dataset.st === "learned" && s === "learned");
        b.classList.toggle("on-revise", b.dataset.st === "revise" && s === "revise");
      });
    };
    head.querySelectorAll("[data-st]").forEach(b => (b.onclick = () => { IP.setStatus(id, b.dataset.st); sync(); buildSidebar(root, id); }));
    sync();

    const tail = el("div");
    let html = "";
    if (d.gotchas && d.gotchas.length) {
      html += `<h2 id="gotchas">Gotchas & trick questions</h2><ul class="gotchas">${d.gotchas.map(g => `<li>${g}</li>`).join("")}</ul>`;
    }
    if (d.qa && d.qa.length) {
      html += `<h2 id="qa">Interview Q&A</h2>
        <div class="qa-tools"><button class="btn" id="qa-open">Show all answers</button><button class="btn" id="qa-close">Hide all answers</button></div>
        ${d.qa.map((x, i) => `<details class="qa" id="qa-${i}"><summary>${x.q}</summary><div class="ans">${x.a}</div></details>`).join("")}`;
    }
    if (d.revision && d.revision.length) {
      html += `<div class="revision-card" id="revision"><h3>📌 Revision card</h3><ul>${d.revision.map(r => `<li>${r}</li>`).join("")}</ul></div>`;
    }
    const prev = all[idx - 1], next = all[idx + 1];
    html += `<div class="pager">
      ${prev ? `<a href="${root}/${prev.subject.folder}/${prev.file}"><small>← Previous</small>${esc(prev.title)}</a>` : "<span></span>"}
      ${next ? `<a class="next" href="${root}/${next.subject.folder}/${next.file}"><small>Next →</small>${esc(next.title)}</a>` : "<span></span>"}
    </div>`;
    tail.innerHTML = html;
    content.append(tail);
    const qo = tail.querySelector("#qa-open"), qc = tail.querySelector("#qa-close");
    if (qo) qo.onclick = () => tail.querySelectorAll("details.qa").forEach(x => (x.open = true));
    if (qc) qc.onclick = () => tail.querySelectorAll("details.qa").forEach(x => (x.open = false));

    if (location.hash.startsWith("#qa-")) {
      const target = document.querySelector(location.hash);
      if (target) { target.open = true; setTimeout(() => target.scrollIntoView({ block: "center" }), 50); }
    }
  }

  /* ---------- Boot ---------- */
  document.addEventListener("DOMContentLoaded", () => {
    const root = document.body.dataset.root || ".";
    const id = document.body.dataset.topic;
    if (LS.get("revision", false)) document.body.classList.add("revision");
    if (id) buildTopic(root, id);
    buildSidebar(root, id);
    highlightAll();
    document.addEventListener("keydown", e => {
      if (e.target.matches("input, textarea, select")) return;
      if (e.key === "/") { e.preventDefault(); const s = document.getElementById("ip-search"); s && s.focus(); }
      if (e.key === "r" && !e.metaKey && !e.ctrlKey) toggleRevision();
    });
    document.dispatchEvent(new Event("ip:ready"));
  });
})();
