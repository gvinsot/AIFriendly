require('./register.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const created = [];
const updates = [];
let event;
const seen = new Set();
const stubs = {
  '@/auth': { auth: async () => ({ user: { id: 'u1' } }) },
  '@/lib/prisma': { prisma: {
    user: {
      findUnique: async () => ({ stripeCustomerId: 'cus_1' }),
      update: async (args) => { updates.push(args); },
    },
    trackedPayment: { create: async ({ data }) => {
      if (seen.has(data.checkoutSessionId)) throw Object.assign(new Error('unique'), { code: 'P2002' });
      seen.add(data.checkoutSessionId);
    } },
  } },
  '@/lib/stripe': { PRICE_ID: 'price_1', getStripe: () => ({
    checkout: { sessions: { create: async (args) => { created.push(args); return { url: 'https://checkout.stripe.com/x' }; } } },
    webhooks: { constructEvent: () => event },
    subscriptions: { retrieve: async () => ({ id: 'sub_1', items: { data: [] }, current_period_end: 1 }) },
  }) },
  '@/lib/base-url': { getBaseUrl: async () => 'https://aifriendly.eu' },
};
const original = Module.prototype.require;
Module.prototype.require = function (id) {
  if (stubs[id]) return stubs[id];
  return original.call(this, id.startsWith('@/') ? `${__dirname}/../${id.slice(2)}.ts` : id);
};
const checkout = require('../app/api/stripe/checkout/route.ts');
const webhook = require('../app/api/stripe/webhook/route.ts');
Module.prototype.require = original;

const post = (body) => new Request('https://aifriendly.eu/api', {
  method: 'POST', body, headers: { 'stripe-signature': 's' },
});

test('the validated source reaches the Checkout session and the subscription', async () => {
  const res = await checkout.POST(post(JSON.stringify({
    attribution: { utm_source: 'test', utm_campaign: 'essai', utm_medium: '<x>', other: 'y' },
  })));
  assert.equal(res.status, 200);
  const expected = { utm_source: 'test', utm_campaign: 'essai' };
  assert.deepEqual(created.at(-1).metadata, expected);
  assert.deepEqual(created.at(-1).subscription_data, { metadata: expected });
});

test('checkout still works without a valid body', async () => {
  for (const body of [undefined, 'not json', '[]', '{"attribution":null}']) {
    assert.equal((await checkout.POST(post(body))).status, 200);
    assert.deepEqual(created.at(-1).metadata, {});
  }
});

test('a replayed webhook activates again but counts once, even if Umami is down', async (t) => {
  t.mock.method(console, 'log', () => {});
  t.mock.method(console, 'error', () => {});
  let sends = 0;
  t.mock.method(global, 'fetch', async () => { sends += 1; throw new Error('down'); });
  event = { id: 'evt_1', type: 'checkout.session.completed', data: { object: {
    id: 'cs_1', customer: 'cus_1', subscription: 'sub_1', payment_status: 'paid', metadata: {},
  } } };
  assert.equal((await webhook.POST(post('{}'))).status, 200);
  assert.equal((await webhook.POST(post('{}'))).status, 200);
  assert.equal(updates.length, 2);
  assert.equal(sends, 1);
});
