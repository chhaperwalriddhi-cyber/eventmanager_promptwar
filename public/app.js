(() => {
  'use strict';

  const form = document.getElementById('plan-form');
  const submitBtn = document.getElementById('submit');
  const statusEl = document.getElementById('status');
  const results = document.getElementById('results');
  const FIELDS = ['eventType', 'date', 'budget', 'guests'];

  const inr = (n) => '₹' + Number(n).toLocaleString('en-IN');

  // Build DOM safely. Only textContent is used, so model output can never inject markup.
  function el(tag, props, ...children) {
    const node = document.createElement(tag);
    Object.entries(props || {}).forEach(([k, v]) => {
      if (k === 'className') node.className = v;
      else if (k === 'dataset') Object.assign(node.dataset, v);
      else node.setAttribute(k, v);
    });
    children.forEach((c) => node.append(typeof c === 'string' ? document.createTextNode(c) : c));
    return node;
  }

  function localToday() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
  form.elements.date.min = localToday();

  function clearErrors() {
    FIELDS.forEach((f) => {
      document.getElementById(`err-${f}`).textContent = '';
      form.elements[f].removeAttribute('aria-invalid');
    });
  }

  function showErrors(errors) {
    let first = null;
    FIELDS.forEach((f) => {
      if (errors[f]) {
        document.getElementById(`err-${f}`).textContent = errors[f];
        form.elements[f].setAttribute('aria-invalid', 'true');
        first = first || form.elements[f];
      }
    });
    if (first) first.focus();
  }

  function setStatus(text, isError = false) {
    statusEl.textContent = text;
    statusEl.classList.toggle('is-error', isError);
  }

  function fill(id, nodes) {
    const target = document.getElementById(id);
    target.replaceChildren(...nodes);
  }

  function render(data) {
    const { plan, log, stats, unresolved } = data;

    const notice = document.getElementById('notice');
    notice.hidden = !data.notice;
    notice.textContent = data.notice || '';

    document.getElementById('summary').textContent = data.summary || '';
    document.getElementById('stats').textContent =
      `Devil's Advocate found ${stats.issuesFound} problem(s); ${stats.issuesFixed} fixed in ${stats.revisionRounds} revision round(s).` +
      (data.mode === 'demo' ? ' (Running in demo mode with the built-in planner.)' : '');

    fill('log', log.map((entry) => el('li', null,
      el('span', { className: 'badge', dataset: { agent: entry.agent } }, entry.agent),
      el('span', null, entry.text, entry.round > 0 ? ` (round ${entry.round})` : ''),
    )));

    document.getElementById('unresolved-box').hidden = unresolved.length === 0;
    fill('unresolved', unresolved.map((u) => el('li', null, `[${u.section}] ${u.problem} ${u.fix}`)));

    fill('schedule', plan.schedule.map((r) => el('tr', null,
      el('td', null, r.time), el('td', null, r.activity), el('td', null, r.notes))));

    fill('budget-rows', plan.budget.map((r) => {
      const bar = el('div', { className: 'bar', 'aria-hidden': 'true' }, el('span'));
      bar.firstChild.style.width = `${Math.min(100, r.percent)}%`;
      return el('tr', null,
        el('td', null, r.category),
        el('td', null, inr(r.amount)),
        el('td', null, `${r.percent}%`, bar),
        el('td', null, r.note));
    }));
    document.getElementById('budget-total').textContent = inr(plan.budget.reduce((s, r) => s + r.amount, 0));

    fill('checklist', plan.checklist.map((t, i) => {
      const id = `task-${i}`;
      return el('li', null,
        el('label', { for: id },
          el('input', { type: 'checkbox', id }),
          el('span', null,
            t.task,
            el('br'),
            el('span', { className: 'meta' }, `Due ${t.due} · `),
            el('span', { className: `meta pri-${t.priority}` }, `${t.priority} priority`),
            el('span', { className: 'meta' }, t.category ? ` · ${t.category}` : ''))));
    }));

    results.hidden = false;
    results.focus();
    results.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearErrors();

    const body = {
      eventType: form.elements.eventType.value,
      date: form.elements.date.value,
      budget: form.elements.budget.value,
      guests: form.elements.guests.value,
    };

    submitBtn.disabled = true;
    results.hidden = true;
    setStatus('The agents are working. This can take up to a minute...');

    try {
      const res = await fetch('/api/plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.errors) showErrors(data.errors);
        setStatus(data.error || 'Something went wrong. Please try again.', true);
        return;
      }
      render(data);
      setStatus('Your plan is ready.');
    } catch {
      setStatus('Could not reach the server. Check your connection and try again.', true);
    } finally {
      submitBtn.disabled = false;
    }
  });

  document.getElementById('print').addEventListener('click', () => window.print());
})();
