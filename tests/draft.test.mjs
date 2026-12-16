// Offline tests for the AI relay. No API key, no network: fetch is faked.
import assert from 'node:assert/strict';
import { readInput, cleanQuestions, originAllowed, userPrompt, LIMITS } from '../lib/draft.mjs';
import { onRequestPost } from '../functions/api/questions.js';
import engine from '../engine.js';

let passed = 0;
const check = async (name, fn) => {
  try { await fn(); passed++; console.log('  ok  ' + name); }
  catch (e) { console.log('  FAIL ' + name + '\n       ' + e.message); process.exitCode = 1; }
};

console.log('AI relay');

await check('readInput caps and defaults', () => {
  const r = readInput({ topic: '  Ratios  '.padEnd(500, 'x'), standards: ['7.RP.A.2', '', 'a'.repeat(900), 'extra'], grade: 12, count: 99 });
  assert.equal(r.topic.length, LIMITS.topic);
  assert.deepEqual(r.standards.map((s) => s.length), [8, 500]);
  assert.equal(r.grade, 7);
  assert.equal(r.count, 20);
  assert.throws(() => readInput({ topic: '   ' }), /Add a topic/);
  assert.throws(() => readInput(null), /went wrong/);
});

await check('teacher text is wrapped as data in the prompt', () => {
  const p = userPrompt(readInput({ topic: 'Ratios', standards: ['7.RP.A.2'], notes: 'no word problems', grade: 7, count: 5 }));
  assert.match(p, /Write 5 questions for grade 7/);
  assert.match(p, /<standard_1>7\.RP\.A\.2<\/standard_1>/);
  assert.match(p, /<teacher_notes>no word problems<\/teacher_notes>/);
});

await check('cleanQuestions keeps only gradable questions', () => {
  const out = cleanQuestions([
    { q: 'Half of 1?', answers: ['0.5', '1/2', '.5', 'one half'], standard: '6.NS.1' },
    { q: 'Smart quotes', answers: ['it’s', 'its'], standard: '' },
    { q: 'Accent', answers: ['café'], standard: '' },               // dropped: not plain
    { q: 'Too long', answers: ['x'.repeat(41)], standard: '' },          // dropped: over 40
    { q: 'Dupe', answers: ['0.5'], standard: '' },                       // dropped: shared answer
    { q: 'Bad main, good alt', answers: ['café', 'cafe'], standard: '' }, // dropped
    { q: '', answers: ['empty'], standard: '' },                          // dropped
    { q: 'Spaces', answers: ['  carbon   dioxide ', 'CO2'], standard: 'MS-PS1-2' },
    'junk',
  ], 20);
  assert.deepEqual(out.map((q) => q.q), ['Half of 1?', 'Smart quotes', 'Spaces']);
  assert.deepEqual(out[0].answers, ['0.5', '1/2', '.5']); // max 3
  assert.deepEqual(out[1].answers, ["it's", 'its']);
  assert.deepEqual(out[2].answers, ['carbon dioxide', 'CO2']);
  assert.equal(cleanQuestions(Array(30).fill(0).map((_, i) => ({ q: 'Q' + i, answers: ['a' + i], standard: '' })), 12).length, 12);
});

await check('cleaned questions pass the engine\'s own validation', () => {
  const out = cleanQuestions([
    { q: 'A', answers: ['Jupiter'], standard: '' },
    { q: 'B', answers: ['3.5', '3.50'], standard: '' },
    { q: 'C', answers: ['jupiter'], standard: '' }, // case-only duplicate: dropped
    { q: 'D', answers: ['mitochondria'], standard: '' },
    { q: 'E', answers: ['42'], standard: '' },
    { q: 'F', answers: ['photosynthesis'], standard: '' },
  ], 20);
  const v = engine.validateQuestions(out.map((q) => ({ text: q.q, answer: q.answers[0], alsoAccept: q.answers.slice(1) })));
  assert.equal(out.length, 5);
  assert.ok(v.ok, JSON.stringify(v));
});

