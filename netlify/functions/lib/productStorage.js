import crypto from 'node:crypto';
import { getStore } from '@netlify/blobs';

const PRODUCT_STORE_NAME = 'sentiscope-products';

function getProductStore() {
  return getStore(PRODUCT_STORE_NAME);
}

export async function saveProductAnalysis(report) {
  const store = getProductStore();
  const id = `prod-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
  const fullRecord = {
    id,
    created_at: new Date().toISOString(),
    ...report,
  };
  await store.setJSON(id, fullRecord);
  return fullRecord;
}

export async function getProductAnalysisById(id) {
  const store = getProductStore();
  return await store.get(id, { type: 'json' });
}

export async function listAllProductAnalyses() {
  const store = getProductStore();
  const { blobs } = await store.list();
  if (!blobs || blobs.length === 0) {
    return [];
  }

  const items = await Promise.all(
    blobs.map(async (blob) => {
      try {
        return await store.get(blob.key, { type: 'json' });
      } catch {
        return null;
      }
    })
  );

  return items
    .filter((item) => item !== null && typeof item === 'object')
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

export async function deleteProductAnalysisById(id) {
  const store = getProductStore();
  const existing = await store.get(id, { type: 'json' });
  if (!existing) {
    return false;
  }
  await store.delete(id);
  return true;
}
