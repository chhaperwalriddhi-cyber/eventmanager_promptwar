'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../src/server');
const { createDemoEngine } = require('../src/demo');
const { parseJson } = require('../src/llm');

const TODAY = '2026-12-09';
const body = { eventType: 'Wedding', date: '2026-12-25', budget: 500000, guests: 150 };

function start(engine = createDemoEngine()) {
  return new Promise((resolve) => {
    const server = createApp({ engine, today: () => TODAY }).listen(0, '127.0.0.1', () => {
      resolve({ server, url: `http://127.0.0.1:${server.address().port}` });
    });
  });
}

const post = (url, payload, raw) =>
  fetch(`${url}/api/plan`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: raw ?? JSON.stringify(payload) });

test('health check and static page', async () => {
  const { server, url } = await start();
  try {
    const health = await (await fetch(`${url}/api/health`)).json();
    assert.deepEqual(health, { status: 'ok', mode: 'demo' });
    const page = await fetch(url);
    assert.equal(page.status, 200);
    assert.match(await page.text(), /Event Manager AI/);
    assert.ok(page.headers.get('content-security-policy'));
  } finally {
    server.close();
  }
});

test('POST /api/plan returns a full plan', async () => {
  const { server, url } = await start();
  try {
    const res = await post(url, body);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok(data.plan.schedule.length >= 4);
    assert.equal(data.plan.budget.reduce((s, i) => s + i.amount, 0), body.budget);
    assert.ok(data.plan.checklist.length >= 8);
    assert.ok(data.log.some((l) => l.agent === 'Mastermind'));
  } finally {
    server.close();
  }
});

test('invalid input gets a 400 with field errors', async () => {
  const { server, url } = await start();
  try {
    const res = await post(url, { ...body, guests: 0, budget: -1 });
    assert.equal(res.status, 400);
    const data = await res.json();
    assert.ok(data.errors.guests && data.errors.budget);
  } finally {
    server.close();
  }
});

test('malformed JSON gets a 400, not a stack trace', async () => {
  const { server, url } = await start();
  try {
    const res = await post(url, null, '{not json');
    assert.equal(res.status, 400);
    assert.match((await res.json()).error, /valid JSON/);
  } finally {
    server.close();
  }
});

test('if the AI engine fails, the rule-based planner takes over', async () => {
  const broken = { mode: 'live', assign: async () => { throw new Error('boom'); } };
  const { server, url } = await start(broken);
  try {
    const res = await post(url, body);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.mode, 'fallback');
    assert.ok(data.notice);
  } finally {
    server.close();
  }
});

test('unknown API routes return JSON 404', async () => {
  const { server, url } = await start();
  try {
    const res = await fetch(`${url}/api/nope`);
    assert.equal(res.status, 404);
    assert.ok((await res.json()).error);
  } finally {
    server.close();
  }
});

test('parseJson tolerates code fences and surrounding text', () => {
  assert.deepEqual(parseJson('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(parseJson('Here you go: {"a":2} thanks'), { a: 2 });
  assert.throws(() => parseJson('no json here'));
});
