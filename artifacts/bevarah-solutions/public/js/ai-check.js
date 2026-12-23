// Sends a photo or PDF of a certificate to /api/check and shows how it compares with the record.
(function () {
  const box = document.getElementById('ai-check');
  const input = document.getElementById('ai-file');
  const out = document.getElementById('ai-result');
  const status = document.getElementById('ai-status');
  const form = document.getElementById('ai-form');

  fetch('/api/check').then((r) => r.json()).then((r) => { box.hidden = !r.ready; }).catch(() => {});

  async function toCanvas(file) {
    const canvas = document.createElement('canvas');
    const fit = (w, h) => Math.min(1, 1800 / Math.max(w, h));
    if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf') {
      const pdfjs = await import('/vendor/pdf.mjs');
      pdfjs.GlobalWorkerOptions.workerSrc = '/vendor/pdf.worker.mjs';
      const doc = await pdfjs.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise;
      const page = await doc.getPage(1);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: 1800 / Math.max(base.width, base.height) });
      canvas.width = viewport.width; canvas.height = viewport.height;
      await page.render({ canvas, canvasContext: canvas.getContext('2d'), viewport, background: '#ffffff' }).promise;
      return canvas;
    }
    const bmp = await createImageBitmap(file);
    const k = fit(bmp.width, bmp.height);
    canvas.width = Math.round(bmp.width * k); canvas.height = Math.round(bmp.height * k);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    return canvas;
  }

  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; };
  const nice = (s) => (/^\d{4}-\d\d-\d\d$/.test(s || '') ? new Date(s + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : s);

  function show(r) {
    const wrong = r.fields.filter((f) => f.result === 'different');
    const unread = r.fields.filter((f) => f.result === 'unread');
    let kind = 'none', title, text;
    if (!r.read.id) { title = 'No certificate ID found'; text = 'We could not read an ID in this file. Try a sharper picture, or type the ID above.'; }
    else if (!r.record) { title = 'No record found'; text = 'The ID was read as ' + r.read.id + '. Compare it with the document. If it was misread, type the correct ID above.'; }
    else if (r.record.revoked) { kind = 'revoked'; title = 'This document was withdrawn'; text = 'Bevarah Solutions issued it but it is no longer valid.'; }
    else if (wrong.length) { kind = 'revoked'; title = 'Some details do not match'; text = 'The document may have been changed, or the AI may have misread it. Compare the details below with the document yourself.'; }
    else if (unread.length) { title = 'Some details could not be read'; text = 'The rest match our record. Check the unread details yourself.'; }
    else { kind = 'valid'; title = 'The details match our record'; text = 'AI can make mistakes, so look over the document as well.'; }
    const card = el('div', '', 'result ' + kind);
    card.append(el('h2', title), el('p', text));
    if (r.fields.length) {
      const wrap = el('div', '', 'scroll'), table = el('table'), head = el('tr');
      ['Detail', 'Printed on the document', 'Our record', 'Result'].forEach((h) => head.append(el('th', h)));
      table.append(head);
      r.fields.forEach((f) => {
        const tr = el('tr');
        tr.append(el('td', f.label), el('td', nice(f.printed) || 'Not read'), el('td', nice(f.recorded) || 'None'),
          el('td', { match: 'Match', different: 'Different', unread: 'Not read' }[f.result], 'r-' + f.result));
        table.append(tr);
      });
      wrap.append(table); card.append(wrap);
    }
    out.replaceChildren(card);
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const file = input.files[0], button = form.querySelector('button');
    if (!file) return;
    out.replaceChildren(); status.className = 'status'; status.textContent = 'Reading the document…';
    button.disabled = true;
    try {
      let canvas;
      try { canvas = await toCanvas(file); } catch (e) { throw new Error('BAD_FILE'); }
      const jpeg = canvas.toDataURL('image/jpeg', 0.85).split(',')[1];
      const res = await fetch('/api/check', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jpeg }) });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      status.textContent = '';
      show(body);
    } catch (e) {
      status.classList.add('bad');
      status.textContent = { BAD_FILE: 'This file could not be opened. Use a PNG, JPG or PDF.', LIMIT: 'The limit for today has been reached. You can still check the ID above.' }[e.message]
        || 'The AI check is not working right now. You can still check the ID above.';
    }
    button.disabled = false;
  });
})();
