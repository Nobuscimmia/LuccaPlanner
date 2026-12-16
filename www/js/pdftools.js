// Lettura PDF (testo + QR) e visualizzazione, tutto offline.
import * as pdfjs from '../lib/pdf.min.mjs';

pdfjs.GlobalWorkerOptions.workerSrc = new URL('../lib/pdf.worker.min.mjs', import.meta.url).href;

export async function loadPdf(buffer) {
  // pdf.js trasferisce il buffer al worker: gli passiamo una copia
  return pdfjs.getDocument({ data: new Uint8Array(buffer.slice(0)) }).promise;
}

export async function extractText(doc) {
  let out = '';
  for (let i = 1; i <= doc.numPages; i++) {
    const tc = await (await doc.getPage(i)).getTextContent();
    for (const it of tc.items) out += it.str + (it.hasEOL ? '\n' : ' ');
    out += '\n';
  }
  return out;
}

async function renderPage(page, scale) {
  const vp = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.floor(vp.width);
  canvas.height = Math.floor(vp.height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport: vp }).promise;
  return { canvas, ctx };
}

function scan(ctx, x, y, w, h) {
  const img = ctx.getImageData(x, y, w, h);
  return window.jsQR(img.data, w, h, { inversionAttempts: 'attemptBoth' });
}

// Cerca un QR nelle prime pagine: pagina intera, poi riquadri più piccoli.
export async function findQr(doc) {
  const pages = Math.min(doc.numPages, 3);
  for (let p = 1; p <= pages; p++) {
    const page = await doc.getPage(p);
    for (const scale of [2, 3.5]) {
      const { canvas, ctx } = await renderPage(page, scale);
      const W = canvas.width, H = canvas.height;
      let r = scan(ctx, 0, 0, W, H);
      if (r?.data) return r.data;
      // griglia 2x3 con sovrapposizione
      const cw = Math.floor(W * 0.6), ch = Math.floor(H * 0.45);
      for (const fy of [0, 0.275, 0.55]) {
        for (const fx of [0, 0.4]) {
          r = scan(ctx, Math.floor(W * fx), Math.floor(H * fy), cw, ch);
          if (r?.data) return r.data;
        }
      }
    }
  }
  return null;
}

export async function renderAllPages(doc, container) {
  container.innerHTML = '';
  const width = Math.min(window.innerWidth, 900) - 16;
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const base = page.getViewport({ scale: 1 });
    const scale = (width / base.width) * Math.min(window.devicePixelRatio || 1, 2.5);
    const { canvas } = await renderPage(page, scale);
    canvas.style.width = width + 'px';
    canvas.className = 'pdf-page';
    container.appendChild(canvas);
  }
}
