require('./register.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const attribution = require('../lib/attribution.ts');
const { cleanUmamiPayload } = require('../lib/analytics.ts');

const visit = (href, referrer = '') => {
  global.window = { location: { href } };
  global.document = { referrer };
};
const storage = () => {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
};

test('the first source survives the OAuth round trip', () => {
  global.sessionStorage = storage();
  visit('https://aifriendly.eu/?utm_source=test&utm_campaign=essai&url=https%3A%2F%2Fsecret.example', 'https://www.google.com/search?q=x');
  attribution.captureAttribution();
  visit('https://aifriendly.eu/dashboard/subscribe', 'https://accounts.google.com/');
  attribution.captureAttribution();
  assert.deepEqual(attribution.readAttribution(), {
    utm_source: 'test', utm_campaign: 'essai', referrer_domain: 'www.google.com', landing_page: '/',
  });
});

test('own, OAuth and Stripe hosts are not referrers', () => {
  for (const ref of ['https://aifriendly.eu/x', 'https://accounts.google.com/', 'https://login.live.com/', 'https://checkout.stripe.com/c', '', 'junk']) {
    assert.deepEqual(attribution.buildAttribution('https://aifriendly.eu/', ref), { landing_page: '/' });
  }
});

test('blocked or corrupted storage never throws', () => {
  global.sessionStorage = { getItem() { throw new Error('blocked'); } };
  visit('https://aifriendly.eu/');
  attribution.captureAttribution();
  assert.deepEqual(attribution.readAttribution(), {});
  global.sessionStorage = { getItem: () => '{oops' };
  assert.deepEqual(attribution.readAttribution(), {});
});

test('server validation truncates values and drops anything unexpected', () => {
  assert.deepEqual(attribution.sanitizeAttribution({
    utm_source: 'a'.repeat(5000), utm_medium: 'jane@example.com', utm_campaign: '<script>',
    referrer_domain: 'evil.example/path', landing_page: 'https://evil.example', userId: 'u1',
  }), { utm_source: 'a'.repeat(100) });
  assert.equal(attribution.sanitizeUtm(`${'a'.repeat(100)}@example.com`), undefined);
  assert.equal(attribution.sanitizeUtm('Été 2026'), 'Été 2026');
  assert.ok(attribution.sanitizePath('/' + 'a'.repeat(5000)).length <= 200);
  for (const bad of [null, undefined, 'x', 3, [], { utm_source: { a: 1 } }]) {
    assert.deepEqual(attribution.sanitizeAttribution(bad), {});
  }
});

test('Umami receives neither the analysed URL, Stripe ids nor site ids', () => {
  const clean = (url, referrer = '') => cleanUmamiPayload({ url, referrer, name: 'n' }, 'https://aifriendly.eu');
  assert.deepEqual(
    clean('https://aifriendly.eu/?url=https%3A%2F%2Fsecret.example&score=5&utm_source=test#x', 'https://t.co/abc?u=1'),
    { url: '/?utm_source=test', referrer: 'https://t.co/', name: 'n' });
  assert.equal(clean('https://aifriendly.eu/dashboard/subscribe?success=true&session_id=cs_1').url, '/dashboard/subscribe');
  assert.deepEqual(
    clean('https://aifriendly.eu/dashboard/sites/cm123', '/?url=secret.example'),
    { url: '/dashboard/sites/:id', referrer: '/', name: 'n' });
  assert.equal(cleanUmamiPayload({ url: 'http://[' }, 'https://aifriendly.eu'), null);
});
