import { db, uid } from './db.js';
import { parseTicket, minutesShift, titleCase } from './parser.js';
import { loadPdf, extractText, findQr, renderAllPages } from './pdftools.js';
import * as N from './notify.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const TYPES = {
  firmacopie: { label: 'Firmacopie', cls: 't-firma' },
  incontro: { label: 'Incontro', cls: 't-incontro' },
  panel: { label: 'Panel', cls: 't-panel' },
  workshop: { label: 'Workshop', cls: 't-workshop' },
  showcase: { label: 'Show', cls: 't-show' },
  altro: { label: 'Evento', cls: 't-altro' },
};
const GIORNI = ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'];
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];

const state = { events: [], view: 'now', alerts: { ...N.DEFAULT_ALERTS }, stack: [] };

/* ---------- tempo ---------- */
const toDate = (date, time) => {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = (time || '00:00').split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm);
};
const win = (ev) => ({
  open: toDate(ev.date, ev.queueOpen || ev.start),
  start: toDate(ev.date, ev.start),
  close: ev.queueClose ? toDate(ev.date, ev.queueClose) : null,
  end: toDate(ev.date, ev.end || minutesShift(ev.start, 60)),
});
const dayLabel = (date) => {
  const d = toDate(date);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const diff = Math.round((d - today) / 86400000);
  const base = `${GIORNI[d.getDay()]} ${d.getDate()} ${MESI[d.getMonth()]}`;
  return diff === 0 ? `Oggi · ${base}` : diff === 1 ? `Domani · ${base}` : base;
};
function dur(ms) {
  const m = Math.max(0, Math.round(ms / 60000));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60), r = m % 60;
  if (h < 24) return r ? `${h} h ${r} min` : `${h} h`;
  const g = Math.floor(h / 24);
  return g === 1 ? '1 giorno' : `${g} giorni`;
}
function status(ev, now = new Date()) {
  const w = win(ev);
  if (ev.done) return { k: 'done', text: 'Fatto ✓' };
  if (now >= w.end) return { k: 'past', text: 'Concluso' };
  if (ev.queueOpen) {
    if (now < w.open) return { k: 'soon', text: `Fila apre tra ${dur(w.open - now)}` };
    if (w.close && now < w.close) return { k: 'live', text: `Fila aperta · chiude tra ${dur(w.close - now)}` };
    if (!w.close && now < w.start) return { k: 'live', text: `Fila aperta · inizia tra ${dur(w.start - now)}` };
    return { k: 'closed', text: 'Fila chiusa · in corso' };
  }
  if (now < w.start) return { k: 'soon', text: `Inizia tra ${dur(w.start - now)}` };
  return { k: 'live', text: `In corso · finisce tra ${dur(w.end - now)}` };
}
const sorted = (list) => [...list].sort((a, b) => win(a).open - win(b).open);

/* ---------- conflitti ---------- */
function conflicts(events) {
  const map = new Map();
  const add = (id, msg) => (map.get(id) || map.set(id, []).get(id)).push(msg);
  const list = sorted(events.filter((e) => e.date && e.start && !e.done));
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      if (a.date !== b.date) continue;
      const wa = win(a), wb = win(b);
      const nameA = a.author || a.title, nameB = b.author || b.title;
      if (wa.open < wb.end && wb.open < wa.end) {
        add(a.id, { lvl: 'bad', text: `Si sovrappone con ${nameB} (${b.queueOpen || b.start}–${b.end})` });
        add(b.id, { lvl: 'bad', text: `Si sovrappone con ${nameA} (${a.queueOpen || a.start}–${a.end})` });
      } else {
        const gap = (wb.open - wa.end) / 60000;
        if (gap >= 0 && gap < 20) {
          add(b.id, { lvl: 'warn', text: `Solo ${Math.round(gap)} min dopo ${nameA}` });
          add(a.id, { lvl: 'warn', text: `Solo ${Math.round(gap)} min prima di ${nameB}` });
        }
      }
    }
  }
  return map;
}

/* ---------- dati ---------- */
async function reload() {
  state.events = await db.allEvents();
}
async function saveEvent(ev, { schedule = true } = {}) {
  ev.updated = Date.now();
  await db.putEvent(ev);
  const i = state.events.findIndex((e) => e.id === ev.id);
  i >= 0 ? (state.events[i] = ev) : state.events.push(ev);
  if (schedule) await N.scheduleFor(ev, state.alerts).catch(() => {});
}
async function removeEvent(ev) {
  await N.cancelFor(ev).catch(() => {});
  await db.deleteEvent(ev.id);
  if (ev.pdfId) await db.deletePdf(ev.pdfId);
  state.events = state.events.filter((e) => e.id !== ev.id);
}

