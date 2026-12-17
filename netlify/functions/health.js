import { errorResponse, handlePreflight, jsonResponse } from './lib/http.js';
import { loadModel } from './lib/inference.js';
import { countStoredReviews } from './lib/storage.js';

export default async (req) => {
  const preflight = handlePreflight(req);
  if (preflight) return preflight;

  if (req.method !== 'GET') {
    return errorResponse('Method not allowed. Use GET.', 405);
  }

  let modelLoaded = false;
  let activeModel = null;
  try {
    const model = loadModel();
    modelLoaded = Boolean(model && model.vocabulary);
    activeModel = model?.model_name || null;
  } catch {
    modelLoaded = false;
  }

  let storageConnected = true;
  let totalStored = 0;
  try {
    totalStored = await countStoredReviews();
  } catch {
    storageConnected = false;
  }

  return jsonResponse({
    status: modelLoaded && storageConnected ? 'ok' : 'degraded',
    model_loaded: modelLoaded,
    active_model: activeModel,
    database_connected: storageConnected,
    total_reviews_stored: totalStored,
  });
};
