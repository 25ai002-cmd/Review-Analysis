import { errorResponse, handlePreflight, jsonResponse } from './lib/http.js';
import { getProductAnalysisById } from './lib/productStorage.js';

function summarizeProductForComparison(item) {
  const posAspects = (item.aspects || [])
    .filter((a) => a.sentiment === 'Positive')
    .map((a) => `${a.aspect} (${a.positive_pct}%)`);
  const negAspects = (item.aspects || [])
    .filter((a) => a.sentiment === 'Negative' || a.sentiment === 'Mixed')
    .map((a) => `${a.aspect} (${a.negative_pct}% neg)`);

  return {
    id: item.id,
    name: item.product?.name || 'Unnamed Product',
    brand: item.product?.brand || 'N/A',
    category: item.product?.category || 'General',
    url: item.product?.url || '',
    asin: item.product?.asin || '',
    price: item.product?.price ?? null,
    currency: item.product?.currency || 'USD',
    specifications: item.product?.specifications || [],
    total_reviews: item.review_summary?.total_reviews || 0,
    positive_pct: item.review_summary?.percentages?.Positive || 0,
    negative_pct: item.review_summary?.percentages?.Negative || 0,
    overall_score: item.decision?.overall_score ?? null,
    recommendation: item.decision?.recommendation || 'INSUFFICIENT DATA',
    value_score: item.value_analysis?.value_score ?? null,
    quality_score: item.quality_analysis?.quality_score ?? null,
    positive_features: posAspects,
    complaints: (item.review_summary?.common_complaints || []).slice(0, 5).map((c) => c.term),
    aspect_breakdown: item.aspects || [],
    negative_aspects: negAspects,
  };
}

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

  const idA = body?.product_a_id;
  const idB = body?.product_b_id;

  if (!idA || !idB) {
    return errorResponse('Please select two analysed products to compare.', 422);
  }
  if (idA === idB) {
    return errorResponse('Please select two distinct products to compare.', 422);
  }

  try {
    const [rawA, rawB] = await Promise.all([
      getProductAnalysisById(idA),
      getProductAnalysisById(idB),
    ]);

    if (!rawA || !rawB) {
      return errorResponse('One or both selected product analyses were not found.', 404);
    }

    const a = summarizeProductForComparison(rawA);
    const b = summarizeProductForComparison(rawB);

    const allAspectNames = Array.from(
      new Set([
        ...a.aspect_breakdown.map((x) => x.aspect),
        ...b.aspect_breakdown.map((x) => x.aspect),
      ])
    );

    const aspectComparison = allAspectNames.map((aspect) => {
      const aspA = a.aspect_breakdown.find((x) => x.aspect === aspect) || null;
      const aspB = b.aspect_breakdown.find((x) => x.aspect === aspect) || null;
      return {
        aspect,
        product_a: aspA
          ? { sentiment: aspA.sentiment, positive_pct: aspA.positive_pct, mentions: aspA.mentions }
          : null,
        product_b: aspB
          ? { sentiment: aspB.sentiment, positive_pct: aspB.positive_pct, mentions: aspB.mentions }
          : null,
      };
    });

    let winner = null;
    let verdict = '';

    if (a.overall_score === null && b.overall_score === null) {
      verdict =
        'Both products have insufficient review evidence for a definitive automated comparison.';
    } else if (a.overall_score !== null && b.overall_score === null) {
      winner = a.name;
      verdict = `${a.name} has sufficient review evidence (score ${a.overall_score}/100), whereas ${b.name} has insufficient data.`;
    } else if (b.overall_score !== null && a.overall_score === null) {
      winner = b.name;
      verdict = `${b.name} has sufficient review evidence (score ${b.overall_score}/100), whereas ${a.name} has insufficient data.`;
    } else if (a.overall_score === b.overall_score) {
      verdict = `Both ${a.name} and ${b.name} achieved an identical overall score of ${a.overall_score}/100. Choose based on specific aspect priorities and price.`;
    } else {
      const top = a.overall_score > b.overall_score ? a : b;
      const runner = a.overall_score > b.overall_score ? b : a;
      winner = top.name;
      const reasons = [
        `${top.name} scores ${top.overall_score}/100 (${top.recommendation}) compared to ${runner.name} at ${runner.overall_score}/100 (${runner.recommendation}).`,
        `Positive sentiment is ${top.positive_pct}% vs ${runner.positive_pct}%, with review quality ${top.quality_score}/100 vs ${runner.quality_score}/100.`,
      ];
      if (top.value_score !== null && runner.value_score !== null) {
        reasons.push(
          `Value-for-money score: ${top.value_score}/100 vs ${runner.value_score}/100.`
        );
      }
      verdict = reasons.join(' ');
    }

    return jsonResponse({
      product_a: a,
      product_b: b,
      aspect_comparison: aspectComparison,
      winner,
      verdict,
    });
  } catch (err) {
    return errorResponse(err?.message || 'Comparison failed.', 500);
  }
};