/* ---------- render principale ---------- */
function render() {
  const main = $('#main');
  document.querySelectorAll('.nav button').forEach((b) => b.classList.toggle('on', b.dataset.view === state.view));
  $('#fab').hidden = state.view === 'settings';
  if (state.view === 'now') main.innerHTML = viewNow();
  else if (state.view === 'schedule') main.innerHTML = viewSchedule();
  else main.innerHTML = viewSettings();
}

function chip(ev) {
  const t = TYPES[ev.type] || TYPES.altro;
  return `<span class="chip ${t.cls}">${t.label}</span>`;
}
function timesRow(ev) {
  const parts = [];
  if (ev.queueOpen) parts.push(`<div><small>Fila apre</small><b>${ev.queueOpen}</b></div>`);
  parts.push(`<div><small>Inizio</small><b>${esc(ev.start || '–')}</b></div>`);
  if (ev.queueClose) parts.push(`<div class="hot"><small>Fila chiude</small><b>${ev.queueClose}</b></div>`);
  parts.push(`<div><small>Fine</small><b>${esc(ev.end || '–')}</b></div>`);
  return `<div class="times">${parts.join('')}</div>`;
}

function emptyState() {
  return `<div class="empty">
    <div class="empty-mark">🎟️</div>
    <h2>Nessun evento</h2>
    <p>Importa i PDF dei biglietti: data, orari, luogo e QR vengono letti in automatico.</p>
    <button class="btn primary big" data-act="import">Importa biglietti PDF</button>
    <button class="btn ghost" data-act="manual">Aggiungi a mano</button>
  </div>`;
}

function viewNow() {
  if (!state.events.length) return emptyState();
  const now = new Date();
  const conf = conflicts(state.events);
  const upcoming = sorted(state.events.filter((e) => !e.done && e.date && win(e).end > now));
  const review = state.events.filter((e) => e.needsReview);
  let html = '';
  if (review.length)
    html += `<button class="banner warn" data-act="goto-schedule">⚠️ ${review.length} ${review.length === 1 ? 'biglietto da controllare' : 'biglietti da controllare'}: alcuni dati non sono stati letti</button>`;
  const nConf = [...conf.values()].flat().filter((c) => c.lvl === 'bad').length / 2;
  if (nConf) html += `<button class="banner bad" data-act="goto-schedule">⛔ ${nConf} ${nConf === 1 ? 'sovrapposizione' : 'sovrapposizioni'} nel programma</button>`;

  if (!upcoming.length) {
    return html + `<div class="empty"><div class="empty-mark">🎉</div><h2>Tutto fatto</h2><p>Non ci sono altri eventi in programma.</p></div>`;
  }
  const ev = upcoming[0];
  const st = status(ev, now);
  html += `<p class="eyebrow">${ev.date === upcoming[0].date && st.k === 'live' ? 'Adesso' : 'Prossimo'} · ${esc(dayLabel(ev.date))}</p>
  <article class="hero ${st.k}" data-open="${ev.id}">
    <div class="hero-top">${chip(ev)}<span class="status s-${st.k}">${esc(st.text)}</span></div>
    <h1>${esc(ev.author || ev.title)}</h1>
    <p class="where">📍 ${esc(ev.location || 'Luogo non indicato')}</p>
    ${timesRow(ev)}
    ${(conf.get(ev.id) || []).map((c) => `<p class="conf ${c.lvl}">${esc(c.text)}</p>`).join('')}
    <div class="hero-actions">
      ${ev.qrData || ev.pdfId ? `<button class="btn primary" data-act="qr" data-id="${ev.id}">Mostra QR</button>` : ''}
      ${ev.pdfId ? `<button class="btn" data-act="pdf" data-id="${ev.id}">PDF</button>` : ''}
      <button class="btn" data-act="detail" data-id="${ev.id}">Dettagli</button>
    </div>
    ${checklistHtml(ev, true)}
  </article>`;

  const next = upcoming.slice(1, 6);
  if (next.length) {
    html += `<h3 class="section">Dopo</h3>` + next.map((e) => rowCard(e, conf)).join('');
  }
  return html;
}

