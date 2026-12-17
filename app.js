/* ProManager per iPhone – web app locale (nessun server, dati su IndexedDB). */
const VERSION = "1.2-iPhone";
const PERSONAL_CATEGORIES = ["Attestati", "Abilitazioni", "Iscrizioni ad albi o registri", "Qualifiche professionali", "Certificazioni", "Altri titoli personali"];
const COMPANY_DOC_EXT = ["pdf", "doc", "docx", "xls", "xlsx", "odt", "ods", "jpg", "jpeg", "png", "txt"];
const NEWS_CATS = { normativa: "Novità legislative e normative", obblighi: "Nuovi obblighi e scadenze", eventi: "Corsi, convegni e seminari", formazione: "Opportunità di aggiornamento" };
const NEWS_NATURES = ["da verificare", "obbligo normativo", "buona prassi"];
const $view = () => document.getElementById("view");
let MANUAL = null, CFG = null;
const routes = [];
const route = (re, fn) => routes.push([re, fn]);

/* ---------- componenti ---------- */
const head = (eyebrow, title, sub = "", right = "") => `<div class="pagehead"><div><div class="eyebrow">${eyebrow}</div><h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ""}</div>${right}</div>`;
const pill = (txt, css = "") => `<span class="pill ${css}">${esc(txt)}</span>`;
const empty = t => `<div class="empty">${esc(t)}</div>`;
const csrfFree = ""; // nessun server: non servono token
const opt = (list, sel) => list.map(x => `<option ${x === sel ? "selected" : ""}>${esc(x)}</option>`).join("");
const companyOpts = (cs, sel) => `<option value="">Generale</option>` + cs.map(c => `<option value="${c.id}" ${c.id === sel ? "selected" : ""}>${esc(c.name)}</option>`).join("");
const compName = (cs, id) => (cs.find(c => c.id === id) || {}).name || "Generale";

/* ---------- agenda condivisa ---------- */
async function agendaItems() {
  const [tasks, dls, pers, cs] = await Promise.all([DB.all("tasks"), DB.all("deadlines"), DB.all("personal"), DB.all("companies")]);
  const items = [];
  for (const t of tasks) if (t.status === "Aperta" && t.due) items.push({ date: t.due, title: t.title, sub: compName(cs, t.companyId) + " · Attività", href: "#/attivita" });
  for (const d of dls) items.push({ date: d.due, title: d.title, sub: compName(cs, d.companyId) + " · " + d.category, href: "#/scadenze" });
  for (const p of pers) for (const [f, l] of [["expiry", "scadenza"], ["renewal", "rinnovo"]]) if (p[f]) items.push({ date: p[f], title: p.title, sub: `${p.category} · titolo personale · ${l}`, href: "#/titoli/" + p.id, personal: true, status: personalStatus(p) });
  return items.sort((a, b) => a.date.localeCompare(b.date));
}

/* ---------- HOME ---------- */
route(/^\/$/, async () => {
  const [cs, tasks, pers, news, items] = await Promise.all([DB.all("companies"), DB.all("tasks"), DB.all("personal"), DB.all("news"), agendaItems()]);
  const t = todayStr();
  const open = tasks.filter(x => x.status === "Aperta");
  const prio = { Alta: 0, Media: 1, Bassa: 2 };
  const todo = open.slice().sort((a, b) => (prio[a.priority] ?? 1) - (prio[b.priority] ?? 1) || a.due.localeCompare(b.due)).slice(0, 6);
  const dueToday = open.filter(x => x.due <= t).length;
  const soon = items.filter(i => i.date >= t && daysBetween(t, i.date) <= 30);
  const urgent = items.filter(i => daysBetween(t, i.date) <= 7 && (i.date >= t || i.personal));
  const done = tasks.filter(x => x.status === "Completata" && (x.doneAt || x.createdAt || "").slice(0, 7) === t.slice(0, 7)).length;
  const lastBackup = await DB.getMeta("lastBackup");
  const hasData = cs.length + tasks.length + pers.length > 0;
  const needBackup = hasData && (!lastBackup || daysBetween(lastBackup.slice(0, 10), t) > 30);
  const arrow = `<span class="arrow">&rarr;</span>`;
  return `<div class="pagehead"><div><div class="eyebrow">WORKSPACE / PANORAMICA</div><h1>Buongiorno.</h1><p>Questa è la situazione della tua attività.</p></div></div>
    <div class="btnrow top"><a class="btn secondary" href="#/aziende/nuova">+ Nuova azienda</a><a class="btn primary" href="#/attivita">+ Nuova attività</a></div>` +
    (needBackup ? `<div class="warningbox"><b>Fai una copia di sicurezza.</b> I dati sono solo su questo iPhone: ${lastBackup ? "l'ultima copia risale a più di 30 giorni fa" : "non hai ancora fatto nessuna copia"}. <a class="textlink" href="#/impostazioni">Vai al backup &rarr;</a></div>` : "") +
    (urgent.length ? `<div class="card alertcard"><h2>In scadenza entro 7 giorni o già scadute</h2>${urgent.slice(0, 6).map(listItem).join("")}</div>` : "") +
    `<div class="entrygrid"><a class="entrycard" href="#/titoli"><span class="ico">▤</span><span class="etext"><b>I miei titoli e documenti</b><small>Attestati, abilitazioni, iscrizioni e rinnovi</small></span>${arrow}</a>
    <a class="entrycard" href="#/manuale"><span class="ico">▥</span><span class="etext"><b>Manuale delle professioni</b><small>Procedure, responsabilità e riferimenti normativi</small></span>${arrow}</a>
    <a class="entrycard" href="#/novita"><span class="ico">◷</span><span class="etext"><b>Aggiornamenti e novità</b><small>Norme, obblighi e formazione professionale</small></span>${arrow}</a></div>
    <div class="stats"><div class="stat"><span>Da fare oggi</span><strong>${dueToday}</strong><small>Attività aperte in scadenza</small></div>
    <div class="stat"><span>Scadenze vicine</span><strong>${soon.length}</strong><small>Nei prossimi 30 giorni</small></div>
    <div class="stat"><span>Aziende attive</span><strong>${cs.length}</strong><small>Clienti registrati</small></div>
    <div class="stat"><span>Completate questo mese</span><strong>${done}</strong><small>Attività chiuse</small></div></div>
    <div class="card bigcard"><div class="cardhead"><h2>Da non dimenticare</h2>${pill("Attenzione", "amber")}</div>${todo.map(x => `<a class="listrow" href="#/attivita"><span class="priority ${(x.priority || "").toLowerCase()}"></span><div class="rowmain"><b>${esc(x.title)}</b><small>${esc(compName(cs, x.companyId))} · ${esc(x.priority)}</small></div><span class="datebadge ${x.due < t ? "red" : ""}">${fmtDate(x.due)}</span></a>`).join("") || empty("Nessuna attività aperta. Ottimo lavoro.")}<a class="textlink" href="#/attivita">Vai alle attività &rarr;</a></div>
    <div class="card bigcard"><div class="cardhead"><h2>Prossime scadenze</h2><a class="textlink" href="#/scadenze">Tutte &rarr;</a></div>${soon.slice(0, 6).map(listItem).join("") || empty("Nessuna scadenza registrata.")}</div>`;
});
function listItem(i) {
  const css = i.status ? i.status.css : (i.date < todayStr() ? "red" : "");
  return `<a class="listrow" href="${i.href}"><span class="calendaricon">${i.personal ? "★" : "◷"}</span><div class="rowmain"><b>${esc(i.title)}</b><small>${esc(i.sub)}</small></div><span class="datebadge ${css}">${fmtDate(i.date)}</span></a>`;
}

