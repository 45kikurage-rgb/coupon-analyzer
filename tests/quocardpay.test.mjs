import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const sandbox = { URL };
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(new URL('../public/url-rules.js', import.meta.url), 'utf8'), sandbox);
const rules = sandbox.CouponUrlRules;
// Dummy code only. Never put a live QUO card code in fixtures.
const url = 'https://br.quocardpay.jp/card/TESTONLY12345678';

test('QUO Card Pay input enables analysis and keeps capture disabled', () => {
  assert.equal(rules.isSupportedAnalysisUrl(url), true);
  assert.equal(rules.isSupportedAnalysisUrl(url + '/'), true);
  assert.equal(rules.isSupportedCaptureUrl(url), false);
});

test('QUO Card Pay rejects non-card, malformed and foreign URLs', () => {
  for (const value of [
    url.replace('https:', 'http:'),
    url.replace('br.quocardpay.jp', 'br.quocardpay.jp.example.com'),
    url.replace('https://', 'https://user:secret@'),
    url.replace('br.quocardpay.jp', 'br.quocardpay.jp:8443'),
    'https://br.quocardpay.jp/card/TESTONLY1234567',
    'https://br.quocardpay.jp/card/TESTONLY123456789',
    'https://br.quocardpay.jp/card/TEST-ONLY1234567',
    'https://br.quocardpay.jp/other/TESTONLY12345678',
    url + '?a=1',
    url + '#x',
    url + '/extra',
  ]) {
    assert.equal(rules.isSupportedAnalysisUrl(value), false, value);
    assert.equal(rules.isSupportedCaptureUrl(value), false, value);
  }
});

test('QUO Card Pay result shows balance, expiry and used state', () => {
  const analyzer = fs.readFileSync(new URL('../public/analyzer.js', import.meta.url), 'utf8');
  assert.match(analyzer, /item\.site === "quocardpay"/);
  assert.match(analyzer, /利用済み（残高0円）/);
  assert.match(analyzer, /残高 \$\{item\.giftValueYen\.toLocaleString\("ja-JP"\)\}円/);
});

test('supported list wording includes QUO Card Pay', () => {
  const html = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.match(html, /CoCo壱番屋・QUOカードPayのURLを貼り付け/);
  assert.match(html, /CoCo壱番屋、QUOカードPayの商品情報/);
});