function checklistHtml(ev, compact = false) {
  if (!ev.checklist?.length) return '';
  const todo = ev.checklist.filter((c) => !c.done).length;
  return `<div class="check ${compact ? 'compact' : ''}">
    <p class="check-h">Da portare / da fare ${todo ? `<span>${todo} da spuntare</span>` : '<span class="ok">tutto pronto</span>'}</p>
    ${ev.checklist.map((c, i) => `<label class="ck ${c.done ? 'done' : ''}"><input type="checkbox" data-ck="${ev.id}:${i}" ${c.done ? 'checked' : ''}><span>${esc(c.t)}</span></label>`).join('')}
  </div>`;
}

function rowCard(ev, conf) {
  const st = status(ev);
  const c = conf.get(ev.id) || [];
  const worst = c.some((x) => x.lvl === 'bad') ? 'bad' : c.length ? 'warn' : '';
  return `<article class="row ${st.k} ${worst ? 'c-' + worst : ''}" data-open="${ev.id}">
    <div class="row-time"><b>${esc(ev.queueOpen || ev.start || '--:--')}</b><small>${ev.queueOpen ? 'fila' : ''}</small><span>${esc(ev.end || '')}</span></div>
    <div class="row-body">
      <div class="row-top">${chip(ev)}${ev.needsReview ? '<span class="chip t-review">Da controllare</span>' : ''}${ev.qrData ? '<span class="qr-dot" title="QR salvato">QR</span>' : ''}</div>
      <h4>${esc(ev.author || ev.title || 'Senza titolo')}</h4>
      <p>${esc(ev.location || '')}${ev.location ? ' · ' : ''}<span class="s-${st.k}">${esc(st.text)}</span></p>
      ${c.map((x) => `<p class="conf ${x.lvl}">${esc(x.text)}</p>`).join('')}
    </div>
    ${ev.done ? '<div class="row-done">✓</div>' : ''}
  </article>`;
}

function viewSchedule() {
  if (!state.events.length) return emptyState();
  const conf = conflicts(state.events);
  const groups = {};
  for (const ev of sorted(state.events.filter((e) => e.date))) (groups[ev.date] ||= []).push(ev);
  const undated = state.events.filter((e) => !e.date);
  let html = '';
  for (const [date, list] of Object.entries(groups)) {
    html += `<h3 class="section day">${esc(dayLabel(date))} <span>${list.length}</span></h3>` + list.map((e) => rowCard(e, conf)).join('');
  }
  if (undated.length) html += `<h3 class="section day">Senza data</h3>` + undated.map((e) => rowCard(e, conf)).join('');
  return html;
}

function viewSettings() {
  const a = state.alerts;
  const total = state.events.length;
  const withQr = state.events.filter((e) => e.qrData).length;
  return `<h2 class="page-h">Impostazioni</h2>
  <section class="card">
    <h3>Notifiche</h3>
    <label class="field inline"><span>Avviso prima dell'apertura fila (min)</span><input type="number" min="0" max="600" step="5" id="s-before" value="${a.before}"></label>
    <label class="field inline toggle"><span>Avviso quando apre la fila</span><input type="checkbox" id="s-atopen" ${a.atOpen ? 'checked' : ''}></label>
    <label class="field inline"><span>Avviso prima della chiusura fila (min)</span><input type="number" min="0" max="120" step="5" id="s-close" value="${a.beforeClose}"></label>
    <p class="hint">Per gli eventi senza fila, l'avviso è calcolato sull'orario di inizio. Metti 0 per disattivare un avviso.</p>
    <div class="btn-row">
      <button class="btn primary" data-act="save-alerts">Salva e riprogramma</button>
      <button class="btn" data-act="test-notif">Prova notifica</button>
    </div>
  </section>
  <section class="card">
    <h3>Archivio</h3>
    <p class="hint">${total} eventi salvati, ${withQr} con QR. Tutto resta sul telefono e funziona anche senza rete.</p>
    <button class="btn danger" data-act="wipe">Elimina tutti gli eventi</button>
  </section>
  <p class="foot">Lucca Planner · Nobuscimmia</p>`;
}

