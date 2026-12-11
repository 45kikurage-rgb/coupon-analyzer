import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

function loadCapture(fetch) {
  const nodes = new Map();
  const node = () => ({
    value: "", textContent: "", innerHTML: "", className: "", style: {}, disabled: false,
    children: [], listeners: {},
    classList: { add() {}, remove() {}, toggle() {} },
    addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); },
    append(child) { this.children.push(child); },
    querySelector() { return node(); },
    remove() {},
  });
  const get = (key) => {
    if (!nodes.has(key)) nodes.set(key, node());
    return nodes.get(key);
  };
  vm.runInNewContext(
    fs.readFileSync(new URL("../public/url-rules.js", import.meta.url), "utf8") + "\n" +
    fs.readFileSync(new URL("../public/capture.js", import.meta.url), "utf8"),
    {
      document: { querySelector: get, createElement: node, body: node() },
      navigator: {}, URL, Blob, Uint8Array, TextEncoder, atob, fetch,
      setTimeout, clearTimeout,
    },
  );
  return get;
}

const sevenUrls = (count) => Array.from(
  { length: count },
  (_, i) => `https://coupon.sej.co.jp/order/cpnsp_03.do?hansoku_id=synthetic${i + 1}`,
).join("\n");

test("capture accepts 2000 URLs in one run without raising concurrency", async () => {
  let calls = 0, active = 0, maxActive = 0;
  const get = loadCapture(async () => {
    calls += 1;
    active += 1;
    maxActive = Math.max(maxActive, active);
    await new Promise((resolve) => setImmediate(resolve));
    active -= 1;
    return {
      ok: true,
      json: async () => ({ base64: "UE5H", mimeType: "image/png", site: "seven", barcode: "12345678" }),
    };
  });
  get("#input").value = sevenUrls(2000);
  for (const fn of get("#input").listeners.input) fn();
  assert.match(get("#counter").textContent, /2000 \/ 2,000件/);
  for (const fn of get("#fastStart").listeners.click) await fn();
  assert.equal(calls, 2000);
  assert.ok(maxActive <= 10, `maxActive=${maxActive}`);
  assert.match(get("#status").textContent, /完了：2000 \/ 2000件/);
  assert.match(get("#summary").innerHTML, /成功 2000件/);
  assert.match(get("#summary").innerHTML, /重複 1999件/);
  assert.equal(get("#grid").children.length, 2000);
  assert.match(get("#grid").children[999].innerHTML, /1000/);
  assert.match(get("#grid").children[1999].innerHTML, /2000/);
});

test("capture refuses 2001 URLs without silently discarding any", async () => {
  let calls = 0;
  const get = loadCapture(async () => { calls += 1; throw new Error("unexpected request"); });
  get("#input").value = sevenUrls(2001);
  for (const fn of get("#stableStart").listeners.click) await fn();
  assert.equal(calls, 0);
  assert.match(get("#status").textContent, /2,000件まで/);
  assert.match(get("#status").textContent, /2,001件/);
});