/* ---------- I MIEI TITOLI ---------- */
const STATUS_ORDER = { scaduto: 0, da_rinnovare: 1, con_scadenza: 2, senza: 3 };
route(/^\/titoli$/, async (_p, q) => {
  const rows = (await DB.all("personal")).map(r => ({ ...r, st: personalStatus(r) }));
  const cat = q.get("cat") || "";
  const list = rows.filter(r => !cat || r.category === cat).sort((a, b) => STATUS_ORDER[a.st.key] - STATUS_ORDER[b.st.key] || (a.expiry || "9999").localeCompare(b.expiry || "9999") || a.title.localeCompare(b.title));
  return head("AREA PERSONALE", "I miei titoli", "Attestati, abilitazioni e iscrizioni, con le tue scadenze.", `<a class="btn primary" href="#/titoli/nuovo">＋ Nuovo</a>`) +
    `<div class="filterrow"><select data-nav="cat" aria-label="Categoria"><option value="">Tutte le categorie</option>${opt(PERSONAL_CATEGORIES, cat)}</select></div>` +
    `<div class="card">${list.map(r => `<a class="listrow" href="#/titoli/${r.id}"><span class="fileicon">★</span><div class="rowmain"><b>${esc(r.title)}</b><small>${esc(r.category)}${r.issuer ? " · " + esc(r.issuer) : ""}${r.expiry ? " · scade " + fmtDate(r.expiry) : ""}</small></div>${pill(r.st.label, r.st.css)}</a>`).join("") || empty("Nessun titolo registrato. Aggiungi il primo.")}</div>
    <p class="disclaimer">Le date sono promemoria tuoi. La soglia «da rinnovare» (${RENEWAL_WARNING_DAYS} giorni) è dell'app, non un termine di legge.</p>`;
});
const titleForm = (r = {}) => `<form class="formgrid" data-form="titolo" data-id="${r.id || ""}">
<label class="span2">Titolo *<input name="title" required maxlength="200" value="${esc(r.title)}" placeholder="Es. Attestato RSPP modulo C"></label>
<label>Categoria<select name="category">${opt(PERSONAL_CATEGORIES, r.category)}</select></label><label>Ente / emittente<input name="issuer" maxlength="200" value="${esc(r.issuer)}"></label>
<label>Data di rilascio<input type="date" name="issue" value="${esc(r.issue)}"></label><label>Scadenza<input type="date" name="expiry" value="${esc(r.expiry)}"></label>
<label class="span2">Data da cui programmare il rinnovo (facoltativa)<input type="date" name="renewal" value="${esc(r.renewal)}"></label>
<label class="span2">Note<textarea name="notes" rows="3" maxlength="2000">${esc(r.notes)}</textarea></label>
<label class="span2">Copia del documento (PDF, JPG o PNG, max 15 MB)<input type="file" name="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/*"></label>
${r.fileName ? `<label class="span2 check"><input type="checkbox" name="removeFile"> Rimuovi il file attuale (${esc(r.fileName)})</label>` : ""}
<div class="span2"><button class="btn primary">Salva</button> <a class="btn secondary" href="#/titoli${r.id ? "/" + r.id : ""}">Annulla</a></div></form>`;
route(/^\/titoli\/nuovo$/, async () => head("AREA PERSONALE", "Nuovo titolo") + `<div class="card">${titleForm()}</div>`);
route(/^\/titoli\/(\d+)$/, async ([id]) => {
  const r = await DB.get("personal", +id); if (!r) return notFound();
  const st = personalStatus(r);
  return head("I MIEI TITOLI", r.title, r.category) + `<div class="card"><div class="cardhead"><h2>Dettaglio</h2>${pill(st.label, st.css)}</div><dl class="dl">
  <dt>Ente</dt><dd>${esc(r.issuer) || "—"}</dd><dt>Rilascio</dt><dd>${fmtDate(r.issue) || "—"}</dd><dt>Scadenza</dt><dd>${fmtDate(r.expiry) || "—"}${st.days != null && r.expiry ? ` (${st.days >= 0 ? "tra " + st.days + " giorni" : Math.abs(st.days) + " giorni fa"})` : ""}</dd>
  <dt>Rinnovo da</dt><dd>${fmtDate(r.renewal) || "—"}</dd><dt>Note</dt><dd>${esc(r.notes) || "—"}</dd><dt>File</dt><dd>${r.fileName ? `<a class="textlink" href="#" data-open="personal:${r.id}">${esc(r.fileName)} ↗</a>` : "nessuno"}</dd></dl>
  <div class="btnrow"><a class="btn primary" href="#/titoli/${r.id}/modifica">Modifica</a><button class="btn danger" data-del="personal:${r.id}:#/titoli">Elimina</button></div></div>`;
});
route(/^\/titoli\/(\d+)\/modifica$/, async ([id]) => { const r = await DB.get("personal", +id); return r ? head("I MIEI TITOLI", "Modifica titolo") + `<div class="card">${titleForm(r)}</div>` : notFound(); });