/* ---------- overlay (pila, gestita dal tasto indietro) ---------- */
function pushOverlay(html, cls = '') {
  const el = document.createElement('div');
  el.className = 'overlay ' + cls;
  el.innerHTML = html;
  document.body.appendChild(el);
  state.stack.push(el);
  requestAnimationFrame(() => el.classList.add('in'));
  return el;
}
function popOverlay() {
  const el = state.stack.pop();
  if (!el) return false;
  el.classList.remove('in');
  setTimeout(() => el.remove(), 200);
  return true;
}
function closeAll() {
  while (state.stack.length) popOverlay();
}
function toast(msg, ms = 2600) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('in');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('in'), ms);
}

/* ---------- dettaglio ---------- */
function openDetail(id) {
  const ev = state.events.find((e) => e.id === id);
  if (!ev) return;
  const conf = conflicts(state.events).get(ev.id) || [];
  const st = status(ev);
  const el = pushOverlay(`
    <header class="ov-head"><button class="icon" data-act="back" aria-label="Indietro">←</button><span>${esc(ev.date ? dayLabel(ev.date) : 'Senza data')}</span><button class="icon" data-act="edit" data-id="${ev.id}" aria-label="Modifica">✎</button></header>
    <div class="ov-body">
      <div class="hero-top">${chip(ev)}<span class="status s-${st.k}">${esc(st.text)}</span></div>
      <h1 class="d-title">${esc(ev.author || ev.title)}</h1>
      ${ev.author && ev.title ? `<p class="sub">${esc(ev.title)}</p>` : ''}
      ${ev.needsReview ? `<p class="conf warn">Alcuni dati non sono stati letti dal PDF: controllali con ✎</p>` : ''}
      ${conf.map((c) => `<p class="conf ${c.lvl}">${esc(c.text)}</p>`).join('')}
      ${timesRow(ev)}
      ${ev.queueOpen || ev.queueClose ? `<p class="hint">Si entra in area firme dalle ${esc(ev.queueOpen || '?')}. ${ev.queueClose ? `La fila chiude alle ${esc(ev.queueClose)}: in ritardo potresti non entrare.` : ''}${ev.noQueueSwitch ? ' Non si può passare dalla fila di un altro autore.' : ''}</p>` : ''}
      <div class="info">
        ${ev.location ? `<p><small>Luogo</small>${esc(ev.location)}</p>` : ''}
        ${ev.address ? `<p><small>Indirizzo</small>${esc(ev.address)}</p>` : ''}
        ${ev.holder ? `<p><small>Intestato a</small>${esc(titleCase(ev.holder))}</p>` : ''}
        ${ev.orderNo ? `<p><small>Ordine</small>${esc(ev.orderNo)}</p>` : ''}
        ${ev.ticketCode ? `<p><small>Codice biglietto</small><span class="mono">${esc(ev.ticketCode)}</span></p>` : ''}
        ${ev.notes ? `<p><small>Note</small>${esc(ev.notes).replace(/\n/g, '<br>')}</p>` : ''}
      </div>
      <div class="btn-row">
        ${ev.qrData || ev.pdfId ? `<button class="btn primary" data-act="qr" data-id="${ev.id}">Mostra QR</button>` : ''}
        ${ev.pdfId ? `<button class="btn" data-act="pdf" data-id="${ev.id}">Apri PDF</button>` : `<button class="btn" data-act="attach" data-id="${ev.id}">Allega PDF</button>`}
      </div>
      ${checklistHtml(ev)}
      <div class="btn-row end">
        <button class="btn ${ev.done ? '' : 'ok'}" data-act="toggle-done" data-id="${ev.id}">${ev.done ? 'Segna come da fare' : 'Segna come fatto ✓'}</button>
        <button class="btn danger ghost" data-act="delete" data-id="${ev.id}">Elimina</button>
      </div>
    </div>`, 'page');
  el.dataset.detail = ev.id;
}
function refreshDetail(id) {
  const top = state.stack[state.stack.length - 1];
  if (top?.dataset.detail === id) {
    state.stack.pop();
    top.remove();
    openDetail(id);
    state.stack[state.stack.length - 1].classList.add('in', 'no-anim');
  }
}

