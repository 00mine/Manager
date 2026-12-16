/* Lettura delle fonti pubbliche. Funziona solo con la rete e solo quando l'app e' aperta.
   Nessuna notizia viene inventata: se una fonte non risponde, restano le notizie gia' salvate. */
const IT_MONTHS = ["gennaio","febbraio","marzo","aprile","maggio","giugno","luglio","agosto","settembre","ottobre","novembre","dicembre"];
const PROXIES = [u => "https://api.allorigins.win/raw?url=" + encodeURIComponent(u), u => "https://corsproxy.io/?" + encodeURIComponent(u)];

function parseDate(v) {
  v = (v || "").trim(); if (!v) return "";
  let m = v.match(/^(\d{4}-\d{2}-\d{2})/); if (m) return m[1];
  m = v.toLowerCase().match(/([a-zà]+)\s+(\d{1,2}),\s*(\d{4})/);
  if (m && IT_MONTHS.includes(m[1])) return `${m[3]}-${pad(IT_MONTHS.indexOf(m[1]) + 1)}-${pad(+m[2])}`;
  m = v.match(/(\d{2})\/(\d{2})\/(\d{4})/); if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  const d = new Date(v); return isNaN(d) ? "" : isoDate(d);
}
const stripTags = s => (s || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

async function fetchWithTimeout(url, ms = 15000) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal, cache: "no-store", credentials: "omit" });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const text = await r.text();
    if (text.length > 3_000_000) throw new Error("risposta troppo grande");
    return text;
  } finally { clearTimeout(t); }
}
async function getSourceText(url, useProxy) {
  try { return { text: await fetchWithTimeout(url), via: "diretto" }; }
  catch (e) {
    if (!useProxy) throw new Error("fonte non raggiungibile dal browser (probabile blocco CORS): " + e.message);
    let last = e;
    for (const p of PROXIES) {
      try { return { text: await fetchWithTimeout(p(url)), via: "proxy pubblico" }; } catch (e2) { last = e2; }
    }
    throw new Error("fonte non raggiungibile anche tramite proxy: " + last.message);
  }
}
function parseFeed(text) {
  if (/<!ENTITY/i.test(text) || /<!DOCTYPE[^>]*\[/i.test(text.slice(0, 4096))) throw new Error("feed XML con entita' non accettato");
  const doc = new DOMParser().parseFromString(text, "text/xml");
  if (doc.querySelector("parsererror")) throw new Error("feed non valido");
  const items = [];
  for (const it of doc.getElementsByTagName("*")) {
    const tag = it.localName; if (tag !== "item" && tag !== "entry") continue;
    const f = {}; for (const c of it.children) if (!(c.localName in f)) f[c.localName] = c;
    const tx = n => (f[n] ? f[n].textContent.trim() : "");
    let link = tx("link"); if (!link && f.link) link = f.link.getAttribute("href") || "";
    if (tag === "entry") for (const c of it.children) if (c.localName === "link" && (c.getAttribute("rel") || "alternate") === "alternate") link = c.getAttribute("href") || link;
    const title = stripTags(tx("title"));
    const uid = tx("guid") || tx("id") || link;
    const summary = stripTags(tx("description") || tx("summary") || tx("content"));
    const published = parseDate(tx("pubDate") || tx("published") || tx("updated") || tx("date"));
    link = safeUrl(link);
    if (title && link) items.push({ uid: uid || link, title: title.slice(0, 300), link, summary: summary.slice(0, 1200), published });
  }
  return items;
}
function pyRegex(p) { let flags = ""; if (p.startsWith("(?i)")) { p = p.slice(4); flags = "i"; } return new RegExp(p, flags); }
function parseHtmlLinks(html, baseUrl, pattern, titleFromUrl) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const rx = pyRegex(pattern), seen = new Set(), items = [];
  for (const a of doc.querySelectorAll("a[href]")) {
    const text = (a.textContent || "").replace(/\s+/g, " ").trim();
    if (text.length < 15 && !titleFromUrl) continue;
    let full; try { full = new URL(a.getAttribute("href").split("#")[0], baseUrl).href; } catch { continue; }
    if (!safeUrl(full) || !rx.test(full) || full.replace(/\/$/, "") === baseUrl.replace(/\/$/, "") || seen.has(full)) continue;
    seen.add(full);
    const dm = text.match(/(\d{2}\/\d{2}\/\d{4})/);
    let title = text.slice(0, 300), summary = "", published = dm ? parseDate(dm[1]) : "";
    if (titleFromUrl) {
      const fm = full.match(/[/-](Circ|Del)(\d+)[_.](\d{2})\.(\d{2})\.(\d{4})/); if (!fm) continue;
      title = `${fm[1] === "Circ" ? "Circolare" : "Delibera"} n. ${+fm[2]} del ${fm[3]}/${fm[4]}/${fm[5]} (Albo Gestori Ambientali)`;
      summary = "Apri il documento per leggere l'oggetto: l'app ricava solo numero e data dal nome del file.";
      published = `${fm[5]}-${fm[4]}-${fm[3]}`;
    }
    items.push({ uid: full, title, link: full, summary, published });
  }
  return items;
}
function classify(src, cfg, item) {
  const text = (item.title + " " + item.summary).toLowerCase();
  let category = src.category;
  if (cfg.eventWords.some(w => text.includes(w)) && !["decreto", "legge", "circolare"].some(w => text.includes(w))) category = "eventi";
  else if (cfg.obligationWords.some(w => text.includes(w))) category = "obblighi";
  const profs = new Set((src.professions || "").split(",").filter(Boolean));
  for (const [p, words] of Object.entries(cfg.professionKeywords)) if (words.some(w => text.includes(w))) profs.add(p);
  return [category, [...profs].sort().join(",")];
}
async function syncSource(src, cfg, useProxy) {
  const { text, via } = await getSourceText(src.url, useProxy);
  let items = src.kind === "rss" ? parseFeed(text) : parseHtmlLinks(text, src.url, src.link_pattern, !!src.title_from_url);
  const kws = (src.keywords || []).map(k => k.toLowerCase());
  if (kws.length) items = items.filter(i => kws.some(k => (i.title + " " + i.summary).toLowerCase().includes(k)));
  items = items.slice(0, 60);
  let added = 0;
  for (const it of items) {
    const [category, professions] = classify(src, cfg, it);
    const ok = await DB.addNews({ uid: src.key + "|" + it.uid, source: src.key, sourceName: src.name, title: it.title, link: it.link,
      summary: it.summary, published: it.published, category, professions, fetchedAt: new Date().toISOString(),
      read: false, favorite: false, nature: "da verificare", deadline: "", notes: "" });
    if (ok) added++;
  }
  return { added, total: items.length, via };
}
async function syncAll(cfg, onProgress) {
  const useProxy = (await DB.getMeta("useProxy")) !== false;
  const status = (await DB.getMeta("sourceStatus")) || {};
  let added = 0, ok = 0, failed = 0;
  for (const src of cfg.sources) {
    onProgress && onProgress(src.name);
    try {
      const r = await syncSource(src, cfg, useProxy);
      added += r.added; ok++; status[src.key] = { at: new Date().toISOString(), ok: true, msg: `${r.total} voci lette (${r.via}), ${r.added} nuove` };
    } catch (e) { failed++; status[src.key] = { at: new Date().toISOString(), ok: false, msg: String(e.message || e).slice(0, 200) }; }
  }
  await DB.setMeta("sourceStatus", status);
  await DB.setMeta("lastSync", new Date().toISOString());
  return { added, ok, failed };
}
