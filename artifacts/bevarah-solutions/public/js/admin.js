(function () {
  const cfg = window.BEVARAH;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const TYPES = { internship_certificate: 'Internship certificate', workshop_certificate: 'Workshop certificate', offer_letter: 'Offer letter' };
  const TABS = ['create', 'records', 'enquiries', 'settings'];
  const IMAGES = { logo: 700, signature: 700, founder_photo: 900 };
  let settings = {};
  let offset = 0;

  const notice = (msg) => { $('#notice').textContent = msg || ''; $('#notice').hidden = !msg; };
  if (/YOUR-/.test(cfg.supabaseUrl + cfg.supabaseKey)) {
    notice('Setup is not finished. Add your Supabase URL and publishable key to js/config.js, then deploy again.');
    return;
  }
  const db = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);

  async function rpc(name, args) {
    const { data, error } = await db.rpc(name, args || {});
    if (error) throw new Error(error.message);
    return data;
  }
  function explain(e) {
    const m = String(e.message || e);
    if (m.includes('NOT_ADMIN')) return 'This account does not have admin access. See step 3 of the setup guide.';
    if (m.includes('NOT_FINISHED')) return 'The end date is in the future. Certificates can be created once the program has finished.';
    if (m.startsWith('DUPLICATE')) return 'Already created for this program and start date: ' + m.slice(11) + '. Nothing was saved.';
    if (/JWT|expired/i.test(m)) return 'Your sign-in has expired. Sign out, then sign in again.';
    if (/fetch/i.test(m)) return 'Could not reach the database. Check your internet connection and try again.';
    return 'Something went wrong: ' + m;
  }
  function status(form, msg, kind) {
    const el = $('[role="status"]', form);
    el.className = 'status ' + (kind || '');
    el.textContent = msg;
  }
  function el(tag, props, ...kids) {
    const n = Object.assign(document.createElement(tag), props || {});
    n.append(...kids);
    return n;
  }
  const day = (s) => new Date(s.length === 10 ? s + 'T00:00:00Z' : s).toLocaleDateString('en-IN',
    { day: 'numeric', month: 'short', year: 'numeric', timeZone: s.length === 10 ? 'UTC' : 'Asia/Kolkata' });

  // ---------- PDFs ----------
  function save(blob, name) {
    const a = el('a', { href: URL.createObjectURL(blob), download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  const fileName = (d) => d.person_name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') + '-' + d.code;
  function ready() {
    if (settings.signatory_name && settings.signatory_title) return true;
    show('settings');
    notice('First add the signatory name and title here. They are printed on every document.');
    return false;
  }
  async function downloadOne(d) {
    if (!ready()) return;
    save((await window.BevarahPdf.build([d], settings)).output('blob'), fileName(d) + '.pdf');
  }
  async function downloadZip(docs) {
    const files = {};
    for (const d of docs) files[fileName(d) + '.pdf'] = [new Uint8Array((await window.BevarahPdf.build([d], settings)).output('arraybuffer')), { level: 0 }];
    save(new Blob([window.fflate.zipSync(files)], { type: 'application/zip' }), 'bevarah-documents-' + docs[0].issue_date + '.zip');
  }
  const guard = (fn) => async (event) => {
    const b = event.currentTarget;
    b.disabled = true; notice('');
    try { await fn(); } catch (e) { notice(explain(e)); }
    b.disabled = false;
  };

  // ---------- Create ----------
  const create = $('#create-form');
  function syncType() {
    const type = create.elements.doc_type.value;
    document.querySelectorAll('[data-for]').forEach((n) => { n.hidden = !n.dataset.for.split(' ').includes(type); });
    $('#program-label').textContent = type === 'workshop_certificate' ? 'Workshop title' : 'Internship';
    if (type === 'workshop_certificate') create.elements.program.removeAttribute('list');
    else create.elements.program.setAttribute('list', 'programs');
  }
  create.addEventListener('change', (e) => { if (e.target.name === 'doc_type') syncType(); });
  create.addEventListener('input', (e) => {
    if (e.target.name === 'allow_duplicates') return;
    $('#dupes').hidden = true; create.elements.allow_duplicates.checked = false;
  });

  function readPeople(raw) {
    const people = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((line) => {
      const [name, email, college, grade, project] = line.split(/[,\t]/).map((p) => p.trim().replace(/\s+/g, ' '));
      return { name, email: email || '', college: college || '', grade: grade || '', project: project || '' };
    });
    for (const p of people) {
      if (p.name.length < 2 || p.name.length > 100) throw new Error('Check this name: "' + p.name + '"');
      if (p.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p.email)) throw new Error('Check the email for ' + p.name + ': "' + p.email + '". Leave it blank with two commas if you have none.');
      checkLetters(p.name + p.college + p.grade + p.project);
    }
    if (!people.length || people.length > 200) throw new Error('Enter between 1 and 200 names.');
    return people;
  }
  // The PDF font has English and Western European letters only.
  function checkLetters(s) {
    const bad = s.match(/[^\u0020-\u007e\u00a0-\u00ff]/);
    if (bad) throw new Error('The PDF cannot print "' + bad[0] + '". Please use English letters.');
  }

  create.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!ready()) return;
    const button = $('button[type="submit"]', create);
    const f = Object.fromEntries(new FormData(create));
    let people;
    try {
      people = readPeople(f.people);
      checkLetters(f.program + (f.project || '') + (f.stipend || '') + (f.fee || ''));
      if (f.end_date < f.start_date) throw new Error('The end date is before the start date.');
    } catch (e) { status(create, e.message, 'bad'); return; }
    const offer = f.doc_type === 'offer_letter', workshop = f.doc_type === 'workshop_certificate';
    const shared = {
      doc_type: f.doc_type, program: f.program, mode: f.mode, start_date: f.start_date, end_date: f.end_date,
      hours: offer ? '' : f.hours, award: workshop ? f.award : 'completion',
      project: workshop ? '' : f.project, stipend: offer ? f.stipend : '', fee: offer ? f.fee : '',
      allow_duplicates: !$('#dupes').hidden && create.elements.allow_duplicates.checked
    };
    button.disabled = true;
    status(create, 'Saving…');
    try {
      const docs = await rpc('issue_documents', { p_doc: shared, p_people: people });
      create.elements.people.value = '';
      $('#dupes').hidden = true; create.elements.allow_duplicates.checked = false;
      status(create, '');
      showCreated(docs);
    } catch (e) {
      if (e.message.startsWith('DUPLICATE')) $('#dupes').hidden = false;
      status(create, explain(e), 'bad');
    }
    button.disabled = false;
  });

  function showCreated(docs) {
    const all = el('button', { type: 'button', className: 'btn primary', textContent: docs.length > 1 ? 'Download all (ZIP)' : 'Download PDF' });
    all.addEventListener('click', guard(() => (docs.length > 1 ? downloadZip(docs) : downloadOne(docs[0]))));
    const list = el('ul');
    docs.forEach((d) => {
      const one = el('button', { type: 'button', className: 'link', textContent: 'PDF' });
      one.setAttribute('aria-label', 'Download PDF for ' + d.person_name);
      one.addEventListener('click', guard(() => downloadOne(d)));
      list.append(el('li', {}, el('strong', { textContent: d.person_name }), el('code', { textContent: d.code }), one));
    });
    const box = $('#created');
    box.replaceChildren(el('h2', { textContent: docs.length + (docs.length > 1 ? ' documents saved' : ' document saved'), tabIndex: -1 }),
      el('p', { textContent: 'They can be verified on your website now.' }), all, list);
    box.hidden = false;
    $('h2', box).focus();
  }

  // ---------- Records ----------
  const search = $('#search-form');
  async function loadRecords(reset) {
    if (reset) { offset = 0; $('#records-body').replaceChildren(); }
    const res = await rpc('list_documents', { p_search: search.elements.search.value, p_type: search.elements.type.value, p_limit: 50, p_offset: offset });
    res.rows.forEach((d) => $('#records-body').append(recordRow(d)));
    offset += res.rows.length;
    $('#records-count').textContent = res.total === 0 ? 'No records found.' : 'Showing ' + offset + ' of ' + res.total;
    $('#more').hidden = offset >= res.total;
  }
  function recordRow(d) {
    const pdf = el('button', { type: 'button', className: 'link', textContent: 'PDF' });
    pdf.addEventListener('click', guard(() => downloadOne(d)));
    if (d.imported) { pdf.hidden = true; } // made on the old website, so there is no PDF to redraw
    const toggle = el('button', { type: 'button', className: 'link', textContent: d.revoked_at ? 'Restore' : 'Withdraw' });
    const row = el('tr');
    toggle.addEventListener('click', guard(async () => {
      let reason = null;
      if (!d.revoked_at) {
        reason = window.prompt('Withdraw this document for ' + d.person_name + '? The verify page will show it as no longer valid.\n\nReason (only admins see this):');
        if (reason === null) return;
      }
      await rpc('set_revoked', { p_code: d.code, p_revoked: !d.revoked_at, p_reason: reason });
      d.revoked_at = d.revoked_at ? null : new Date().toISOString();
      row.replaceWith(recordRow(d));
    }));
    const remove = el('button', { type: 'button', className: 'link danger', textContent: 'Delete' });
    remove.setAttribute('aria-label', 'Delete ' + d.code + ' for ' + d.person_name);
    remove.addEventListener('click', guard(async () => {
      if (!window.confirm('Delete this ' + TYPES[d.doc_type].toLowerCase() + ' for ' + d.person_name + ' (' + d.code + ')?\n\nThis cannot be undone. Anyone who scans its QR code will see "not found".\n\nIf you already gave this document to someone, use Withdraw instead.')) return;
      await rpc('delete_document', { p_code: d.code });
      await loadRecords(true);
    }));
    const cells = [d.person_name, TYPES[d.doc_type], d.program, el('code', { textContent: d.code }), day(d.issue_date),
      d.revoked_at ? el('span', { className: 'tag bad', textContent: 'Withdrawn' }) : el('span', { className: 'tag', textContent: 'Valid' }),
      el('div', { className: 'actions' }, pdf, toggle, remove)];
    cells.forEach((c) => row.append(el('td', {}, c)));
    return row;
  }
  search.addEventListener('submit', (e) => { e.preventDefault(); loadRecords(true).catch((x) => notice(explain(x))); });
  $('#more').addEventListener('click', guard(() => loadRecords(false)));

  // ---------- Enquiries ----------
  async function loadEnquiries() {
    const rows = await rpc('list_enquiries');
    const box = $('#enquiry-list');
    if (!rows.length) { box.replaceChildren(el('p', { textContent: 'No enquiries yet. Applications and messages from the website will appear here.' })); return; }
    box.replaceChildren(...rows.map((q) => {
      const done = el('button', { type: 'button', className: 'btn', textContent: q.done ? 'Reopen' : 'Mark as done' });
      done.addEventListener('click', guard(async () => { await rpc('set_enquiry_done', { p_id: q.id, p_done: !q.done }); await loadEnquiries(); }));
      const del = el('button', { type: 'button', className: 'link', textContent: 'Delete' });
      del.addEventListener('click', guard(async () => {
        if (!window.confirm('Delete the enquiry from ' + q.name + '? This cannot be undone.')) return;
        await rpc('delete_enquiry', { p_id: q.id }); await loadEnquiries();
      }));
      const actions = el('div', { className: 'actions' }, done, del);
      if (q.kind !== 'demo') {
        const offer = el('button', { type: 'button', className: 'btn', textContent: 'Use in Create' });
        offer.addEventListener('click', () => {
          create.elements.doc_type.value = q.kind === 'internship' ? 'offer_letter' : 'workshop_certificate';
          const clean = (s) => (s || '').replace(/[,\t\r\n]+/g, ' ');
          create.elements.people.value = [clean(q.name), clean(q.email), clean(q.college)].join(', ').replace(/[, ]+$/, '');
          create.elements.program.value = q.kind === 'workshop' ? '' : q.program || '';
          syncType(); show('create');
        });
        actions.prepend(offer);
      }
      if (q.resume_path) {
        const cv = el('button', { type: 'button', className: 'btn', textContent: 'Open resume' });
        cv.addEventListener('click', guard(async () => {
          const path = q.resume_path.replace(/^.*\/resumes\//, '');
          const { data, error } = await db.storage.from('resumes').createSignedUrl(path, 120, { download: true });
          if (error) throw new Error('the resume could not be opened (' + error.message + ')');
          location.href = data.signedUrl;
        }));
        actions.prepend(cv);
      }
      const contact = el('p', {}, el('a', { href: 'mailto:' + encodeURIComponent(q.email).replace('%40', '@'), textContent: q.email }), q.phone ? '  ' + q.phone : '');
      const label = { internship: 'Internship', workshop: 'Workshop', demo: 'Message' }[q.kind];
      return el('article', { className: q.done ? 'card done' : 'card' }, el('h2', { textContent: q.name }),
        el('p', { className: 'meta', textContent: [label, q.program, q.college, day(q.created_at)].filter(Boolean).join(' · ') }),
        contact, el('p', { className: 'message', textContent: q.message || '' }), actions);
    }));
  }

  // ---------- Settings ----------
  const sform = $('#settings-form');
  function fillSettings() {
    [...sform.elements].forEach((i) => { if (i.name && i.type !== 'file') i.value = settings[i.name] || ''; });
    Object.keys(IMAGES).forEach((k) => {
      const img = $('[data-preview="' + k + '"]');
      img.hidden = !settings[k];
      if (settings[k]) img.src = settings[k];
    });
  }
  // Turns a photo of a signature on paper into ink on a clear background, cropped to the ink.
  function cleanSignature(canvas) {
    const w = canvas.width, h = canvas.height, ctx = canvas.getContext('2d');
    const img = ctx.getImageData(0, 0, w, h), px = img.data;
    let clear = 0;
    for (let i = 3; i < px.length; i += 4) if (px[i] < 128) clear++;
    if (clear < w * h * 0.2) { // not already see-through
      const lum = new Float32Array(w * h);
      for (let i = 0; i < lum.length; i++) lum[i] = 0.3 * px[i * 4] + 0.59 * px[i * 4 + 1] + 0.11 * px[i * 4 + 2];
      // Paper brightness is measured in blocks, so shadows across the page do not matter.
      const B = Math.max(24, Math.round(Math.max(w, h) / 14)), gw = Math.ceil(w / B), gh = Math.ceil(h / B);
      const paper = new Float32Array(gw * gh);
      for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
        const v = [];
        for (let y = gy * B; y < Math.min(h, gy * B + B); y += 2) for (let x = gx * B; x < Math.min(w, gx * B + B); x += 2) v.push(lum[y * w + x]);
        v.sort((a, b) => a - b);
        paper[gy * gw + gx] = v[Math.floor(v.length * 0.8)];
      }
      const at = (gx, gy) => paper[Math.min(gh - 1, Math.max(0, gy)) * gw + Math.min(gw - 1, Math.max(0, gx))];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const fx = x / B - 0.5, fy = y / B - 0.5, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
        const bg = (at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx) * (1 - ty) + (at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx) * ty;
        const ratio = lum[y * w + x] / Math.max(1, bg);
        px[(y * w + x) * 4 + 3] = 255 * Math.min(1, Math.max(0, (0.8 - ratio) / 0.25));
      }
    }
    let l = w, r = -1, t = h, b = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 100) {
      if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y;
    }
    if (r - l < 10) throw new Error('Could not find a signature in the picture. Use dark ink on plain white paper.');
    ctx.putImageData(img, 0, 0);
    const out = el('canvas', { width: r - l + 9, height: b - t + 9 });
    out.getContext('2d').drawImage(canvas, 4 - l, 4 - t);
    return out.toDataURL('image/png');
  }
  // Shrinks a picture so pages stay fast.
  async function readImage(file, max, key) {
    const bmp = await createImageBitmap(file).catch(() => { throw new Error('Could not read the picture ' + file.name + '. Use a PNG or JPG.'); });
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = el('canvas', { width: Math.max(1, Math.round(bmp.width * k)), height: Math.max(1, Math.round(bmp.height * k)) });
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    if (key === 'signature') return cleanSignature(c);
    return file.type === 'image/png' ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.88);
  }
  sform.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = $('button[type="submit"]', sform);
    button.disabled = true; status(sform, 'Saving…'); notice('');
    try {
      const next = Object.assign({}, settings);
      for (const i of sform.elements) {
        if (!i.name) continue;
        if (i.type === 'file') { if (i.files[0]) next[i.name] = await readImage(i.files[0], IMAGES[i.name], i.name); }
        else next[i.name] = i.value.trim();
      }
      checkLetters(next.signatory_name + next.signatory_title + next.cin + next.phone + next.address.replace(/\s/g, ' '));
      await rpc('save_settings', { p_data: next });
      settings = next;
      sform.querySelectorAll('input[type="file"]').forEach((i) => { i.value = ''; });
      fillSettings();
      status(sform, 'Saved.', 'ok');
    } catch (e) { status(sform, /^(The PDF|Could not (read|find))/.test(e.message) ? e.message : explain(e), 'bad'); }
    button.disabled = false;
  });

  // ---------- Navigation and sign-in ----------
  function show(tab) {
    $('#login').hidden = true; $('#tabs').hidden = false; notice('');
    TABS.forEach((t) => { $('#' + t).hidden = t !== tab; });
    document.querySelectorAll('[data-tab]').forEach((b) => {
      if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    const load = { records: () => loadRecords(true), enquiries: loadEnquiries }[tab];
    if (load) load().catch((e) => notice(explain(e)));
  }
  function signedOut() {
    settings = {};
    TABS.forEach((t) => { $('#' + t).hidden = true; });
    $('#tabs').hidden = true; $('#login').hidden = false;
  }
  async function start() {
    const { data } = await db.auth.getSession();
    if (!data.session) { signedOut(); return; }
    try {
      settings = (await rpc('get_settings')) || {};
    } catch (e) { signedOut(); notice(explain(e)); await db.auth.signOut({ scope: 'local' }); return; }
    fillSettings(); syncType(); show('create');
  }
  document.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => show(b.dataset.tab)));
  $('#signout').addEventListener('click', async () => { await db.auth.signOut({ scope: 'local' }); location.reload(); });
  $('#login-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget, button = $('button', form);
    button.disabled = true; notice(''); status(form, 'Signing in…');
    const { error } = await db.auth.signInWithPassword({ email: form.elements.email.value.trim(), password: form.elements.password.value });
    button.disabled = false;
    if (error) { status(form, /invalid/i.test(error.message) ? 'Wrong email or password.' : explain(error), 'bad'); return; }
    form.reset(); status(form, '');
    start();
  });
  start();
})();