/* ---------- modifica ---------- */
function openEdit(ev) {
  const isNew = !ev;
  ev = ev || { id: uid(), type: 'firmacopie', checklist: [], created: Date.now() };
  const opt = Object.entries(TYPES).map(([k, t]) => `<option value="${k}" ${ev.type === k ? 'selected' : ''}>${t.label}</option>`).join('');
  const el = pushOverlay(`
    <header class="ov-head"><button class="icon" data-act="back" aria-label="Annulla">✕</button><span>${isNew ? 'Nuovo evento' : 'Modifica'}</span><button class="btn primary sm" data-act="save-edit">Salva</button></header>
    <form class="ov-body form" id="edit-form" autocomplete="off">
      <label class="field"><span>Tipo</span><select name="type">${opt}</select></label>
      <label class="field"><span>Autore / nome evento *</span><input name="author" required value="${esc(ev.author || '')}" placeholder="es. Peach Momoko"></label>
      <label class="field"><span>Luogo</span><input name="location" value="${esc(ev.location || '')}" placeholder="es. Padiglione Panini"></label>
      <label class="field"><span>Data *</span><input type="date" name="date" required value="${esc(ev.date || '2026-10-28')}"></label>
      <div class="grid2">
        <label class="field"><span>Inizio *</span><input type="time" name="start" required value="${esc(ev.start || '')}"></label>
        <label class="field"><span>Fine</span><input type="time" name="end" value="${esc(ev.end || '')}"></label>
        <label class="field"><span>Apertura fila</span><input type="time" name="queueOpen" value="${esc(ev.queueOpen || '')}"></label>
        <label class="field"><span>Chiusura fila</span><input type="time" name="queueClose" value="${esc(ev.queueClose || '')}"></label>
      </div>
      <label class="field"><span>Titolo completo</span><input name="title" value="${esc(ev.title || '')}"></label>
      <label class="field"><span>Indirizzo</span><input name="address" value="${esc(ev.address || '')}"></label>
      <label class="field"><span>Intestatario</span><input name="holder" value="${esc(ev.holder || '')}"></label>
      <label class="field"><span>Checklist (una voce per riga)</span><textarea name="checklist" rows="4">${esc((ev.checklist || []).map((c) => c.t).join('\n'))}</textarea></label>
      <label class="field"><span>Note</span><textarea name="notes" rows="3" placeholder="es. far firmare il vol. 2">${esc(ev.notes || '')}</textarea></label>
    </form>`, 'page');
  el._ev = ev;
  el._isNew = isNew;
}
async function saveEdit(el) {
  const f = $('#edit-form', el);
  if (!f.reportValidity()) return;
  const d = Object.fromEntries(new FormData(f).entries());
  const ev = el._ev;
  const oldChecks = new Map((ev.checklist || []).map((c) => [c.t, c.done]));
  Object.assign(ev, {
    type: d.type, author: d.author.trim(), location: d.location.trim(), date: d.date, start: d.start,
    end: d.end || '', queueOpen: d.queueOpen || '', queueClose: d.queueClose || '', title: d.title.trim(),
    address: d.address.trim(), holder: d.holder.trim(), notes: d.notes.trim(),
    checklist: d.checklist.split('\n').map((s) => s.trim()).filter(Boolean).map((t) => ({ t, done: oldChecks.get(t) || false })),
    needsReview: false,
  });
  await saveEvent(ev);
  popOverlay();
  render();
  if (!el._isNew) refreshDetail(ev.id);
  toast('Salvato');
}

/* ---------- QR e PDF ---------- */
async function openQr(id) {
  const ev = state.events.find((e) => e.id === id);
  if (!ev) return;
  if (!ev.qrData) return openPdf(id, true);
  const qr = window.qrcode(0, 'M');
  qr.addData(ev.qrData);
  qr.make();
  const svg = qr.createSvgTag({ cellSize: 8, margin: 2, scalable: true });
  pushOverlay(`
    <div class="qr-wrap" data-act="back">
      <p class="qr-title">${esc(ev.author || ev.title)}</p>
      <p class="qr-sub">${esc(ev.date ? dayLabel(ev.date) : '')} · ${esc(ev.queueOpen ? 'fila ' + ev.queueOpen : ev.start)} · ${esc(ev.location || '')}</p>
      <div class="qr-box">${svg}</div>
      ${ev.holder ? `<p class="qr-name">${esc(ev.holder)}</p>` : ''}
      ${ev.ticketCode ? `<p class="qr-code">${esc(ev.ticketCode)}</p>` : ''}
      <p class="qr-hint">Alza la luminosità al massimo · tocca per chiudere</p>
    </div>`, 'qr');
}

