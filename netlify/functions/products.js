import { errorResponse, handlePreflight, jsonResponse } from './lib/http.js';
import { deleteProductAnalysisById, listAllProductAnalyses } from './lib/productStorage.js';

export default async (req) => {
  const preflight = handlePreflight(req);
  if (preflight) return preflight;

  const url = new URL(req.url);

  if (req.method === 'GET') {
    try {
      const items = await listAllProductAnalyses();
      return jsonResponse({ items, total: items.length });
    } catch (err) {
      return errorResponse(err?.message || 'Failed to load product analyses.', 500);
    }
  }

  if (req.method === 'DELETE') {
    const id = url.searchParams.get('id');
    if (!id) {
      return errorResponse('Missing product analysis id parameter.', 400);
    }
    try {
      const deleted = await deleteProductAnalysisById(id);
      if (!deleted) {
        return errorResponse(`Product analysis ${id} not found.`, 404);
      }
      return jsonResponse({ deleted: true, id });
    } catch (err) {
      return errorResponse(err?.message || 'Failed to delete product analysis.', 500);
    }
  }

  return errorResponse('Method not allowed. Use GET or DELETE.', 405);
};
