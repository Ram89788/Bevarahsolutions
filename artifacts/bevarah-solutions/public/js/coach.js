// AI study plan and interview practice on /ai.
(function () {
  const $ = (id) => document.getElementById(id);
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; };
  const list = (items) => { const u = el('ul'); items.forEach((t) => u.append(el('li', t))); return u; };
  const ERRORS = {
    LIMIT: 'Today\'s free limit has been reached. Please come back tomorrow.',
    BAD_REQUEST: 'Please check what you entered and try again.'
  };

  fetch('/api/coach').then((r) => r.json()).then((r) => { $('tools').hidden = !r.ready; $('soon').hidden = r.ready; }).catch(() => {});

  async function call(body) {
    const res = await fetch('/api/coach', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error);
    return data;
  }
  async function run(form, waiting, work) {
    const status = form.querySelector('[role="status"]'), buttons = form.querySelectorAll('button');
    buttons.forEach((b) => { b.disabled = true; });
    status.className = 'status'; status.textContent = waiting;
    try { await work(); status.textContent = ''; } catch (e) {
      status.classList.add('bad');
      status.textContent = ERRORS[e.message] || 'The AI could not answer just now. Please try again in a minute.';
    }
    buttons.forEach((b) => { b.disabled = false; });
  }

  $('plan-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.currentTarget, f = Object.fromEntries(new FormData(form));
    run(form, 'Writing your plan. This can take up to half a minute…', async () => {
      const r = await call({ task: 'plan', role: f.role, level: f.level, weeks: Number(f.weeks), hours: Number(f.hours), weak: f.weak });
      const out = el('ol', '', 'plan');
      r.weeks.forEach((w, i) => {
        const li = el('li');
        li.append(el('h3', 'Week ' + (i + 1) + ': ' + w.focus), list(w.tasks));
        if (w.proof) li.append(el('p', 'Show it: ' + w.proof, 'proof'));
        out.append(li);
      });
      $('plan-out').replaceChildren(out);
    });
  });

  const interview = $('interview-form');
  let question = '', earlier = [];
  async function next() {
    const r = await call({ task: 'question', role: interview.elements.role.value, earlier });
    question = r.question; earlier = [...earlier, question].slice(-8);
    $('question').textContent = question;
    interview.elements.answer.value = '';
    $('answer-part').hidden = false; $('interview-out').replaceChildren();
    $('ask').textContent = 'Ask another question';
  }
  $('ask').addEventListener('click', () => run(interview, 'Thinking of a question…', next));
  interview.elements.role.addEventListener('change', () => { earlier = []; });
  interview.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!question) return;
    run(interview, 'Reading your answer…', async () => {
      const r = await call({ task: 'feedback', role: interview.elements.role.value, question, answer: interview.elements.answer.value });
      const box = el('div', '', 'feedback');
      if (r.good.length) box.append(el('h3', 'What worked'), list(r.good));
      if (r.improve.length) box.append(el('h3', 'What to improve'), list(r.improve));
      box.append(el('h3', 'A stronger answer'), el('p', r.better));
      $('interview-out').replaceChildren(box);
    });
  });
})();
