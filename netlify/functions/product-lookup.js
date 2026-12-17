import { errorResponse, handlePreflight, jsonResponse } from './lib/http.js';
import { scrapeProductAndReviews } from './lib/productScraper.js';

export default async (req) => {
  const preflight = handlePreflight(req);
  if (preflight) return preflight;

  if (req.method !== 'POST') {
    return errorResponse('Method not allowed. Use POST.', 405);
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return errorResponse('Invalid JSON request body.', 400);
  }

  const url = typeof body?.url === 'string' ? body.url.trim() : '';
  if (!url) {
    return errorResponse('Product URL is required.', 422);
  }

  const result = await scrapeProductAndReviews(url);
  if (!result.valid) {
    return errorResponse(result.error || 'Invalid product URL.', 422);
  }

  return jsonResponse(result, 200);
};
