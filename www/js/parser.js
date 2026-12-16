// Parser dei biglietti (formato Eventbrite italiano usato per LC&G).
// Funzione pura: riceve il testo estratto dal PDF, restituisce i campi trovati.

const MESI = {
  gennaio: 1, febbraio: 2, marzo: 3, aprile: 4, maggio: 5, giugno: 6,
  luglio: 7, agosto: 8, settembre: 9, ottobre: 10, novembre: 11, dicembre: 12,
};

const NUMERI = {
  cinque: 5, dieci: 10, quindici: 15, venti: 20, venticinque: 25, trenta: 30,
  quaranta: 40, quarantacinque: 45, cinquanta: 50, sessanta: 60,
};

const TIPI = [
  ['firmacopie', /^(firmacopie|firma ?copie|sessione di firme|signing)\b/i],
  ['incontro', /^(incontro|meet ?(&|and) ?greet)\b/i],
  ['panel', /^(panel|conferenza|talk|presentazione)\b/i],
  ['workshop', /^(workshop|laboratorio)\b/i],
  ['showcase', /^(showcase|live|concerto|proiezione|anteprima)\b/i],
];

const pad = (n) => String(n).padStart(2, '0');
const hhmm = (s) => {
  const [h, m] = s.replace('.', ':').split(':').map(Number);
  return `${pad(h)}:${pad(m)}`;
};
const num = (s) => (/^\d+$/.test(s) ? Number(s) : NUMERI[s.toLowerCase()] ?? null);

export function minutesShift(time, delta) {
  const [h, m] = time.split(':').map(Number);
  let t = h * 60 + m + delta;
  t = ((t % 1440) + 1440) % 1440;
  return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`;
}

export function parseTicket(rawText) {
  const lines = rawText.split(/\n+/).map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const flat = lines.join(' ');
  const out = { checklist: [] };

  // Data e orario: "Sabato 31 ottobre 2026 dalle 14:00 alle 16:00"
  const dm = flat.match(
    /(\d{1,2})\s+(gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)\s+(\d{4})\s+dalle\s+(\d{1,2}[:.]\d{2})\s+alle\s+(\d{1,2}[:.]\d{2})/i,
  );
  if (dm) {
    out.date = `${dm[3]}-${pad(MESI[dm[2].toLowerCase()])}-${pad(dm[1])}`;
    out.start = hhmm(dm[4]);
    out.end = hhmm(dm[5]);
  }

  // Titolo "Firmacopie Autore @ Luogo - LC&G2026" (può andare a capo dopo la @)
  const ti = lines.findIndex((l) => l.includes('@') && !/https?:|www\./i.test(l));
  if (ti >= 0) {
    let title = lines[ti];
    if (/@\s*$/.test(title) && lines[ti + 1]) title += ' ' + lines[ti + 1];
    out.title = title.replace(/\s+/g, ' ').trim();
    let [left, right = ''] = out.title.split('@').map((s) => s.trim());
    for (const [tipo, re] of TIPI) {
      if (re.test(left)) {
        out.type = tipo;
        left = left.replace(re, '').trim();
        break;
      }
    }
    out.author = left;
    out.location = right.replace(/\s*[-–]\s*LC\s*&\s*G\s*\d{4}\s*$/i, '').trim();
  }
  if (!out.type) out.type = /firmacopie/i.test(flat) ? 'firmacopie' : 'altro';

  // Indirizzo
  const addr = lines.find((l) => /\b\d{5}\s+Lucca\b/i.test(l) || /,\s*Italia\s*$/i.test(l));
  if (addr) out.address = addr;

  // Ordine, intestatario, codice biglietto
  const om = flat.match(/Ordine n\.?\s*(\d{6,})/i);
  if (om) out.orderNo = om[1];
  const nm = flat.match(/Ordinato da\s+(.+?)\s+il\s+\d/i);
  if (nm) out.holder = nm[1].trim();
  const code = lines.find((l) => /^\d{15,}$/.test(l));
  if (code) out.ticketCode = code;

  // Regole fila: "a partire da TRENTA MINUTI prima dell'inizio", "chiusa QUINDICI minuti prima del termine"
  const qo = flat.match(/(\w+)\s+minuti\s+prima\s+dell['’]inizio/i);
  const qc = flat.match(/(\w+)\s+minuti\s+prima\s+del\s+termine/i);
  out.queueOpenBefore = qo ? num(qo[1]) : null;
  out.queueCloseBefore = qc ? num(qc[1]) : null;
  if (out.start && out.queueOpenBefore != null) out.queueOpen = minutesShift(out.start, -out.queueOpenBefore);
  if (out.end && out.queueCloseBefore != null) out.queueClose = minutesShift(out.end, -out.queueCloseBefore);

  // Checklist dedotta dalle condizioni scritte nel biglietto
  if (/braccialetto/i.test(flat)) out.checklist.push('Braccialetto LC&G valido per il giorno');
  if (/documento di identit/i.test(flat))
    out.checklist.push(`Documento d'identità${out.holder ? ' (intestato a ' + titleCase(out.holder) + ')' : ''}`);
  if (/acquisto di almeno un prodotto/i.test(flat)) {
    const stand = flat.match(/presso lo stand\s+([A-Z][\w&' ]{1,30}?)[.,]/);
    out.checklist.push(`Comprare almeno una novità dell'autore${stand ? ' allo stand ' + stand[1].trim() : ''}`);
  }
  const mv = flat.match(/massimo di\s+(\w+)\s+volumi/i);
  if (mv) out.checklist.push(`Portare max ${num(mv[1]) ?? mv[1]} volumi da far firmare`);
  if (/non sar[aà] possibile accedere .* provenendo dalla fila/i.test(flat)) out.noQueueSwitch = true;

  out.recognized = Boolean(out.date && out.start && out.title);
  return out;
}

export function titleCase(s) {
  return s.toLowerCase().replace(/(^|[\s'-])\p{L}/gu, (c) => c.toUpperCase());
}