async function openPdf(id, fromQr = false) {
  const ev = state.events.find((e) => e.id === id);
  if (!ev?.pdfId) return toast('Nessun PDF allegato');
  const el = pushOverlay(`
    <header class="ov-head light"><button class="icon" data-act="back" aria-label="Chiudi">←</button><span>${fromQr ? 'QR non letto: ecco il biglietto' : 'Biglietto PDF'}</span><span></span></header>
    <div class="pdf-body"><p class="loading">Apro il PDF…</p></div>`, 'page pdfv');
  try {
    const blob = await db.getPdf(ev.pdfId);
    const doc = await loadPdf(await blob.arrayBuffer());
    await renderAllPages(doc, $('.pdf-body', el));
  } catch (e) {
    $('.pdf-body', el).innerHTML = `<p class="loading">Impossibile aprire il PDF (${esc(e.message)})</p>`;
  }
}

/* ---------- import PDF ---------- */
function pickFiles(multiple = true) {
  return new Promise((resolve) => {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'application/pdf,.pdf';
    inp.multiple = multiple;
    inp.onchange = () => resolve([...inp.files]);
    inp.click();
  });
}

async function readTicket(file) {
  const buf = await file.arrayBuffer();
  const doc = await loadPdf(buf);
  const text = await extractText(doc);
  const info = parseTicket(text);
  let qrData = null;
  try { qrData = await findQr(doc); } catch {}
  return { info, qrData, blob: new Blob([buf], { type: 'application/pdf' }) };
}

function eventFromTicket(info, qrData, base = {}) {
  return Object.assign(base, {
    type: info.type || 'altro', author: info.author || '', location: info.location || '', title: info.title || '',
    address: info.address || '', date: info.date || '', start: info.start || '', end: info.end || '',
    queueOpen: info.queueOpen || '', queueClose: info.queueClose || '', orderNo: info.orderNo || '',
    holder: info.holder || '', ticketCode: info.ticketCode || '', noQueueSwitch: Boolean(info.noQueueSwitch),
    qrData: qrData || base.qrData || null,
    checklist: base.checklist?.length ? base.checklist : (info.checklist || []).map((t) => ({ t, done: false })),
    needsReview: !info.recognized,
  });
}

async function importPdfs() {
  const files = await pickFiles(true);
  if (!files.length) return;
  await N.ensurePermission().catch(() => {});
  const prog = pushOverlay(`<div class="progress"><div class="spinner"></div><p id="prog-t">Leggo i biglietti…</p></div>`, 'modal');
  let added = 0, dup = 0, review = 0, noQr = 0;
  const errors = [];
  for (let i = 0; i < files.length; i++) {
    $('#prog-t', prog).textContent = `Leggo ${i + 1} di ${files.length}…`;
    try {
      const { info, qrData, blob } = await readTicket(files[i]);
      const same = state.events.find((e) =>
        (info.ticketCode && e.ticketCode === info.ticketCode) || (qrData && e.qrData === qrData));
      if (same) { dup++; continue; }
      const ev = eventFromTicket(info, qrData, { id: uid(), created: Date.now(), source: files[i].name });
      if (!ev.author) ev.author = files[i].name.replace(/\.pdf$/i, '');
      ev.pdfId = uid();
      await db.putPdf(ev.pdfId, blob);
      await saveEvent(ev);
      added++;
      if (ev.needsReview) review++;
      if (!ev.qrData) noQr++;
    } catch (e) {
      errors.push(files[i].name);
    }
  }
  popOverlay();
  render();
  const parts = [];
  if (added) parts.push(`${added} ${added === 1 ? 'evento importato' : 'eventi importati'}`);
  if (dup) parts.push(`${dup} già presenti`);
  if (review) parts.push(`${review} da controllare`);
  if (noQr) parts.push(`${noQr} senza QR leggibile (resta il PDF)`);
  if (errors.length) parts.push(`${errors.length} non letti`);
  toast(parts.join(' · ') || 'Nessun file importato', 4500);
}

async function attachPdf(id) {
  const ev = state.events.find((e) => e.id === id);
  const [file] = await pickFiles(false);
  if (!file || !ev) return;
  try {
    const { info, qrData, blob } = await readTicket(file);
    ev.pdfId = uid();
    await db.putPdf(ev.pdfId, blob);
    if (qrData) ev.qrData = qrData;
    if (info.ticketCode && !ev.ticketCode) ev.ticketCode = info.ticketCode;
    await saveEvent(ev);
    refreshDetail(id);
    toast(qrData ? 'PDF allegato, QR trovato' : 'PDF allegato');
  } catch {
    toast('PDF non leggibile');
  }
}

