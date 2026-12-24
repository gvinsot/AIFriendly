require('./register.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const { trackPayment } = require('../lib/payment-tracking.ts');

const PROD = 'https://aifriendly.eu';
const session = (o = {}) => ({
  id: 'cs_1', payment_status: 'paid', customer: 'cus_1', customer_email: 'jane@example.com',
  metadata: { utm_source: 'test', utm_campaign: 'essai', userId: 'u1' }, ...o,
});
const db = () => {
  const seen = new Set();
  return { seen, trackedPayment: { create: async ({ data }) => {
    if (seen.has(data.checkoutSessionId)) throw Object.assign(new Error('unique'), { code: 'P2002' });
    seen.add(data.checkoutSessionId);
  } } };
};
let sent;
let reply;
test.beforeEach((t) => {
  sent = [];
  reply = async () => Response.json({ cache: 'x' });
  global.fetch = async (url, init) => { sent.push({ url, init }); return reply(); };
  t.mock.method(console, 'error', () => {});
});

test('a webhook received twice, even concurrently, counts one payment', async () => {
  const d = db();
  await Promise.all([trackPayment(d, session(), PROD), trackPayment(d, session(), PROD)]);
  await trackPayment(d, session(), PROD);
  assert.equal(sent.length, 1);
  await trackPayment(d, session({ id: 'cs_2' }), PROD);
  assert.equal(sent.length, 2);
});

test('the event carries the source and no personal data', async () => {
  await trackPayment(db(), session(), PROD);
  const { payload } = JSON.parse(sent[0].init.body);
  assert.equal(payload.name, 'paiement');
  assert.deepEqual(payload.data, { utm_source: 'test', utm_campaign: 'essai' });
  assert.doesNotMatch(sent[0].init.body, /jane|cus_1|cs_1|u1/);
  assert.match(sent[0].init.headers['User-Agent'], /^Mozilla/);
});

test('unpaid sessions and QA send and record nothing', async () => {
  const d = db();
  await trackPayment(d, session({ payment_status: 'unpaid' }), PROD);
  await trackPayment(d, session({ payment_status: 'no_payment_required' }), PROD);
  await trackPayment(d, session(), 'https://qa.aifriendly.eu');
  assert.equal(sent.length, 0);
  assert.equal(d.seen.size, 0);
});

test('an Umami or database outage never fails the webhook', async () => {
  reply = async () => { throw new Error('down'); };
  await trackPayment(db(), session(), PROD);
  reply = async () => new Response('Forbidden', { status: 403 });
  await trackPayment(db(), session(), PROD);
  sent = [];
  await trackPayment({ trackedPayment: { create: async () => { throw new Error('db down'); } } }, session(), PROD);
  assert.equal(sent.length, 0);
});
