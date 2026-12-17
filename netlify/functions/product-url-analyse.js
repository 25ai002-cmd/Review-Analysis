import { errorResponse, handlePreflight, jsonResponse } from './lib/http.js';
import { runProductIntelligence } from './lib/productIntelligence.js';
import { scrapeProductAndReviews } from './lib/productScraper.js';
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

  const url = typeof body?.url === 'string' ? body.url.trim() : '';
  const customWeights = body?.weights || null;

  if (!url) {
    return errorResponse('Please provide a product URL to analyse.', 422);
  }

  try {
    const lookup = await scrapeProductAndReviews(url);
    if (!lookup.valid) {
      return errorResponse(lookup.error || 'Invalid product URL.', 422);
    }

    if (!Array.isArray(lookup.reviews) || lookup.reviews.length === 0) {
      return jsonResponse(
        {
          status: 'needs_reviews',
          lookup,
          report: null,
        },
        200
      );
    }

    const p = lookup.product || {};
    const productName =
      (p.name && p.name.trim()) ||
      (lookup.asin ? `Amazon Product (${lookup.asin})` : `Product from ${lookup.marketplace || 'URL'}`);

    const cleanProduct = {
      name: productName,
      brand: typeof p.brand === 'string' ? p.brand.trim() : '',
      image_url: typeof p.image_url === 'string' ? p.image_url.trim() : '',
      price: typeof p.price === 'number' && Number.isFinite(p.price) && p.price > 0 ? p.price : null,
      currency: typeof p.currency === 'string' && p.currency.trim() ? p.currency.trim() : 'USD',
      description: typeof p.description === 'string' ? p.description.trim() : '',
      specifications: Array.isArray(p.specifications)
        ? p.specifications.map((s) => String(s).trim()).filter(Boolean)
        : [],
      category: typeof p.category === 'string' && p.category.trim() ? p.category.trim() : 'General',
      url: lookup.canonical_url || url,
      asin: lookup.asin || '',
      marketplace: lookup.marketplace || '',
      source: lookup.source || 'Live Web Extraction',
      retrieved_at: lookup.retrieved_at || new Date().toISOString(),
      aggregate_rating: p.aggregate_rating || null,
    };

    const report = runProductIntelligence({
      product: cleanProduct,
      reviews: lookup.reviews,
      customWeights,
    });

    const saved = await saveProductAnalysis(report);
    return jsonResponse(
      {
        status: 'analysed',
        lookup,
        report: saved,
      },
      201
    );
  } catch (err) {
    return errorResponse(err?.message || 'URL product analysis failed.', 500);
  }
};