function openAddSheet() {
  pushOverlay(`
    <div class="sheet">
      <div class="grab"></div>
      <button class="sheet-opt" data-act="import"><span>📄</span><div><b>Importa biglietti PDF</b><small>Anche più file insieme. Legge data, orari, luogo e QR.</small></div></button>
      <button class="sheet-opt" data-act="manual"><span>✍️</span><div><b>Aggiungi a mano</b><small>Per eventi senza biglietto o di altri organizzatori.</small></div></button>
    </div>`, 'bottom');
}

/* ---------- azioni ---------- */
async function onAction(act, id, target) {
  const ev = id && state.events.find((e) => e.id === id);
  switch (act) {
    case 'back': return popOverlay();
    case 'import': closeAll(); return importPdfs();
    case 'manual': closeAll(); return openEdit(null);
    case 'detail': return openDetail(id);
    case 'qr': return openQr(id);
    case 'pdf': return openPdf(id);
    case 'attach': return attachPdf(id);
    case 'edit': return openEdit(ev);
    case 'save-edit': return saveEdit(target.closest('.overlay'));
    case 'goto-schedule': state.view = 'schedule'; return render();
    case 'toggle-done':
      ev.done = !ev.done;
      await saveEvent(ev);
      render(); refreshDetail(id);
      return toast(ev.done ? 'Segnato come fatto' : 'Riaperto');
    case 'delete':
      if (!confirm(`Eliminare "${ev.author || ev.title}"?`)) return;
      await removeEvent(ev);
      popOverlay(); render();
      return toast('Eliminato');
    case 'save-alerts': {
      state.alerts = {
        before: Math.max(0, Number($('#s-before').value) || 0),
        atOpen: $('#s-atopen').checked,
        beforeClose: Math.max(0, Number($('#s-close').value) || 0),
      };
      await db.setSetting('alerts', state.alerts);
      if (N.isNative()) {
        await N.ensurePermission().catch(() => {});
        const n = await N.rescheduleAll(state.events, state.alerts).catch(() => 0);
        return toast(`${n} notifiche programmate`);
      }
      return toast('Salvato');
    }
    case 'test-notif': return toast(await N.testNotification());
    case 'wipe':
      if (!confirm('Eliminare TUTTI gli eventi e i PDF?')) return;
      for (const e of [...state.events]) await removeEvent(e);
      render();
      return toast('Archivio svuotato');
  }
}

document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-act]');
  if (a) {
    e.preventDefault();
    e.stopPropagation();
    onAction(a.dataset.act, a.dataset.id, a);
    return;
  }
  const nav = e.target.closest('.nav button');
  if (nav) { state.view = nav.dataset.view; render(); window.scrollTo(0, 0); return; }
  const card = e.target.closest('[data-open]');
  if (card && !e.target.closest('input,label')) return openDetail(card.dataset.open);
  if (e.target.classList.contains('overlay') && (e.target.classList.contains('bottom') )) popOverlay();
});

document.addEventListener('change', async (e) => {
  const ck = e.target.dataset?.ck;
  if (!ck) return;
  const [id, i] = ck.split(':');
  const ev = state.events.find((x) => x.id === id);
  ev.checklist[i].done = e.target.checked;
  e.target.closest('.ck').classList.toggle('done', e.target.checked);
  await saveEvent(ev, { schedule: false });
  render();
});

$('#fab').addEventListener('click', openAddSheet);

/* ---------- avvio ---------- */
(async function init() {
  state.alerts = { ...N.DEFAULT_ALERTS, ...((await db.getSetting('alerts')) || {}) };
  await reload();
  render();
  const App = window.Capacitor?.Plugins?.App;
  App?.addListener?.('backButton', () => {
    if (!popOverlay()) {
      if (state.view !== 'now') { state.view = 'now'; render(); }
      else App.minimizeApp?.();
    }
  });
  App?.addListener?.('resume', () => { if (!state.stack.length) render(); });
  N.onTap((id) => { if (id) { closeAll(); openDetail(id); } });
  if (N.isNative() && state.events.length) N.rescheduleAll(state.events, state.alerts).catch(() => {});
  setInterval(() => { if (state.view !== 'settings') render(); }, 30000);
})();