await check('origin must match the site', () => {
  assert.ok(originAllowed('https://mystery-pixel.pages.dev', 'https://mystery-pixel.pages.dev/api/questions'));
  assert.ok(originAllowed('http://localhost:8788', 'http://localhost:8788/api/questions'));
  assert.ok(!originAllowed('https://evil.example', 'https://mystery-pixel.pages.dev/api/questions'));
  assert.ok(!originAllowed(null, 'https://mystery-pixel.pages.dev/api/questions'));
});

// ---- the whole function, with a fake Claude ----
const URL_ = 'https://mystery-pixel.pages.dev/api/questions';
const req = (body, origin = 'https://mystery-pixel.pages.dev') => new Request(URL_, {
  method: 'POST',
  headers: { 'content-type': 'application/json', ...(origin ? { origin } : {}) },
  body: typeof body === 'string' ? body : JSON.stringify(body),
});
const good = { topic: 'Ratios', standards: ['7.RP.A.2'], notes: '', grade: 7, count: 3 };
const realFetch = globalThis.fetch;
let sent = null;
const fakeClaude = (status, payload) => {
  globalThis.fetch = async (url, init) => {
    sent = { url: String(url), headers: new Headers(init.headers), body: JSON.parse(init.body) };
    return new Response(JSON.stringify(payload), { status, headers: { 'content-type': 'application/json' } });
  };
};
const reply = (obj, stop = 'end_turn') => ({
  id: 'msg_test', type: 'message', role: 'assistant', model: 'claude-haiku-5-5',
  content: [{ type: 'text', text: JSON.stringify(obj) }], stop_reason: stop,
  usage: { input_tokens: 10, output_tokens: 10 },
});
const call = async (r, env = { ANTHROPIC_API_KEY: 'sk-test-fake' }) => {
  const res = await onRequestPost({ request: r, env });
  return { status: res.status, body: await res.json() };
};

await check('happy path returns cleaned questions and sends the right request', async () => {
  fakeClaude(200, reply({ questions: [
    { q: 'Unit rate of 6 miles in 2 hours?', answers: ['3', '3 mph'], standard: '7.RP.A.2' },
    { q: 'Accent', answers: ['café'], standard: '7.RP.A.2' },
    { q: 'Ratio 2:4 simplified?', answers: ['1:2'], standard: '7.RP.A.2' },
  ] }));
  const { status, body } = await call(req(good));
  assert.equal(status, 200);
  assert.equal(body.questions.length, 2);
  assert.equal(body.questions[0].standard, '7.RP.A.2');
  assert.match(sent.url, /\/v1\/messages$/);
  assert.match(sent.headers.get('x-api-key') || sent.headers.get('authorization'), /sk-test-fake/);
  assert.equal(sent.body.model, 'claude-haiku-5-5');
  assert.equal(sent.body.output_config.format.type, 'json_schema');
});

await check('wrong origin, huge body, bad JSON, missing key are refused before calling Claude', async () => {
  sent = null;
  assert.equal((await call(req(good, 'https://evil.example'))).status, 403);
  assert.equal((await call(req(good, null))).status, 403);
  assert.equal((await call(req({ ...good, notes: 'x'.repeat(5000) }))).status, 413);
  assert.equal((await call(req('{not json'))).status, 400);
  const nokey = await call(req(good), {});
  assert.equal(nokey.status, 503);
  assert.match(nokey.body.error, /type them yourself/);
  assert.equal(sent, null);
});

await check('refusal, empty result and API errors become friendly messages', async () => {
  fakeClaude(200, reply({ questions: [] }, 'refusal'));
  assert.equal((await call(req(good))).status, 422);
  fakeClaude(200, reply({ questions: [{ q: 'x', answers: ['café'], standard: '' }] }));
  assert.match((await call(req(good))).body.error, /No usable questions/);
  fakeClaude(401, { type: 'error', error: { type: 'authentication_error', message: 'bad key' } });
  const auth = await call(req(good));
  assert.equal(auth.status, 503);
  assert.doesNotMatch(auth.body.error, /key/i); // never tell the teacher about the key
  fakeClaude(429, { type: 'error', error: { type: 'rate_limit_error', message: 'slow down' } });
  assert.equal((await call(req(good))).status, 429);
});

globalThis.fetch = realFetch;
console.log(`\n${passed} checks passed`);
