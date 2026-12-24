(function () {
  const form = document.getElementById('verify-form');
  const input = document.getElementById('code');
  const out = document.getElementById('result');
  const TYPES = {
    internship_certificate: 'Internship certificate',
    workshop_certificate: 'Workshop certificate',
    offer_letter: 'Internship offer letter'
  };
  const date = (s) => new Date(s + 'T00:00:00Z').toLocaleDateString('en-IN',
    { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

  function show(kind, title, text, rows) {
    const box = document.createElement('div');
    box.className = 'result ' + kind;
    const h = document.createElement('h2');
    h.textContent = title;
    const p = document.createElement('p');
    p.textContent = text;
    box.append(h, p);
    if (rows) {
      const dl = document.createElement('dl');
      rows.filter((r) => r[1]).forEach(([label, value]) => {
        const dt = document.createElement('dt'); dt.textContent = label;
        const dd = document.createElement('dd'); dd.textContent = value;
        dl.append(dt, dd);
      });
      box.append(dl);
    }
    out.replaceChildren(box);
  }

  async function check(raw) {
    const code = raw.trim().toUpperCase();
    if (!code) { input.focus(); return; }
    out.textContent = 'Checking…';
    try {
      const d = await window.bevarahRpc('verify_document', { p_code: code });
      if (!d) {
        show('none', 'No record found', 'We have no document with the ID ' + code +
          '. Check it against the document, or email hello@bevarahsolutions.com.');
        return;
      }
      const rows = [
        ['Name', d.person_name], ['Document', TYPES[d.doc_type]],
        ['Awarded for', d.doc_type === 'workshop_certificate' ? (d.award === 'participation' ? 'Participation' : 'Completion') : ''],
        ['Program', d.program], ['Dates', d.start_date ? date(d.start_date) + ' to ' + date(d.end_date) : ''], ['Duration', d.duration],
        ['Hours', d.hours ? String(Number(d.hours)) : ''], ['Mode', d.mode], ['Grade', d.grade], ['Project', d.project],
        ['Issued on', date(d.issue_date)], ['ID', d.code]
      ];
      if (d.revoked) {
        show('revoked', 'This document was withdrawn', 'Bevarah Solutions issued it but it is no longer valid.', rows);
      } else {
        show('valid', 'Genuine document', 'Issued by Bevarah Solutions Private Limited. Check that these details match the copy you have.', rows);
      }
    } catch (e) {
      show('none', 'We could not check this right now', 'This is a problem on our side or with your connection, not with the document. Please try again.');
    }
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    history.replaceState(null, '', location.pathname + '?id=' + encodeURIComponent(input.value.trim()));
    check(input.value);
  });
  const id = new URLSearchParams(location.search).get('id');
  if (id) { input.value = id; check(id); }
})();
