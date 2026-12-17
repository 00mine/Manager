/* Modelli (bozze) di documento: blocchi neutri con campi da completare. Non sono modulistica ufficiale. */
const BLANK = "________________";
const MODEL_DISCLAIMER = "Bozza generata da ProManager: da verificare e adattare alla situazione concreta. Non costituisce consulenza legale.";
const vv = (d, k) => ((d[k] || "").trim() || BLANK);
const fd = s => (s && validDate(s)) ? fmtDate(s) : BLANK;
const rows = n => Array.from({ length: n }, () => [BLANK, BLANK, BLANK, BLANK]);
const F_AZ = ["azienda", "Azienda / committente", "text"], F_SEDE = ["sede", "Sede / luogo di lavoro", "text"],
  F_LUOGO = ["luogo", "Luogo di redazione", "text"], F_DATA = ["data", "Data", "date"], F_AUT = ["autore", "Redatto da", "text"];

const MODELS = {
  "nomina-rspp": { title: "Designazione RSPP", desc: "Lettera con cui il datore di lavoro designa l'RSPP (art. 17 c.1 lett. b).",
    fields: [F_AZ, F_SEDE, ["datore", "Datore di lavoro", "text"], ["rspp", "RSPP designato", "text"], ["tipo", "Interno / esterno", "text"], ["decorrenza", "Decorrenza", "date"], ["note", "Durata / note", "text"], F_LUOGO, F_DATA],
    build: d => [["title", "Designazione del Responsabile del Servizio di Prevenzione e Protezione (RSPP)"],
      ["p", `Azienda: ${vv(d, "azienda")} – Sede: ${vv(d, "sede")}`],
      ["p", `Il sottoscritto ${vv(d, "datore")}, in qualità di datore di lavoro, ai sensi dell'art. 17, comma 1, lett. b) del D.Lgs. 81/2008,`],
      ["h", "DESIGNA"], ["p", `${vv(d, "rspp")} quale Responsabile del Servizio di Prevenzione e Protezione (${vv(d, "tipo")}).`],
      ["p", "Il designato dichiara di possedere le capacità e i requisiti professionali previsti dall'art. 32 del D.Lgs. 81/2008 e allega i relativi attestati di formazione."],
      ["p", "Il designato svolge i compiti del servizio di prevenzione e protezione previsti dall'art. 33 del D.Lgs. 81/2008, nei limiti del presente incarico. La responsabilità degli obblighi del datore di lavoro non delegabili resta in capo al datore di lavoro."],
      ["p", "Il datore di lavoro fornisce al servizio le informazioni previste dall'art. 18, comma 2."],
      ["p", `Decorrenza: ${fd(d.decorrenza)}. Durata / note: ${vv(d, "note")}`], ["p", `${vv(d, "luogo")}, ${fd(d.data)}`],
      ["sig", ["Il datore di lavoro", "Per accettazione: il designato"]]] },
  "verbale-sopralluogo": { title: "Verbale di sopralluogo", desc: "Rilievi, priorità, azioni e verifica del sopralluogo precedente.",
    fields: [F_AZ, F_SEDE, F_DATA, F_AUT, ["presenti", "Presenti", "text"], ["aree", "Aree / reparti visitati", "textarea"], ["esito_prec", "Esito rilievi precedenti", "textarea"]],
    build: d => [["title", "Verbale di sopralluogo"], ["p", `Azienda: ${vv(d, "azienda")} – Luogo: ${vv(d, "sede")} – Data: ${fd(d.data)}`],
      ["p", `Redatto da: ${vv(d, "autore")} – Presenti: ${vv(d, "presenti")}`], ["p", `Aree / reparti visitati: ${vv(d, "aree")}`],
      ["h", "Rilievi"], ["table", ["N.", "Rilievo", "Priorità", "Azione / responsabile / termine"], rows(8)],
      ["h", "Esito dei rilievi del sopralluogo precedente"], ["p", vv(d, "esito_prec")], ["sig", ["Redatto da", "Per presa visione (datore di lavoro / referente)"]]] },
  "riunione-periodica": { title: "Riunione periodica (art. 35)", desc: "Verbale con gli argomenti dell'art. 35 c.2 e le azioni decise.",
    fields: [F_AZ, F_SEDE, F_LUOGO, F_DATA, ["datore", "Datore di lavoro / rappresentante", "text"], ["rspp", "RSPP", "text"], ["mc", "Medico competente", "text"], ["rls", "RLS", "text"], ["altri", "Altri partecipanti", "text"], ["sintesi", "Sintesi della discussione", "textarea"]],
    build: d => [["title", "Verbale della riunione periodica di prevenzione e protezione (art. 35 D.Lgs. 81/2008)"],
      ["p", `Azienda: ${vv(d, "azienda")} – Sede: ${vv(d, "sede")} – Data: ${fd(d.data)} – Luogo: ${vv(d, "luogo")}`], ["h", "Partecipanti"],
      ["li", `Datore di lavoro o suo rappresentante: ${vv(d, "datore")}`], ["li", `RSPP: ${vv(d, "rspp")}`], ["li", `Medico competente: ${vv(d, "mc")}`],
      ["li", `Rappresentante dei lavoratori per la sicurezza: ${vv(d, "rls")}`], ["li", `Altri: ${vv(d, "altri")}`], ["h", "Argomenti trattati (art. 35, comma 2)"],
      ["li", "a) Documento di valutazione dei rischi: stato e aggiornamenti."], ["li", "b) Andamento degli infortuni e delle malattie professionali e della sorveglianza sanitaria."],
      ["li", "c) Criteri di scelta, caratteristiche tecniche ed efficacia dei dispositivi di protezione individuale."], ["li", "d) Programmi di informazione e formazione dei dirigenti, preposti e lavoratori."],
      ["h", "Sintesi della discussione"], ["p", vv(d, "sintesi")], ["h", "Decisioni e azioni"], ["table", ["N.", "Decisione / azione", "Responsabile", "Termine"], rows(5)],
      ["sig", ["Il verbalizzante", "Il datore di lavoro"]]] },
  "info-rischi-appaltatore": { title: "Informazione rischi all'appaltatore", desc: "Lettera di informazione dell'art. 26 c.1 lett. b.",
    fields: [F_AZ, ["appaltatore", "Appaltatore / lavoratore autonomo", "text"], F_SEDE, ["oggetto", "Oggetto dei lavori", "text"], ["periodo", "Periodo", "text"], ["rischi", "Rischi specifici dell'ambiente", "textarea"], ["misure", "Misure di prevenzione ed emergenza", "textarea"], ["referente", "Referente del committente", "text"], ["duvri", "DUVRI (allegato / non dovuto / da verificare)", "text"], F_LUOGO, F_DATA],
    build: d => [["title", "Informazione sui rischi specifici dell'ambiente di lavoro (art. 26 D.Lgs. 81/2008)"],
      ["p", `Da: ${vv(d, "azienda")} (committente) – A: ${vv(d, "appaltatore")} (appaltatore / lavoratore autonomo)`],
      ["p", `Oggetto dei lavori: ${vv(d, "oggetto")} – Luogo: ${vv(d, "sede")} – Periodo: ${vv(d, "periodo")}`],
      ["p", "In relazione ai lavori affidati, il committente fornisce informazioni sui rischi specifici esistenti nell'ambiente in cui l'appaltatore è destinato ad operare e sulle misure di prevenzione e di emergenza adottate in relazione alla propria attività (art. 26, comma 1, lett. b)."],
      ["h", "Rischi specifici dell'ambiente"], ["p", vv(d, "rischi")], ["h", "Misure di prevenzione e di emergenza"], ["p", vv(d, "misure")],
      ["h", "Referenti e coordinamento"], ["p", `Referente del committente: ${vv(d, "referente")}. Le parti cooperano all'attuazione delle misure di prevenzione e si coordinano sugli interventi, informandosi reciprocamente (art. 26, comma 2).`],
      ["p", `DUVRI: ${vv(d, "duvri")}`], ["p", `${vv(d, "luogo")}, ${fd(d.data)}`], ["sig", ["Per il committente", "Per ricevuta: l'appaltatore"]]] },
  "coordinamento-cantiere": { title: "Riunione di coordinamento in cantiere", desc: "Verbale del CSE: presenti, interferenze, prescrizioni.",
    fields: [["azienda", "Cantiere / committente", "text"], ["sede", "Indirizzo del cantiere", "text"], F_DATA, ["autore", "Coordinatore per l'esecuzione", "text"], ["affidataria", "Impresa affidataria", "text"], ["lavorazioni", "Lavorazioni in corso e previste", "textarea"], ["interferenze", "Interferenze e misure", "textarea"]],
    build: d => [["title", "Verbale di riunione di coordinamento in cantiere"], ["p", `Cantiere: ${vv(d, "azienda")} – Indirizzo: ${vv(d, "sede")} – Data: ${fd(d.data)}`],
      ["p", `Coordinatore per l'esecuzione: ${vv(d, "autore")} – Impresa affidataria: ${vv(d, "affidataria")}`], ["h", "Presenti"], ["table", ["Impresa / ruolo", "Nominativo", "Firma", "Note"], rows(6)],
      ["h", "Lavorazioni in corso e previste"], ["p", vv(d, "lavorazioni")], ["h", "Interferenze e misure di coordinamento"], ["p", vv(d, "interferenze")],
      ["h", "Decisioni e prescrizioni"], ["table", ["N.", "Prescrizione", "Impresa / responsabile", "Termine"], rows(5)],
      ["p", "Riferimenti: coordinamento e cooperazione tra le imprese (art. 92 D.Lgs. 81/2008) e PSC del cantiere."], ["sig", ["Il coordinatore per l'esecuzione", "Per l'impresa affidataria"]]] },
  "checklist-cantiere": { title: "Checklist sopralluogo cantiere", desc: "Elenco di controllo da stampare e compilare in cantiere.",
    fields: [["azienda", "Cantiere / committente", "text"], ["sede", "Indirizzo del cantiere", "text"], F_DATA, ["autore", "Redatta da", "text"], ["note", "Note e prescrizioni", "textarea"]],
    build: d => [["title", "Checklist di sopralluogo in cantiere"], ["p", `Cantiere: ${vv(d, "azienda")} – Indirizzo: ${vv(d, "sede")} – Data: ${fd(d.data)} – Redatta da: ${vv(d, "autore")}`],
      ["table", ["Voce", "Sì", "No", "N/A / note"], ["Recinzione e segnaletica di cantiere", "Notifica preliminare esposta (se dovuta)", "PSC e POS presenti e aggiornati", "Viabilità e separazione mezzi / pedoni", "Ponteggi e opere provvisionali: montaggio e parapetti", "Scavi: protezioni, accessi, distanza dai cigli", "Lavori in quota: protezioni collettive e DPI anticaduta", "Impianto elettrico di cantiere e messa a terra", "Macchine e attrezzature: libretti, verifiche, conducenti formati", "Sollevamento carichi: gru e mezzi, piano di sollevamento", "Depositi, stoccaggi, sostanze pericolose", "Presidi antincendio e di primo soccorso, numeri di emergenza", "Servizi igienico-assistenziali", "Tessere di riconoscimento e personale presente in elenco", "Imprese e lavoratori autonomi: documentazione di idoneità", "Prescrizioni del sopralluogo precedente: chiuse?"].map(x => ["☐ " + x, "☐", "☐", ""])],
      ["h", "Note e prescrizioni"], ["p", vv(d, "note")], ["sig", ["Redatta da"]]] },
};
function renderBlocksHTML(blocks) {
  return blocks.concat([["foot", MODEL_DISCLAIMER]]).map(b => {
    switch (b[0]) {
      case "title": return `<h1>${esc(b[1])}</h1>`;
      case "h": return `<h2>${esc(b[1])}</h2>`;
      case "p": return `<p>${esc(b[1])}</p>`;
      case "li": return `<p class="li">• ${esc(b[1])}</p>`;
      case "table": return `<table><tr>${b[1].map(h => `<th>${esc(h)}</th>`).join("")}</tr>${b[2].map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</table>`;
      case "sig": return `<div class="sig">${b[1].map(l => `<div>${esc(l)}</div>`).join("")}</div>`;
      default: return `<p class="foot">${esc(b[1])}</p>`;
    }
  }).join("");
}
// Word apre senza problemi un file HTML salvato come .doc
function modelToDoc(title, html) {
  const doc = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>${esc(title)}</title><style>body{font-family:Calibri,Arial;font-size:11pt}table{border-collapse:collapse;width:100%}td,th{border:1px solid #444;padding:5px}.sig div{display:inline-block;width:45%;margin-top:40px;border-top:1px solid #000}.foot{font-size:8pt;font-style:italic}</style></head><body>${html}</body></html>`;
  return new Blob(["﻿", doc], { type: "application/msword" });
}