/* ---------- MANUALE ---------- */
const flat = v => (v || []).map(x => Array.isArray(x) ? x[0] : x).join(" ");
route(/^\/manuale$/, async (_p, q) => {
  const text = (q.get("q") || "").trim().toLowerCase(), prof = q.get("prof") || "", stato = q.get("stato") || "";
  const reviews = Object.fromEntries((await DB.all("reviews")).map(r => [r.key, r]));
  const sum = { ok: 0, vecchia: 0, mai: 0 };
  for (const s of Object.keys(MANUAL.topics)) sum[reviewView(reviews[s]).key]++;
  let results = null;
  const entries = Object.entries(MANUAL.topics);
  if (stato === "da_verificare") results = entries.filter(([s]) => reviewView(reviews[s]).key !== "ok");
  else if (text) results = entries.filter(([, t]) => (t.title + " " + t.summary + " " + t.keywords.join(" ")).toLowerCase().includes(text));
  if (results && prof) results = results.filter(([, t]) => t.professions.includes(prof));
  const row = ([slug, t]) => `<a href="#/manuale/${slug}"><b>${esc(t.title)}</b> ${pill(t.level === "completa" ? "completa" : "sintetica", t.level === "completa" ? "green" : "amber")}<small>${esc(t.summary)}</small></a>`;
  return head("MANUALE", "Manuale delle professioni", `Compiti, responsabilità e adempimenti. Ultima revisione dei contenuti: ${MANUAL.lastReview}.`) +
    `<form class="searchrow" data-form="manualsearch"><input type="search" name="q" value="${esc(q.get("q") || "")}" placeholder="Cerca (es. DVR, FIR, PSC)"><select name="prof"><option value="">Tutte le professioni</option>${MANUAL.professions.map(p => `<option value="${p.key}" ${p.key === prof ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select><button class="btn primary">Cerca</button></form>
    <p class="muted small">Le tue verifiche: <b>${sum.ok}</b> verificate, <b>${sum.vecchia}</b> da ricontrollare, <b>${sum.mai}</b> mai verificate. <a class="textlink" href="#/manuale?stato=da_verificare">Mostra quelle da verificare</a></p>` +
    (results ? `<section class="card topiclist"><h2>Risultati (${results.length})</h2>${results.map(row).join("") || empty("Nessuna scheda trovata.")}</section>`
      : MANUAL.professions.map(p => `<section class="card topiclist"><h2>${esc(p.name)}</h2><p class="muted"><b>${esc(p.full)}.</b> ${esc(p.intro)}</p>${entries.filter(([, t]) => t.professions.includes(p.key)).map(row).join("")}</section>`).join("")) +
    `<p class="disclaimer">Strumenti di orientamento, non consulenza legale. Dove un dato non è verificato su fonte primaria è indicato «da verificare». Le schede «sintetiche» sono meno approfondite.</p>`;
});
route(/^\/manuale\/([\w-]+)$/, async ([slug]) => {
  const t = MANUAL.topics[slug]; if (!t) return notFound();
  const rv = reviewView(await DB.get("reviews", slug));
  const profNames = t.professions.map(k => (MANUAL.professions.find(p => p.key === k) || {}).name).filter(Boolean);
  const secHtml = MANUAL.sections.map(([k, label], i) => {
    const v = t.sections[k]; let body;
    if (!v || !v.length) body = `<p class="na">Sezione non applicabile o non ancora verificata per questa scheda.</p>`;
    else if (k === "riferimenti") body = `<ul>${v.map(([l, u]) => safeUrl(u) ? `<li><a class="textlink" href="${esc(safeUrl(u))}" target="_blank" rel="noopener noreferrer">${esc(l)} ↗</a></li>` : `<li>${esc(l)}</li>`).join("")}</ul>`;
    else if (k === "checklist") body = `<ul class="checklist">${v.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`;
    else body = v.map(x => `<p>${esc(x)}</p>`).join("");
    return `<details class="manual-sec" ${i < 2 ? "open" : ""}><summary>${esc(label)}</summary><div class="body">${body}</div></details>`;
  }).join("");
  const related = t.related.filter(r => MANUAL.topics[r]).map(r => `<a href="#/manuale/${r}"><b>${esc(MANUAL.topics[r].title)}</b><small>${esc(MANUAL.topics[r].summary)}</small></a>`).join("");
  return head(`<a href="#/manuale">MANUALE</a> / ${esc(profNames.join(" · "))}`, t.title, t.summary) +
    `<div class="chips">${pill(t.level === "completa" ? "Scheda completa" : "Scheda sintetica", t.level === "completa" ? "green" : "amber")}</div>
    <section class="card reviewbox"><div class="cardhead"><h2>La tua verifica</h2>${pill(rv.label, rv.css)}</div>
    ${rv.date ? `<p class="muted">Ultima verifica sul testo vigente: <b>${fmtDate(rv.date)}</b>${rv.note ? " — " + esc(rv.note) : ""}</p>` : `<p class="muted">Quando controlli la scheda sul testo normativo vigente registra la data: dopo ${REVIEW_STALE_DAYS} giorni (soglia dell'app, non di legge) ti viene segnalata da ricontrollare.</p>`}
    <form class="formgrid" data-form="review" data-id="${slug}"><label>Data verifica<input type="date" name="date" value="${todayStr()}" max="${todayStr()}"></label><label>Nota<input name="note" maxlength="500" placeholder="Es. controllato su Normattiva"></label>
    <div class="span2"><button class="btn primary">Segna come verificata</button>${rv.date ? ` <button class="btn subtle" type="button" data-unreview="${slug}">Annulla verifica</button>` : ""}</div></form></section>` +
    (t.verifiche.length ? `<div class="verify"><b>Da verificare sul testo vigente</b><ul>${t.verifiche.map(v => `<li>${esc(v)}</li>`).join("")}</ul></div>` : "") + secHtml +
    (related ? `<section class="card topiclist"><h2>Schede collegate</h2>${related}</section>` : "") +
    `<p class="disclaimer">Scheda di orientamento, non consulenza legale. Verifica sempre il testo normativo vigente prima di usarla in documenti ufficiali.</p>`;
});

/* ---------- NOVITA' ---------- */
route(/^\/novita$/, async (_p, q) => {
  const vista = q.get("vista") || "tutte", cat = q.get("cat") || "", prof = q.get("prof") || "";
  let items = await DB.all("news");
  items.sort((a, b) => (b.published || "").localeCompare(a.published || "") || b.fetchedAt.localeCompare(a.fetchedAt));
  const unread = items.filter(i => !i.read).length;
  if (vista === "non_lette") items = items.filter(i => !i.read); if (vista === "preferite") items = items.filter(i => i.favorite);
  if (cat) items = items.filter(i => i.category === cat); if (prof) items = items.filter(i => i.professions.split(",").includes(prof));
  const status = (await DB.getMeta("sourceStatus")) || {}; const lastSync = await DB.getMeta("lastSync");
  const shown = items.slice(0, 80);
  const tab = (v, l) => `<a class="${vista === v ? "selected" : ""}" href="#/novita?vista=${v}${cat ? "&cat=" + cat : ""}${prof ? "&prof=" + prof : ""}">${l}</a>`;
  return head("NOVITÀ", "Aggiornamenti e novità", "Notizie dalle fonti ufficiali, salvate sul telefono e consultabili anche offline.", `<button class="btn primary" data-sync>Controlla ora</button>`) +
    `<p class="muted small" id="syncline">${lastSync ? "Ultimo controllo: " + esc(new Date(lastSync).toLocaleString("it-IT")) : "Mai controllato."} I controlli avvengono solo quando l'app è aperta.</p>
    <div class="tabs">${tab("tutte", "Tutte")}${tab("non_lette", "Da leggere (" + unread + ")")}${tab("preferite", "Preferite")}</div>
    <div class="filterrow"><select data-nav="cat"><option value="">Tutte le categorie</option>${Object.entries(NEWS_CATS).map(([k, v]) => `<option value="${k}" ${k === cat ? "selected" : ""}>${esc(v)}</option>`).join("")}</select>
    <select data-nav="prof"><option value="">Tutte le professioni</option>${MANUAL.professions.map(p => `<option value="${p.key}" ${p.key === prof ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select></div>
    <div class="card">${shown.map(n => `<div class="newsrow ${n.read ? "" : "unread"}"><div class="rowmain"><b><a href="${esc(safeUrl(n.link))}" target="_blank" rel="noopener noreferrer" data-read="${n.id}">${esc(n.title)} ↗</a></b>
      <small>${esc(n.sourceName)}${n.published ? " · " + fmtDate(n.published) : ""} · ${esc(NEWS_CATS[n.category] || n.category)} <em>(classificazione indicativa)</em></small>${n.summary ? `<p class="muted small">${esc(n.summary.slice(0, 240))}</p>` : ""}
      <details><summary class="small">Le mie note</summary><form class="formgrid" data-form="newsnote" data-id="${n.id}"><label>Natura<select name="nature">${opt(NEWS_NATURES, n.nature)}</select></label><label>Scadenza collegata<input type="date" name="deadline" value="${esc(n.deadline)}"></label><label class="span2">Cosa devo fare<textarea name="notes" rows="2" maxlength="1000">${esc(n.notes)}</textarea></label><div class="span2"><button class="btn subtle">Salva</button></div></form></details></div>
      <div class="newsactions"><button class="iconbtn" data-toggle="news:${n.id}:read" title="Letta/da leggere">${n.read ? "✓" : "○"}</button><button class="iconbtn" data-toggle="news:${n.id}:favorite" title="Preferita">${n.favorite ? "★" : "☆"}</button></div></div>`).join("") || empty("Nessuna notizia da mostrare. Premi «Controlla ora» (serve la rete).")}
      ${items.length > shown.length ? `<p class="muted small">Mostrate le prime ${shown.length} di ${items.length}: usa i filtri.</p>` : ""}</div>
    ${unread ? `<button class="btn secondary" data-markall>Segna tutte come lette</button>` : ""}
    <div class="card"><h2>Stato delle fonti monitorate</h2>${CFG.sources.map(s => { const st = status[s.key]; return `<div class="listrow"><div class="rowmain"><b>${esc(s.name)}</b><small>${st ? (st.ok ? "✔ " : "✖ ") + esc(st.msg) + " · " + esc(new Date(st.at).toLocaleString("it-IT")) : "mai controllata"}</small></div><a class="textlink" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">Apri ↗</a></div>`; }).join("")}
    <p class="muted small">Se una fonte risulta «non raggiungibile», il sito blocca la lettura da un'app senza server: usa il link «Apri». Niente viene inventato.</p></div>
    <div class="card"><h2>Da controllare a mano (non monitorate)</h2>${CFG.manual.map(([n, u, w]) => `<div class="listrow"><div class="rowmain"><b>${esc(n)}</b><small>${esc(w)}</small></div><a class="textlink" href="${esc(u)}" target="_blank" rel="noopener noreferrer">Apri ↗</a></div>`).join("")}</div>`;
});

/* ---------- AZIENDE ---------- */
route(/^\/aziende$/, async (_p, q) => {
  const t = (q.get("q") || "").toLowerCase();
  const cs = (await DB.all("companies")).filter(c => !t || (c.name + " " + c.vat + " " + c.sector).toLowerCase().includes(t)).sort((a, b) => a.name.localeCompare(b.name));
  return head("CLIENTI", "Aziende", "I clienti e i loro documenti.", `<a class="btn primary" href="#/aziende/nuova">＋ Nuova</a>`) +
    `<form class="searchrow" data-form="companysearch"><input type="search" name="q" value="${esc(q.get("q") || "")}" placeholder="Cerca azienda"><button class="btn primary">Cerca</button></form>
    <div class="card">${cs.map(c => `<a class="listrow" href="#/aziende/${c.id}"><span class="fileicon">▦</span><div class="rowmain"><b>${esc(c.name)}</b><small>${esc(c.sector || "Settore non specificato")} · ${esc(c.address || "Sede non indicata")}</small></div><span>›</span></a>`).join("") || empty("Nessuna azienda. Aggiungi il primo cliente.")}</div>`;
});
const companyForm = (c = {}) => `<form class="formgrid" data-form="azienda" data-id="${c.id || ""}">
<label class="span2">Ragione sociale *<input name="name" required maxlength="200" value="${esc(c.name)}"></label><label>Partita IVA<input name="vat" maxlength="30" value="${esc(c.vat)}"></label><label>Settore<input name="sector" maxlength="100" value="${esc(c.sector)}"></label>
<label class="span2">Indirizzo / sede<input name="address" maxlength="250" value="${esc(c.address)}"></label><label>Referente<input name="contact" maxlength="150" value="${esc(c.contact)}"></label><label>Telefono<input type="tel" name="phone" maxlength="40" value="${esc(c.phone)}"></label>
<label class="span2">Email<input type="email" name="email" maxlength="150" value="${esc(c.email)}"></label><label class="span2">Note<textarea name="notes" rows="3" maxlength="2000">${esc(c.notes)}</textarea></label>
<div class="span2"><button class="btn primary">Salva</button> <a class="btn secondary" href="#/aziende${c.id ? "/" + c.id : ""}">Annulla</a></div></form>`;
route(/^\/aziende\/nuova$/, async () => head("CLIENTI", "Nuova azienda") + `<div class="card">${companyForm()}</div>`);
route(/^\/aziende\/(\d+)$/, async ([id]) => {
  const c = await DB.get("companies", +id); if (!c) return notFound();
  const [tasks, dls, docs] = await Promise.all([DB.all("tasks"), DB.all("deadlines"), DB.all("documents")]);
  const mine = a => a.filter(x => x.companyId === c.id);
  return head("CLIENTI", c.name, c.sector || "") + `<div class="card"><dl class="dl"><dt>P. IVA</dt><dd>${esc(c.vat) || "—"}</dd><dt>Sede</dt><dd>${esc(c.address) || "—"}</dd><dt>Referente</dt><dd>${esc(c.contact) || "—"}</dd>
    <dt>Telefono</dt><dd>${c.phone ? `<a class="textlink" href="tel:${esc(c.phone)}">${esc(c.phone)}</a>` : "—"}</dd><dt>Email</dt><dd>${c.email ? `<a class="textlink" href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : "—"}</dd><dt>Note</dt><dd>${esc(c.notes) || "—"}</dd></dl>
    <div class="btnrow"><a class="btn primary" href="#/aziende/${c.id}/modifica">Modifica</a><a class="btn secondary" href="#/modelli?azienda=${c.id}">Crea documento</a><button class="btn danger" data-del="companies:${c.id}:#/aziende" data-cascade="${c.id}">Elimina</button></div></div>
    <div class="card"><h2>Scadenze</h2>${mine(dls).sort((a, b) => a.due.localeCompare(b.due)).map(d => `<div class="listrow"><div class="rowmain"><b>${esc(d.title)}</b><small>${esc(d.category)}</small></div><span class="datebadge">${fmtDate(d.due)}</span></div>`).join("") || empty("Nessuna scadenza.")}</div>
    <div class="card"><h2>Attività</h2>${mine(tasks).map(t => `<div class="listrow"><div class="rowmain"><b>${esc(t.title)}</b><small>${esc(t.status)} · ${esc(t.priority)}</small></div><span class="datebadge">${fmtDate(t.due)}</span></div>`).join("") || empty("Nessuna attività.")}</div>
    <div class="card"><h2>Documenti</h2>${mine(docs).map(d => `<div class="listrow"><div class="rowmain"><b><a class="textlink" href="#" data-open="documents:${d.id}">${esc(d.title)}</a></b><small>${esc(d.category)} · ${esc(d.fileName)}</small></div></div>`).join("") || empty("Nessun documento.")}</div>`;
});
route(/^\/aziende\/(\d+)\/modifica$/, async ([id]) => { const c = await DB.get("companies", +id); return c ? head("CLIENTI", "Modifica azienda") + `<div class="card">${companyForm(c)}</div>` : notFound(); });

/* ---------- ATTIVITA', SCADENZE, DOCUMENTI ---------- */
route(/^\/attivita$/, async (_p, q) => {
  const [tasks, cs] = await Promise.all([DB.all("tasks"), DB.all("companies")]);
  const f = q.get("s") || "Aperta";
  const list = tasks.filter(t => f === "tutte" || t.status === f).sort((a, b) => a.due.localeCompare(b.due));
  return head("GESTIONE", "Attività", "Le cose da fare.") + `<div class="card"><form class="formgrid" data-form="task"><label class="span2">Attività *<input name="title" required maxlength="200"></label>
    <label>Azienda<select name="companyId">${companyOpts(cs)}</select></label><label>Scadenza *<input type="date" name="due" required value="${todayStr()}"></label>
    <label>Priorità<select name="priority">${opt(["Alta", "Media", "Bassa"], "Media")}</select></label><div><button class="btn primary" style="margin-top:20px">＋ Aggiungi</button></div></form></div>
    <div class="tabs">${["Aperta", "Completata", "tutte"].map(s => `<a class="${f === s ? "selected" : ""}" href="#/attivita?s=${s}">${s === "tutte" ? "Tutte" : s + (s === "Aperta" ? "e" : "e")}</a>`).join("")}</div>
    <div class="card">${list.map(t => `<div class="listrow"><button class="checkbtn ${t.status === "Completata" ? "checked" : ""}" data-taskdone="${t.id}" aria-label="Completa">✓</button><div class="rowmain"><b class="${t.status === "Completata" ? "completed" : ""}">${esc(t.title)}</b><small>${esc(compName(cs, t.companyId))} · ${esc(t.priority)}</small></div><span class="datebadge ${t.status === "Aperta" && t.due < todayStr() ? "red" : ""}">${fmtDate(t.due)}</span><button class="iconbtn" data-del="tasks:${t.id}:#/attivita" aria-label="Elimina">×</button></div>`).join("") || empty("Nessuna attività.")}</div>`;
});
route(/^\/scadenze$/, async () => {
  const [dls, cs, items] = await Promise.all([DB.all("deadlines"), DB.all("companies"), agendaItems()]);
  const pers = items.filter(i => i.personal);
  return head("GESTIONE", "Scadenziario", "Le date importanti, collegate alle aziende e ai tuoi titoli.") + `<div class="card"><h2>Registra una scadenza</h2><form class="formgrid" data-form="deadline">
    <label class="span2">Descrizione *<input name="title" required maxlength="200" placeholder="Es. Verifica aggiornamento formazione"></label><label>Azienda<select name="companyId">${companyOpts(cs)}</select></label><label>Data *<input type="date" name="due" required></label>
    <label>Categoria<select name="category">${opt(["RSPP", "RT", "Formazione", "Ambiente", "Contratto", "Generale"], "Generale")}</select></label><label>Note<input name="notes" maxlength="500"></label><div class="span2"><button class="btn primary">＋ Aggiungi scadenza</button></div></form></div>
    ${pers.length ? `<div class="card"><h2>Le scadenze dei miei titoli</h2><p class="muted small">Si modificano in «I miei titoli».</p>${pers.map(listItem).join("")}</div>` : ""}
    <div class="card"><div class="legend">${pill("Scaduta", "red")}${pill("Entro 30 giorni", "amber")}${pill("Futura", "green")}</div>${dls.sort((a, b) => a.due.localeCompare(b.due)).map(d => { const dd = daysBetween(todayStr(), d.due); return `<div class="listrow"><span class="calendaricon">◷</span><div class="rowmain"><b>${esc(d.title)}</b><small>${esc(compName(cs, d.companyId))} · ${esc(d.category)}${d.notes ? " · " + esc(d.notes) : ""}</small></div><span class="datebadge ${dd < 0 ? "red" : dd <= 30 ? "amber" : ""}">${fmtDate(d.due)}</span><button class="iconbtn" data-del="deadlines:${d.id}:#/scadenze" aria-label="Elimina">×</button></div>`; }).join("") || empty("Nessuna scadenza registrata.")}</div>`;
});
route(/^\/documenti$/, async () => {
  const [docs, cs] = await Promise.all([DB.all("documents"), DB.all("companies")]);
  return head("GESTIONE", "Documenti aziende", "Archivio dei documenti dei clienti (i tuoi titoli personali stanno in «I miei titoli»).") +
    `<div class="card"><form class="formgrid" data-form="docazienda"><label class="span2">Azienda *<select name="companyId" required><option value="">Seleziona azienda</option>${cs.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join("")}</select></label>
    <label>Titolo *<input name="title" required maxlength="200"></label><label>Categoria<select name="category">${opt(["Sicurezza", "Ambiente", "Contratto", "Formazione", "Altro"], "Altro")}</select></label>
    <label class="span2">File * (${COMPANY_DOC_EXT.join(", ")}; max 15 MB)<input type="file" name="file" required></label><div class="span2"><button class="btn primary">Carica</button></div></form></div>
    <div class="card">${docs.map(d => `<div class="listrow"><span class="fileicon">▤</span><div class="rowmain"><b><a class="textlink" href="#" data-open="documents:${d.id}">${esc(d.title)}</a></b><small>${esc(compName(cs, d.companyId))} · ${esc(d.category)} · ${fmtDate(d.at.slice(0, 10))}</small></div><button class="iconbtn" data-del="documents:${d.id}:#/documenti" aria-label="Elimina">×</button></div>`).join("") || empty("Nessun documento caricato.")}</div>`;
});
route(/^\/agenda$/, async () => {
  const items = await agendaItems();
  return head("GESTIONE", "Agenda", "Attività aperte, scadenze e date dei tuoi titoli in ordine cronologico.", `<a class="btn secondary" href="#/impostazioni">Calendario iPhone</a>`) + `<div class="card">${items.map(listItem).join("") || empty("L'agenda è vuota.")}</div>`;
});

/* ---------- MODELLI ---------- */
route(/^\/modelli$/, async (_p, q) => head("STRUMENTI", "Modelli di documento", "Bozze da compilare, stampare o scaricare in formato Word. Vanno sempre verificate e adattate.") +
  `<section class="card menulist">${Object.entries(MODELS).map(([s, m]) => `<a href="#/modelli/${s}${q.get("azienda") ? "?azienda=" + q.get("azienda") : ""}"><span><b>${esc(m.title)}</b><br><small class="muted">${esc(m.desc)}</small></span><span>›</span></a>`).join("")}</section>
  <p class="disclaimer">I modelli non sono modulistica ufficiale. I campi vuoti restano come righe da completare a mano.</p>`);
route(/^\/modelli\/([\w-]+)$/, async ([slug], q) => {
  const m = MODELS[slug]; if (!m) return notFound();
  const cs = await DB.all("companies"); const c = cs.find(x => x.id === +q.get("azienda")) || null;
  const pre = { data: todayStr(), ...(c ? { azienda: c.name, sede: c.address || "", datore: c.contact || "" } : {}) };
  return head(`<a href="#/modelli">MODELLI</a>`, m.title, m.desc) + `<div class="card"><label class="small muted">Precompila con i dati di un'azienda<select data-nav="azienda" style="margin:5px 0 14px"><option value="">— nessuna —</option>${cs.map(x => `<option value="${x.id}" ${c && c.id === x.id ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>
    <form class="formgrid" data-form="modello" data-id="${slug}">${m.fields.map(([n, l, k]) => `<label class="${k === "textarea" ? "span2" : ""}">${esc(l)}${k === "textarea" ? `<textarea name="${n}" rows="3" maxlength="2000">${esc(pre[n])}</textarea>` : `<input name="${n}" type="${k}" maxlength="2000" value="${esc(pre[n])}">`}</label>`).join("")}
    <div class="span2"><button class="btn primary">Anteprima</button></div></form></div><div id="preview"></div>`;
});

/* ---------- CERCA ---------- */
route(/^\/cerca$/, async (_p, q) => {
  const t = (q.get("q") || "").trim().toLowerCase();
  let out = head("RICERCA", "Cerca ovunque", "Manuale, titoli, aziende, documenti, attività, scadenze e notizie.") + `<form class="searchrow" data-form="globalsearch"><input type="search" name="q" value="${esc(q.get("q") || "")}" placeholder="Es. DVR, nome azienda, FIR…" autofocus><button class="btn primary">Cerca</button></form>`;
  if (!t) return out; if (t.length < 2) return out + empty("Scrivi almeno 2 caratteri.");
  const has = (...f) => f.join(" ").toLowerCase().includes(t);
  const [pers, cs, docs, tasks, dls, news] = await Promise.all(["personal", "companies", "documents", "tasks", "deadlines", "news"].map(s => DB.all(s)));
  const sec = (title, arr, fn) => arr.length ? `<section class="card"><h2>${title} (${arr.length})</h2>${arr.slice(0, 20).map(fn).join("")}</section>` : "";
  const man = Object.entries(MANUAL.topics).filter(([, x]) => has(x.title, x.summary, x.keywords.join(" "), ...Object.values(x.sections).map(flat)));
  const res = [
    man.length ? `<section class="card topiclist"><h2>Manuale (${man.length})</h2>${man.slice(0, 15).map(([s, x]) => `<a href="#/manuale/${s}"><b>${esc(x.title)}</b><small>${esc(x.summary)}</small></a>`).join("")}</section>` : "",
    sec("I miei titoli", pers.filter(p => has(p.title, p.issuer, p.notes, p.category)), p => `<a class="listrow" href="#/titoli/${p.id}"><div class="rowmain"><b>${esc(p.title)}</b><small>${esc(p.category)}${p.expiry ? " · scade " + fmtDate(p.expiry) : ""}</small></div></a>`),
    sec("Aziende", cs.filter(c => has(c.name, c.vat, c.sector, c.contact, c.notes)), c => `<a class="listrow" href="#/aziende/${c.id}"><div class="rowmain"><b>${esc(c.name)}</b><small>${esc(c.sector)}</small></div></a>`),
    sec("Documenti aziende", docs.filter(d => has(d.title)), d => `<a class="listrow" href="#/documenti"><div class="rowmain"><b>${esc(d.title)}</b><small>${esc(compName(cs, d.companyId))}</small></div></a>`),
    sec("Attività", tasks.filter(x => has(x.title)), x => `<a class="listrow" href="#/attivita"><div class="rowmain"><b>${esc(x.title)}</b><small>${esc(x.status)} · ${fmtDate(x.due)}</small></div></a>`),
    sec("Scadenze", dls.filter(x => has(x.title, x.notes)), x => `<a class="listrow" href="#/scadenze"><div class="rowmain"><b>${esc(x.title)}</b><small>${esc(x.category)} · ${fmtDate(x.due)}</small></div></a>`),
    sec("Notizie", news.filter(n => has(n.title, n.summary, n.notes)), n => `<a class="listrow" href="#/novita"><div class="rowmain"><b>${esc(n.title)}</b><small>${esc(n.sourceName)}</small></div></a>`)].filter(Boolean);
  return out + (res.join("") || empty("Nessun risultato."));
});

/* ---------- ALTRO / IMPOSTAZIONI ---------- */
route(/^\/altro$/, async () => head("MENU", "Altro", "Tutte le altre sezioni.") + `<section class="card menulist">
<a href="#/attivita"><span>☷ Attività</span><span>›</span></a><a href="#/scadenze"><span>◷ Scadenze</span><span>›</span></a><a href="#/documenti"><span>▤ Documenti aziende</span><span>›</span></a><a href="#/agenda"><span>▧ Agenda</span><span>›</span></a>
<a href="#/modelli"><span>✎ Modelli di documento</span><span>›</span></a><a href="#/cerca"><span>⌕ Cerca ovunque</span><span>›</span></a><a href="#/impostazioni"><span>⚙ Impostazioni e backup</span><span>›</span></a></section>`);
route(/^\/impostazioni$/, async () => {
  const useProxy = (await DB.getMeta("useProxy")) !== false, lastBackup = await DB.getMeta("lastBackup");
  const persisted = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : false;
  let usage = ""; try { const e = await navigator.storage.estimate(); usage = `${(e.usage / 1048576).toFixed(1)} MB usati`; } catch { }
  const perm = "Notification" in window ? Notification.permission : "non supportate";
  const standalone = window.navigator.standalone || matchMedia("(display-mode: standalone)").matches;
  return head("SISTEMA", "Impostazioni e backup", "I dati sono solo su questo iPhone.") +
    `${standalone ? "" : `<div class="warningbox"><b>Installa l'app.</b> In Safari tocca Condividi → «Aggiungi alla schermata Home». Solo così iOS conserva i dati in modo affidabile.</div>`}
    <div class="card"><h2>Copia di sicurezza</h2><p class="muted small">Ultima copia: ${lastBackup ? esc(new Date(lastBackup).toLocaleString("it-IT")) : "mai"}. Il file contiene tutti i dati e gli allegati: conservalo in un posto sicuro (es. app File / iCloud Drive).</p>
    <div class="btnrow"><button class="btn primary" data-backup>Esporta backup</button><label class="btn secondary">Ripristina da file<input type="file" accept=".json,application/json" data-restore hidden></label></div></div>
    <div class="card"><h2>Calendario dell'iPhone</h2><p class="muted small">Esporta scadenze, attività e date dei titoli come file calendario con promemoria (7 giorni prima, il giorno prima e il giorno stesso). È il modo per ricevere avvisi anche con l'app chiusa. Dopo l'importazione le date non si aggiornano da sole: riesporta se le cambi.</p><button class="btn primary" data-ics>Esporta nel Calendario</button></div>
    <div class="card"><h2>Avvisi</h2><p class="muted small">Stato permesso notifiche: <b>${esc(perm)}</b>. Con l'app aperta mostro un avviso per le scadenze entro 7 giorni. iOS non permette notifiche push con l'app chiusa senza un server: per quello usa il Calendario.</p><button class="btn secondary" data-notif>Attiva avvisi all'apertura</button></div>
    <div class="card"><h2>Aggiornamenti</h2><label class="check"><input type="checkbox" data-proxy ${useProxy ? "checked" : ""}> Se un sito blocca la lettura, prova tramite un servizio pubblico di inoltro (vede solo gli indirizzi pubblici delle fonti, mai i tuoi dati)</label>
    <p class="muted small">Controllo automatico all'apertura se sono passate più di 6 ore.</p></div>
    <div class="card"><h2>Archiviazione</h2><p class="muted small">${esc(usage)} · conservazione protetta dal sistema: <b>${persisted ? "sì" : "non garantita"}</b>.</p><button class="btn secondary" data-persist>Richiedi conservazione protetta</button></div>
    <div class="card"><h2>Zona pericolosa</h2><button class="btn danger" data-wipe>Cancella tutti i miei dati</button></div>
    <div class="warningbox"><b>Limiti</b><ul><li>Nessun server: se cancelli l'app o i dati del sito, i dati vanno persi. Fai il backup.</li><li>Nessuna password interna: la protezione è il blocco dell'iPhone.</li><li>Gli aggiornamenti si leggono solo con la rete e solo da siti che lo consentono.</li></ul></div><p class="muted small">ProManager ${VERSION}</p>`;
});
const notFound = () => head("ERRORE", "Pagina non trovata") + `<div class="card"><a class="btn primary" href="#/">Torna alla home</a></div>`;
