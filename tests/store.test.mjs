// Persistence tests over the storage abstraction (in-memory fallback locally,
// Netlify Blobs in production — same semantics).
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.ADMIN_PASSWORD = "store-test-password";

const store = await import("../lib/store.js");

test("JSON round-trip and delete in the fallback store", async () => {
  await store.storeSetJson("portfolio", "test:key", { a: 1, nested: { b: [1, 2] } });
  assert.deepEqual(await store.storeGetJson("portfolio", "test:key"), { a: 1, nested: { b: [1, 2] } });
  assert.equal(await store.storeGetJson("portfolio", "test:missing"), null);
  await store.storeDelete("portfolio", "test:key");
  assert.equal(await store.storeGetJson("portfolio", "test:key"), null);
});

test("binary asset round-trip carries metadata", async () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
  await store.storePutBuffer("portfolio-assets", "media-test", png, { type: "image/png", size: png.length, updated: 42 });
  const got = await store.storeGetBufferWithMeta("portfolio-assets", "media-test");
  assert.equal(got.metadata.type, "image/png");
  assert.deepEqual([...new Uint8Array(got.data)], [...png]);
  const listed = await store.storeList("portfolio-assets", "media-");
  assert.ok(listed.some((x) => x.key === "media-test"));
});
