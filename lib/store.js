// Storage abstraction.
//
// Production: Netlify Blobs (stores "portfolio" and "portfolio-assets"),
// exactly as before. Local development / tests: an in-process in-memory
// store with the same semantics, so the admin and API tests work without a
// Netlify context. The fallback is per-process memory — it is NOT a
// production database and is never used when Blobs responds.

const memory = () => {
  if (!globalThis.__portfolioMemoryStores) globalThis.__portfolioMemoryStores = new Map();
  return globalThis.__portfolioMemoryStores;
};

function memStore(name) {
  const all = memory();
  if (!all.has(name)) all.set(name, new Map());
  return all.get(name);
}

async function blobsStore(name) {
  const { getStore } = await import("@netlify/blobs");
  return getStore({ name, consistency: "strong" });
}

function isBlobsAvailable() {
  // In the sandbox / plain `next dev`, the env vars Netlify injects are
  // absent and getStore() throws. Short-circuit to memory there; on Netlify
  // we always try Blobs first.
  return Boolean(process.env.NETLIFY || process.env.NETLIFY_BLOBS_CONTEXT || process.env.BLOBS_CONTEXT);
}

async function withBlobs(name, fn) {
  if (!isBlobsAvailable()) throw new Error("blobs-unavailable-locally");
  const store = await blobsStore(name);
  return fn(store);
}

const asBuffer = (v) => Buffer.from(v);

// --- JSON helpers -----------------------------------------------------------

export async function storeGetJson(name, key) {
  try {
    return await withBlobs(name, (s) => s.get(key, { type: "json" }));
  } catch {
    const hit = memStore(name).get(key);
    if (!hit) return null;
    try { return JSON.parse(asBuffer(hit.value).toString("utf8")); } catch { return null; }
  }
}

export async function storeSetJson(name, key, value) {
  try {
    await withBlobs(name, (s) => s.setJSON(key, value));
  } catch {
    memStore(name).set(key, { value: Buffer.from(JSON.stringify(value)), metadata: {} });
  }
}

export async function storeDelete(name, key) {
  try {
    await withBlobs(name, (s) => s.delete(key));
  } catch {
    memStore(name).delete(key);
  }
}

// --- Binary helpers (assets) -----------------------------------------------

export async function storePutBuffer(name, key, data, metadata) {
  try {
    await withBlobs(name, (s) => s.set(key, data, { metadata }));
  } catch {
    memStore(name).set(key, { value: Buffer.from(data), metadata: metadata || {} });
  }
}

export async function storeGetBufferWithMeta(name, key) {
  try {
    const r = await withBlobs(name, (s) => s.getWithMetadata(key, { type: "arrayBuffer" }));
    return r && r.data ? { data: r.data, metadata: r.metadata || {} } : null;
  } catch {
    const hit = memStore(name).get(key);
    if (!hit) return null;
    const buf = asBuffer(hit.value);
    return { data: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), metadata: hit.metadata || {} };
  }
}

export async function storeGetMeta(name, key) {
  try {
    const r = await withBlobs(name, (s) => s.getMetadata(key));
    return r?.metadata || null;
  } catch {
    return memStore(name).get(key)?.metadata || null;
  }
}

/** List keys (optionally prefixed) with their metadata, newest shape unified. */
export async function storeList(name, prefix = "") {
  try {
    const listed = await withBlobs(name, async (s) => {
      const out = [];
      let cursor;
      do {
        const page = await s.list({ prefix, cursor });
        for (const b of page.blobs || []) out.push({ key: b.key, metadata: b.metadata || {} });
        cursor = page.cursor;
      } while (cursor);
      return out;
    });
    return listed;
  } catch {
    return [...memStore(name).entries()]
      .filter(([k]) => k.startsWith(prefix))
      .map(([key, v]) => ({ key, metadata: v.metadata || {} }));
  }
}

export function memoryStoreSnapshot(name) {
  return [...memStore(name).keys()];
}
