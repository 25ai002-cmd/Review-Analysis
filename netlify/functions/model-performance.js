import { errorResponse, handlePreflight, jsonResponse } from './lib/http.js';
import { loadEvaluationReport } from './lib/inference.js';

export default async (req) => {
  const preflight = handlePreflight(req);
  if (preflight) return preflight;

  if (req.method !== 'GET') {
    return errorResponse('Method not allowed. Use GET.', 405);
  }

  try {
    const report = loadEvaluationReport();
    return jsonResponse(report);
  } catch (err) {
    return errorResponse(err?.message || 'Model evaluation report not found.', 404);
  }
};
