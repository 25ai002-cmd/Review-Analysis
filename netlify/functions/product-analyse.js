import { errorResponse, handlePreflight, jsonResponse } from './lib/http.js';
import { runProductIntelligence } from './lib/productIntelligence.js';
import { saveProductAnalysis } from './lib/productStorage.js';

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

  const product = body?.product || {};
  const reviews = Array.isArray(body?.reviews) ? body.reviews : [];
  const customWeights = body?.weights || null;

  if (!product.name || typeof product.name !== 'string' || !product.name.trim()) {
    return errorResponse('Product name is required for product intelligence analysis.', 422);
  }

  if (reviews.length === 0) {
    return errorResponse('Please provide at least one customer review to analyse.', 422);
  }

  try {
    const cleanProduct = {
      name: product.name.trim(),
      brand: typeof product.brand === 'string' ? product.brand.trim() : '',
      image_url: typeof product.image_url === 'string' ? product.image_url.trim() : '',
      price:
        typeof product.price === 'number' && Number.isFinite(product.price) && product.price > 0
          ? product.price
          : null,
      currency: typeof product.currency === 'string' && product.currency.trim() ? product.currency.trim() : 'USD',
      description: typeof product.description === 'string' ? product.description.trim() : '',
      specifications: Array.isArray(product.specifications)
        ? product.specifications.map((s) => String(s).trim()).filter(Boolean)
        : [],
      category: typeof product.category === 'string' && product.category.trim() ? product.category.trim() : 'General',
      url: typeof product.url === 'string' ? product.url.trim() : '',
      asin: typeof product.asin === 'string' ? product.asin.trim() : '',
      marketplace: typeof product.marketplace === 'string' ? product.marketplace.trim() : '',
      source: typeof product.source === 'string' && product.source.trim() ? product.source.trim() : 'Manual Input',
      retrieved_at: product.retrieved_at || new Date().toISOString(),
    };

    const report = runProductIntelligence({
      product: cleanProduct,
      reviews,
      customWeights,
    });

    const saved = await saveProductAnalysis(report);
    return jsonResponse(saved, 201);
  } catch (err) {
    return errorResponse(err?.message || 'Product intelligence analysis failed.', 500);
  }
};
