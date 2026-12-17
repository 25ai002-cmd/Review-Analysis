import crypto from 'node:crypto';
import { getStore } from '@netlify/blobs';

const STORE_NAME = 'sentiscope-reviews';

function getReviewStore() {
  return getStore(STORE_NAME);
}

export async function saveReview(record) {
  const store = getReviewStore();
  const id = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
  const fullRecord = {
    id,
    ...record,
  };
  await store.setJSON(id, fullRecord);
  return fullRecord;
}

export async function listAllReviews() {
  const store = getReviewStore();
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

export async function deleteReviewById(id) {
  const store = getReviewStore();
  const existing = await store.get(id, { type: 'json' });
  if (!existing) {
    return false;
  }
  await store.delete(id);
  return true;
}

export async function countStoredReviews() {
  const store = getReviewStore();
  const { blobs } = await store.list();
  return blobs ? blobs.length : 0;
}
