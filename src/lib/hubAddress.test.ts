// node --test src/lib/hubAddress.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";

const store = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
};
const { hubOrigin, seedHubOrigin } = await import("./hubAddress.ts");

test("empty device has no hub", () => {
  store.clear();
  assert.equal(hubOrigin(), "");
});

test("seed fills an empty device and keeps only the origin", () => {
  store.clear();
  seedHubOrigin("https://hub.example.ts.net/observatory/page.html");
  assert.equal(hubOrigin(), "https://hub.example.ts.net");
});

test("seed never overwrites a saved hub", () => {
  store.clear();
  seedHubOrigin("https://first.example.ts.net");
  seedHubOrigin("https://second.example.ts.net");
  assert.equal(hubOrigin(), "https://first.example.ts.net");
});

test("plain http and junk are refused", () => {
  store.clear();
  seedHubOrigin("http://hub.example.ts.net");
  assert.equal(hubOrigin(), "");
  store.set("hubOrigin_v1", "not a url");
  assert.equal(hubOrigin(), "");
});
