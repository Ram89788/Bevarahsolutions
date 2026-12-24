// Shared by every public page: database calls, company details, enquiry forms.
(function () {
  const cfg = window.BEVARAH;

  async function rpc(name, args) {
    const res = await fetch(cfg.supabaseUrl + '/rest/v1/rpc/' + name, {
      method: 'POST',
      headers: { apikey: cfg.supabaseKey, 'Content-Type': 'application/json' },
      body: JSON.stringify(args || {})
    });
    const text = await res.text();
    let body = null;
    try { body = text ? JSON.parse(text) : null; } catch (e) { /* not JSON */ }
    if (!res.ok) throw new Error((body && body.message) || 'HTTP ' + res.status);
    return body;
  }
  window.bevarahRpc = rpc;

  // Only accept pictures we stored ourselves.
  const isImage = (v) => typeof v === 'string' && /^data:image\/(png|jpeg);base64,/.test(v);

  const menu = document.querySelector('.menu');
  if (menu) {
    const nav = document.getElementById('nav');
    menu.hidden = false; nav.classList.add('can-fold');
    menu.addEventListener('click', () => {
      const open = menu.getAttribute('aria-expanded') !== 'true';
      menu.setAttribute('aria-expanded', String(open)); nav.classList.toggle('open', open);
    });
  }

  // Fill in company details. Anything not entered in the admin panel stays hidden.
  rpc('company_info').then((info) => {
    document.querySelectorAll('[data-company]').forEach((el) => {
      const value = info[el.dataset.company];
      if (!value) return;
      el.textContent = value;
      const row = el.closest('[data-company-row]');
      if (row) row.hidden = false;
    });
    const digits = (info.phone || '').replace(/\D/g, '').replace(/^0+/, '');
    const full = digits.length === 10 ? '91' + digits : digits;
    if (full.length >= 11) {
      document.querySelectorAll('[data-tel]').forEach((a) => { a.href = 'tel:+' + full; a.hidden = false; });
      document.querySelectorAll('[data-whatsapp]').forEach((a) => { a.href = 'https://wa.me/' + full; a.hidden = false; });
    }
    if (isImage(info.logo)) {
      document.querySelectorAll('[data-logo]').forEach((el) => {
        const img = new Image();
        img.src = info.logo;
        img.alt = 'Bevarah Solutions';
        el.replaceChildren(img);
      });
    }
    const photo = document.querySelector('[data-founder-photo]');
    if (photo && isImage(info.founder_photo)) {
      photo.src = info.founder_photo;
      photo.alt = info.founder_name || 'Founder';
      photo.hidden = false;
    }
  }).catch(() => { /* the page still works without these details */ });

  // Enquiry forms
  document.querySelectorAll('form[data-enquiry]').forEach((form) => {
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const status = form.querySelector('[role="status"]');
      const button = form.querySelector('button[type="submit"]');
      const data = Object.fromEntries(new FormData(form));
      if (data.website) return; // hidden box that only bots fill in
      button.disabled = true;
      status.className = 'status';
      status.textContent = 'Sending…';
      try {
        const file = data.resume;
        let resume = null;
        if (file && file.size) {
          const ext = (file.name.match(/\.(pdf|docx?)$/i) || [])[1];
          if (!ext || file.size > 5 * 1024 * 1024) throw new Error('BAD_FILE');
          const types = { pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
          resume = 'new/' + crypto.randomUUID() + '.' + ext.toLowerCase();
          const up = await fetch(cfg.supabaseUrl + '/storage/v1/object/resumes/' + resume, {
            method: 'POST', body: file,
            headers: { apikey: cfg.supabaseKey, Authorization: 'Bearer ' + cfg.supabaseKey, 'Content-Type': types[ext.toLowerCase()] }
          });
          if (!up.ok) throw new Error('UPLOAD');
        }
        const extra = [['Degree', data.degree], ['Year', data.year], ['Duration', data.duration], ['Profile', data.profile]]
          .filter((x) => x[1]).map((x) => x[0] + ': ' + x[1]);
        const message = [...extra, data.message].filter(Boolean).join('\n');
        await rpc('submit_enquiry', {
          p_kind: { Workshop: 'workshop', Internship: 'internship' }[data.topic || data.program] || form.dataset.enquiry, p_name: data.name, p_email: data.email,
          p_phone: data.phone || null, p_college: data.college || null,
          p_program: data.program || data.topic || null, p_message: message || null, p_resume: resume
        });
        form.reset();
        status.classList.add('ok');
        status.textContent = 'Thank you. We have received your message and will reply by email.';
      } catch (e) {
        status.classList.add('bad');
        status.textContent = e.message === 'BAD_FILE' ? 'Please choose a PDF or Word file smaller than 5 MB.' : e.message === 'TOO_MANY'
          ? 'We have already received several messages from you. Please try again in an hour.'
          : 'Your message was not sent. Please try again, or email hello@bevarahsolutions.com.';
      }
      button.disabled = false;
    });
  });

  // "Apply" buttons choose the matching program in the form.
  document.querySelectorAll('[data-pick]').forEach((link) => {
    link.addEventListener('click', () => {
      const select = document.getElementById('program');
      if (select) select.value = link.dataset.pick;
    });
  });
})();
