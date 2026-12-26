// "Ask Bevarah" chat. Common questions have written answers. Other questions go to the AI when it is switched on.
(function () {
  const FAQ = [
    { q: 'What internships do you have?', keys: ['internship', 'intern', 'domain', 'course', 'java', 'python', 'data science', 'devops'], page: '/internships',
      a: 'We offer internships in Java, Python, Data Science, Full Stack, AWS and Cloud, and DevOps. You learn by working on a live project.' },
    { q: 'What is the fee or stipend?', keys: ['fee', 'stipend', 'cost', 'price', 'money', 'pay', 'salary', 'free', 'duration', 'how long', 'weeks', 'months'], page: '/contact',
      a: 'We explain the duration, and any fee or stipend, in person before you decide. Contact us and we will arrange a time.' },
    { q: 'How do I apply?', keys: ['apply', 'join', 'register', 'admission', 'resume'], page: '/internships',
      a: 'Fill in the short form on the internships page. We will contact you by email about the next steps.' },
    { q: 'Do you teach workshops at colleges?', keys: ['workshop', 'seminar', 'training', 'college visit'], page: '/internships',
      a: 'Yes. We come to your college and teach programming, cloud and data topics in person.' },
    { q: 'How do I verify a certificate?', keys: ['verify', 'certificate', 'genuine', 'qr', 'fake'], page: '/verify',
      a: 'Scan the QR code on the certificate, or enter its ID on the Verify page.' },
    { q: 'What does Bevarah do?', keys: ['what do you do', 'about', 'company', 'bevarah', 'founder', 'product', 'lms', 'platform', 'software'], page: '/about',
      a: 'We build AI learning software for colleges, and give students internships on live projects. Ramu Bevara founded the company in Andhra Pradesh.' },
    { q: 'How can I contact you?', keys: ['contact', 'phone', 'call', 'whatsapp', 'email', 'address', 'location', 'demo'], page: '/contact',
      a: 'You can call, WhatsApp, email or send a form. Everything is on the contact page.' }
  ];
  const NAMES = { '/internships': 'Internships', '/contact': 'Contact us', '/verify': 'Verify a certificate', '/about': 'About Bevarah', '/lms': 'Our platform', '/ai': 'AI practice', '/technology': 'Technology' };
  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props || {}); n.append(...kids); return n; };

  let ai = false, asked = [];
  const log = el('div', { className: 'chat-log' });
  log.setAttribute('role', 'log');
  const input = el('input', { name: 'question', maxLength: 400, autocomplete: 'off', placeholder: 'Type your question', required: true });
  input.setAttribute('aria-label', 'Your question');
  const send = el('button', { type: 'submit', className: 'btn primary', textContent: 'Ask' });
  const form = el('form', { className: 'chat-form' }, input, send);
  const close = el('button', { type: 'button', className: 'chat-close', textContent: 'Close' });
  const note = el('p', { className: 'chat-note' });
  const panel = el('section', { className: 'chat', id: 'chat', hidden: true }, el('div', { className: 'chat-head' }, el('h2', { textContent: 'Ask Bevarah' }), close), log, form, note);
  panel.setAttribute('aria-label', 'Ask Bevarah');
  const open = el('button', { type: 'button', className: 'chat-open', textContent: 'Ask Bevarah' });
  open.setAttribute('aria-expanded', 'false'); open.setAttribute('aria-controls', 'chat');
  document.body.append(panel, open);

  function say(text, who, page) {
    const m = el('div', { className: 'msg ' + who }, el('p', { textContent: text }));
    if (page) m.append(el('a', { href: page, textContent: NAMES[page] }));
    log.append(m); log.scrollTop = log.scrollHeight;
    return m;
  }
  function written(question) {
    const t = ' ' + question.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ') + ' ';
    let best = null, score = 0;
    FAQ.forEach((f) => {
      const n = f.keys.filter((k) => t.includes(' ' + k)).reduce((sum, k) => sum + (f.page === '/contact' && f.keys.includes('fee') ? 1.5 : 1) * (k === 'bevarah' || k === 'company' ? 0.4 : 1), 0);
      if (n > score) { best = f; score = n; }
    });
    return best;
  }
  function fallback(question) {
    const f = written(question);
    if (f) say(f.a, 'bot', f.page);
    else say('I do not have an answer for that. Please contact us and a person will help you.', 'bot', '/contact');
  }

  function start() {
    say('Hello! Ask me about our internships, workshops or software.', 'bot');
    const quick = el('div', { className: 'quick' });
    FAQ.slice(0, 5).forEach((f) => {
      const b = el('button', { type: 'button', textContent: f.q });
      b.addEventListener('click', () => { say(f.q, 'me'); say(f.a, 'bot', f.page); });
      quick.append(b);
    });
    log.append(quick);
    note.textContent = 'Automatic assistant for people aged 18 or older. It can be wrong. Google processes and may use what you type, so do not share personal details.';
    fetch('/api/chat').then((r) => r.json()).then((r) => { ai = r.ready === true; }).catch(() => {});
  }
  function toggle(show) {
    if (show && !log.childElementCount) start();
    panel.hidden = !show; open.hidden = show; open.setAttribute('aria-expanded', String(show));
    (show ? input : open).focus();
  }
  open.addEventListener('click', () => toggle(true));
  close.addEventListener('click', () => toggle(false));
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') toggle(false); });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const question = input.value.trim();
    if (!question) return;
    input.value = ''; say(question, 'me');
    if (!ai) { fallback(question); return; }
    send.disabled = true;
    const wait = say('Thinking…', 'bot');
    try {
      const res = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question, earlier: asked }) });
      const r = await res.json();
      wait.remove();
      if (!res.ok) throw new Error(r.error);
      say(r.answer, 'bot', r.page);
      asked = [...asked, 'Visitor: ' + question, 'Assistant: ' + r.answer].slice(-4);
    } catch (e) { wait.remove(); fallback(question); }
    send.disabled = false; input.focus();
  });
})();
