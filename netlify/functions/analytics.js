import { errorResponse, handlePreflight, jsonResponse } from './lib/http.js';
import { listAllReviews } from './lib/storage.js';
import { listAllProductAnalyses } from './lib/productStorage.js';

const SENTIMENTS = ['Positive', 'Negative', 'Neutral'];

export default async (req) => {
  const preflight = handlePreflight(req);
  if (preflight) return preflight;

  if (req.method !== 'GET') {
    return errorResponse('Method not allowed. Use GET.', 405);
  }

  try {
    const [rows, products] = await Promise.all([
      listAllReviews(),
      listAllProductAnalyses(),
    ]);

    const total = rows.length;
    const counts = { Positive: 0, Negative: 0, Neutral: 0 };
    const dailyBuckets = new Map();
    const termCounters = {
      Positive: new Map(),
      Negative: new Map(),
      Neutral: new Map(),
    };
    let confidenceSum = 0;

    for (const row of rows) {
      const sentiment = row.predicted_sentiment;
      if (SENTIMENTS.includes(sentiment)) {
        counts[sentiment] += 1;
      }

      confidenceSum += Number(row.confidence || 0);

      const dateKey = new Date(row.created_at).toISOString().slice(0, 10);
      if (!dailyBuckets.has(dateKey)) {
        dailyBuckets.set(dateKey, { positive: 0, negative: 0, neutral: 0, total: 0 });
      }
      const bucket = dailyBuckets.get(dateKey);
      if (sentiment === 'Positive') bucket.positive += 1;
      if (sentiment === 'Negative') bucket.negative += 1;
      if (sentiment === 'Neutral') bucket.neutral += 1;
      bucket.total += 1;

      if (row.cleaned_text && termCounters[sentiment]) {
        const tokens = row.cleaned_text.split(/\s+/).filter((tok) => tok.length > 2);
        for (const tok of tokens) {
          termCounters[sentiment].set(tok, (termCounters[sentiment].get(tok) || 0) + 1);
        }
      }
    }

    const percentages = {};
    for (const s of SENTIMENTS) {
      percentages[s] = total > 0 ? Number(((counts[s] / total) * 100).toFixed(1)) : 0.0;
    }

    const distribution = SENTIMENTS.map((s) => ({
      sentiment: s,
      count: counts[s],
      percentage: percentages[s],
    }));

    const trendOverTime = Array.from(dailyBuckets.entries())
      .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
      .map(([date, vals]) => ({
        date,
        ...vals,
      }));

    const topTermsBySentiment = {};
    for (const s of SENTIMENTS) {
      topTermsBySentiment[s] = Array.from(termCounters[s].entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([term, count]) => ({ term, count }));
    }

    // Product Intelligence metrics from actual stored product analyses
    let totalProductReviewsProcessed = 0;
    let worthBuyingCount = 0;
    let notRecommendedCount = 0;
    let considerAlternativesCount = 0;
    let insufficientDataCount = 0;
    let sentimentSum = 0;

    for (const p of products) {
      totalProductReviewsProcessed += Number(p.review_summary?.total_reviews || 0);
      sentimentSum += Number(p.review_summary?.percentages?.Positive || 0);
      const rec = p.decision?.recommendation;
      if (rec === 'WORTH BUYING') worthBuyingCount += 1;
      else if (rec === 'NOT RECOMMENDED') notRecommendedCount += 1;
      else if (rec === 'CONSIDER ALTERNATIVES') considerAlternativesCount += 1;
      else insufficientDataCount += 1;
    }

    const productSummary = {
      products_analysed: products.length,
      total_product_reviews_processed: totalProductReviewsProcessed,
      average_positive_sentiment_pct:
        products.length > 0 ? Number((sentimentSum / products.length).toFixed(1)) : 0.0,
      worth_buying_count: worthBuyingCount,
      not_recommended_count: notRecommendedCount,
      consider_alternatives_count: considerAlternativesCount,
      insufficient_data_count: insufficientDataCount,
      recent_product_analyses: products.slice(0, 5).map((p) => ({
        id: p.id,
        name: p.product?.name || 'Unnamed Product',
        brand: p.product?.brand || '',
        category: p.product?.category || 'General',
        total_reviews: p.review_summary?.total_reviews || 0,
        overall_score: p.decision?.overall_score ?? null,
        recommendation: p.decision?.recommendation || 'INSUFFICIENT DATA',
        created_at: p.created_at,
      })),
    };

    return jsonResponse({
      total_reviews: total,
      sentiment_counts: counts,
      sentiment_percentages: percentages,
      distribution,
      trend_over_time: trendOverTime,
      top_terms_by_sentiment: topTermsBySentiment,
      recent_reviews: rows.slice(0, 6),
      average_confidence: total > 0 ? Number((confidenceSum / total).toFixed(4)) : 0.0,
      product_summary: productSummary,
    });
  } catch (err) {
    return errorResponse(err?.message || 'Failed to compute analytics.', 500);
  }
};
