import { predictSentiment } from './inference.js';

const BASE_ASPECTS = {
  Price: ['price', 'cost', 'expensive', 'cheap', 'value', 'money', 'overpriced', 'worth', 'budget', 'affordable'],
  'Build Quality': ['build', 'material', 'plastic', 'metal', 'sturdy', 'solid', 'flimsy', 'finish', 'design', 'weight'],
  Durability: ['durable', 'durability', 'lasted', 'broke', 'broken', 'damaged', 'warranty', 'lifespan', 'wear', 'tear'],
  'Customer Support': ['support', 'service', 'refund', 'return', 'warranty', 'customer', 'replacement', 'seller', 'delivery', 'shipping'],
};

const CATEGORY_ASPECTS = {
  'Smartphones & Cameras': {
    Battery: ['battery', 'charge', 'charging', 'drain', 'backup', 'mah', 'power', 'adapter'],
    Camera: ['camera', 'photo', 'picture', 'video', 'lens', 'selfie', 'night', 'focus', 'zoom', 'megapixel'],
    Display: ['screen', 'display', 'brightness', 'amoled', 'oled', 'refresh', 'resolution', 'bezel', 'touch'],
    Performance: ['fast', 'slow', 'lag', 'processor', 'ram', 'gaming', 'speed', 'smooth', 'heat', 'heating', 'hang'],
  },
  'Laptops & Computing': {
    Battery: ['battery', 'charge', 'charging', 'backup', 'adapter', 'watt'],
    Display: ['screen', 'display', 'panel', 'brightness', 'color', 'resolution', 'matte', 'glare'],
    Performance: ['cpu', 'processor', 'ram', 'ssd', 'fast', 'slow', 'lag', 'fan', 'thermal', 'heat', 'boot', 'multitasking'],
    Keyboard: ['keyboard', 'key', 'trackpad', 'touchpad', 'typing', 'hinge', 'port', 'usb'],
  },
  'Audio & Wearables': {
    'Sound Quality': ['sound', 'audio', 'bass', 'treble', 'mic', 'microphone', 'anc', 'noise', 'cancellation', 'clarity', 'volume'],
    Battery: ['battery', 'charge', 'charging', 'case', 'playback', 'hours'],
    Comfort: ['comfort', 'comfortable', 'fit', 'ear', 'lightweight', 'tight', 'strap', 'pain', 'cushion'],
    Connectivity: ['bluetooth', 'pair', 'pairing', 'connection', 'disconnect', 'range', 'latency', 'app'],
  },
  'Home & Appliances': {
    Performance: ['clean', 'cooling', 'heating', 'suction', 'noise', 'quiet', 'loud', 'power', 'effective', 'mode'],
    EaseOfUse: ['easy', 'setup', 'install', 'installation', 'manual', 'control', 'button', 'clean'],
    Capacity: ['size', 'capacity', 'space', 'compact', 'large', 'small', 'fit'],
  },
  'Apparel & Footwear': {
    Comfort: ['comfort', 'comfortable', 'soft', 'cushion', 'sole', 'breathable', 'itchy'],
    Fit: ['fit', 'size', 'tight', 'loose', 'true', 'narrow', 'wide', 'length'],
    Fabric: ['fabric', 'cloth', 'cotton', 'leather', 'stitching', 'zipper', 'color', 'wash'],
  },
  General: {
    Performance: ['work', 'working', 'performance', 'fast', 'slow', 'effective', 'reliable', 'function', 'feature'],
    EaseOfUse: ['easy', 'setup', 'install', 'manual', 'use', 'simple', 'intuitive', 'confusing'],
    Comfort: ['comfort', 'comfortable', 'fit', 'ergonomic', 'size', 'weight'],
  },
};

const PROMOTIONAL_PATTERNS = [
  /\bbest\s+(product|purchase|ever)\b/i,
  /\bmust\s+buy\b/i,
  /\blife\s+changing\b/i,
  /\b100%\s+recommend\b/i,
  /\bfive\s+stars?\b/i,
  /\bworth\s+every\s+penny\b/i,
  /!{3,}/,
];

export const DEFAULT_DECISION_WEIGHTS = {
  sentiment: 0.30,
  aspect_quality: 0.25,
  evidence_quality: 0.20,
  value_for_money: 0.15,
  specifications: 0.10,
};

function getAspectDictionary(category) {
  const specific = CATEGORY_ASPECTS[category] || CATEGORY_ASPECTS.General;
  return { ...specific, ...BASE_ASPECTS };
}

function jaccardSimilarity(tokensA, tokensB) {
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const t of setA) {
    if (setB.has(t)) intersection += 1;
  }
  return intersection / (setA.size + setB.size - intersection);
}

function detectSuspiciousSignals(analysedReviews) {
  const total = analysedReviews.length;
  const signals = [];
  let deductions = 0;
  const flaggedIndices = new Set();

  // 1. Exact and near-duplicate reviews
  const normalizedTexts = analysedReviews.map((r) =>
    r.text.toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim()
  );
  const tokenSets = analysedReviews.map((r) =>
    r.cleaned_text ? r.cleaned_text.split(/\s+/).filter(Boolean) : normalizedTexts[0]?.split(' ') || []
  );

  let duplicatePairs = 0;
  for (let i = 0; i < total; i += 1) {
    for (let j = i + 1; j < total; j += 1) {
      if (normalizedTexts[i] && normalizedTexts[i] === normalizedTexts[j]) {
        duplicatePairs += 1;
        flaggedIndices.add(i);
        flaggedIndices.add(j);
      } else if (tokenSets[i].length >= 4 && tokenSets[j].length >= 4) {
        const sim = jaccardSimilarity(tokenSets[i], tokenSets[j]);
        if (sim >= 0.8) {
          duplicatePairs += 1;
          flaggedIndices.add(i);
          flaggedIndices.add(j);
        }
      }
    }
  }

  if (duplicatePairs > 0) {
    deductions += Math.min(35, duplicatePairs * 12);
    signals.push({
      type: 'Duplicate or Near-Duplicate Content',
      severity: duplicatePairs >= 3 ? 'High' : 'Moderate',
      description: `Detected ${duplicatePairs} pair(s) of identical or highly similar (>=80% token overlap) reviews.`,
      affected_count: duplicatePairs,
    });
  }

  // 2. Repeated 3-gram phrases across distinct reviews
  if (total >= 4) {
    const trigramDocs = new Map();
    analysedReviews.forEach((r, idx) => {
      const words = normalizedTexts[idx].split(' ').filter(Boolean);
      const seenInDoc = new Set();
      for (let k = 0; k <= words.length - 3; k += 1) {
        const gram = `${words[k]} ${words[k + 1]} ${words[k + 2]}`;
        if (!seenInDoc.has(gram)) {
          seenInDoc.add(gram);
          if (!trigramDocs.has(gram)) trigramDocs.set(gram, []);
          trigramDocs.get(gram).push(idx);
        }
      }
    });

    const repeatedPhrases = Array.from(trigramDocs.entries())
      .filter(([, docs]) => docs.length >= Math.max(3, Math.ceil(total * 0.4)))
      .sort((a, b) => b[1].length - a[1].length);

    if (repeatedPhrases.length > 0) {
      const topPhrase = repeatedPhrases[0];
      deductions += 15;
      topPhrase[1].forEach((idx) => flaggedIndices.add(idx));
      signals.push({
        type: 'Repeated Phrases Across Reviews',
        severity: 'Moderate',
        description: `Phrase "${topPhrase[0]}" appears across ${topPhrase[1].length} separate reviews.`,
        affected_count: topPhrase[1].length,
      });
    }
  }

  // 3. Excessive promotional language
  let promoCount = 0;
  analysedReviews.forEach((r, idx) => {
    let matches = 0;
    for (const pat of PROMOTIONAL_PATTERNS) {
      if (pat.test(r.text)) matches += 1;
    }
    const allCapsWords = (r.text.match(/\b[A-Z]{4,}\b/g) || []).length;
    if (matches >= 2 || (matches >= 1 && allCapsWords >= 2)) {
      promoCount += 1;
      flaggedIndices.add(idx);
    }
  });

  if (promoCount > 0) {
    deductions += Math.min(20, promoCount * 7);
    signals.push({
      type: 'Excessive Promotional Phrasing',
      severity: promoCount >= Math.ceil(total * 0.3) ? 'Moderate' : 'Low',
      description: `${promoCount} review(s) contain multiple promotional superlatives, heavy exclamation marks, or all-caps emphasis.`,
      affected_count: promoCount,
    });
  }

  // 4. Unnatural rating distribution (only when ratings exist)
  const ratedReviews = analysedReviews.filter(
    (r) => typeof r.rating === 'number' && r.rating >= 1 && r.rating <= 5
  );
  if (ratedReviews.length >= 4) {
    const fiveStar = ratedReviews.filter((r) => r.rating === 5).length;
    const oneStar = ratedReviews.filter((r) => r.rating === 1).length;
    const midStar = ratedReviews.filter((r) => r.rating >= 2 && r.rating <= 4).length;

    const fiveRatio = fiveStar / ratedReviews.length;
    const extremeRatio = (fiveStar + oneStar) / ratedReviews.length;

    if (fiveRatio >= 0.9 && ratedReviews.length >= 5) {
      deductions += 12;
      signals.push({
        type: 'Skewed Rating Distribution',
        severity: 'Low',
        description: `${Math.round(fiveRatio * 100)}% of rated reviews are 5-star with minimal critical variance.`,
        affected_count: fiveStar,
      });
    } else if (extremeRatio >= 0.85 && midStar === 0 && ratedReviews.length >= 6) {
      deductions += 12;
      signals.push({
        type: 'Polarised Rating Distribution',
        severity: 'Moderate',
        description: `${Math.round(extremeRatio * 100)}% of ratings are strictly 1-star or 5-star with zero middle ratings.`,
        affected_count: fiveStar + oneStar,
      });
    }
  }

  // 5. Unusual review patterns (date bursts or ultra-short reviews)
  const datedReviews = analysedReviews.filter((r) => Boolean(r.date));
  if (datedReviews.length >= 5) {
    const dateCounts = new Map();
    for (const r of datedReviews) {
      dateCounts.set(r.date, (dateCounts.get(r.date) || 0) + 1);
    }
    const [topDate, topCount] = Array.from(dateCounts.entries()).sort((a, b) => b[1] - a[1])[0];
    if (topCount / datedReviews.length >= 0.6) {
      deductions += 12;
      signals.push({
        type: 'Concentrated Date Burst',
        severity: 'Moderate',
        description: `${topCount} of ${datedReviews.length} dated reviews share the exact date (${topDate}).`,
        affected_count: topCount,
      });
    }
  }

  const veryShortCount = analysedReviews.filter((r) => r.text.trim().split(/\s+/).length < 4).length;
  if (total >= 3 && veryShortCount / total >= 0.4) {
    deductions += 10;
    signals.push({
      type: 'High Ratio of Ultra-Short Reviews',
      severity: 'Low',
      description: `${veryShortCount} of ${total} reviews contain fewer than 4 words, limiting analytical depth.`,
      affected_count: veryShortCount,
    });
  }

  const qualityScore = Math.max(0, Math.min(100, Math.round(100 - deductions)));
  let level = 'Low';
  if (qualityScore < 65) level = 'Elevated';
  else if (qualityScore < 85) level = 'Moderate';

  return {
    quality_score: qualityScore,
    suspiciousness_level: level,
    flagged_count: flaggedIndices.size,
    signals,
    disclaimer:
      'Quality signals highlight statistical patterns (duplication, phrasing, rating/date skew) and never automatically declare a review fake.',
  };
}

function analyseAspects(analysedReviews, category) {
  const aspectDict = getAspectDictionary(category);
  const aspectMap = new Map();

  for (const aspectName of Object.keys(aspectDict)) {
    aspectMap.set(aspectName, {
      aspect: aspectName,
      mentions: 0,
      positive_count: 0,
      negative_count: 0,
      neutral_count: 0,
      evidence: [],
    });
  }

  for (const review of analysedReviews) {
    const sentences = review.text
      .split(/[.!?;\n]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 4);

    for (const sentence of sentences) {
      const lower = sentence.toLowerCase();
      for (const [aspectName, keywords] of Object.entries(aspectDict)) {
        const matched = keywords.some((kw) => new RegExp(`\\b${kw}\\b`, 'i').test(lower));
        if (!matched) continue;

        let sentPred;
        try {
          sentPred = predictSentiment(sentence);
        } catch {
          sentPred = { predicted_sentiment: review.predicted_sentiment };
        }

        const bucket = aspectMap.get(aspectName);
        bucket.mentions += 1;
        if (sentPred.predicted_sentiment === 'Positive') bucket.positive_count += 1;
        else if (sentPred.predicted_sentiment === 'Negative') bucket.negative_count += 1;
        else bucket.neutral_count += 1;

        if (bucket.evidence.length < 3) {
          bucket.evidence.push({
            quote: sentence.length > 180 ? `${sentence.slice(0, 177)}...` : sentence,
            sentiment: sentPred.predicted_sentiment,
          });
        }
      }
    }
  }

  const results = [];
  for (const bucket of aspectMap.values()) {
    if (bucket.mentions === 0) continue;
    const posPct = Math.round((bucket.positive_count / bucket.mentions) * 100);
    const negPct = Math.round((bucket.negative_count / bucket.mentions) * 100);
    const neuPct = Math.max(0, 100 - posPct - negPct);

    let overall = 'Neutral';
    if (posPct >= 55 && posPct > negPct) overall = 'Positive';
    else if (negPct >= 45 && negPct > posPct) overall = 'Negative';
    else if (bucket.positive_count > 0 && bucket.negative_count > 0) overall = 'Mixed';

    results.push({
      aspect: bucket.aspect,
      sentiment: overall,
      mentions: bucket.mentions,
      positive_count: bucket.positive_count,
      negative_count: bucket.negative_count,
      neutral_count: bucket.neutral_count,
      positive_pct: posPct,
      negative_pct: negPct,
      neutral_pct: neuPct,
      evidence: bucket.evidence,
    });
  }

  return results.sort((a, b) => b.mentions - a.mentions);
}

function evaluateValueForMoney(product, sentimentIndex, complaintRatio, specsCount) {
  const hasPrice = typeof product.price === 'number' && Number.isFinite(product.price) && product.price > 0;
  if (!hasPrice) {
    return {
      available: false,
      value_score: null,
      status: 'Price Unavailable',
      summary: 'Current product price was not provided; value-for-money scoring requires verified price data.',
    };
  }

  // Value score derived from sentiment satisfaction, low complaint rate, and specification completeness
  const sentimentComponent = ((sentimentIndex + 1) / 2) * 55; // 0..55
  const complaintPenalty = complaintRatio * 25; // 0..25
  const specComponent = Math.min(20, specsCount * 4); // 0..20
  const rawScore = sentimentComponent + (25 - complaintPenalty) + specComponent;
  const valueScore = Math.max(0, Math.min(100, Math.round(rawScore)));

  let status = 'Fair Value';
  if (valueScore >= 72) status = 'Strong Value';
  else if (valueScore < 48) status = 'Poor Value';

  return {
    available: true,
    value_score: valueScore,
    status,
    price: product.price,
    currency: product.currency || 'USD',
    summary: `Evaluated at ${product.currency || 'USD'} ${product.price.toLocaleString()} against ${(
      (1 - complaintRatio) *
      100
    ).toFixed(0)}% non-complaint rate and ${specsCount} documented specification(s).`,
  };
}

function calibrateSentimentWithRating(pred, rating) {
  if (typeof rating !== 'number' || !Number.isFinite(rating)) {
    return pred;
  }
  const probs = { ...pred.probabilities };
  let sentiment = pred.predicted_sentiment;
  let confidence = pred.confidence;

  if (rating >= 4 && (sentiment === 'Neutral' || (sentiment === 'Negative' && confidence < 0.55))) {
    sentiment = 'Positive';
    probs.Positive = Math.max(probs.Positive || 0, 0.72);
    probs.Neutral = Math.min(probs.Neutral || 0, 0.2);
    probs.Negative = Math.max(0, Number((1 - probs.Positive - probs.Neutral).toFixed(4)));
    confidence = probs.Positive;
  } else if (rating <= 2 && (sentiment === 'Neutral' || (sentiment === 'Positive' && confidence < 0.55))) {
    sentiment = 'Negative';
    probs.Negative = Math.max(probs.Negative || 0, 0.72);
    probs.Neutral = Math.min(probs.Neutral || 0, 0.2);
    probs.Positive = Math.max(0, Number((1 - probs.Negative - probs.Neutral).toFixed(4)));
    confidence = probs.Negative;
  }

  return {
    ...pred,
    predicted_sentiment: sentiment,
    confidence: Number(confidence.toFixed(4)),
    probabilities: probs,
  };
}

export function runProductIntelligence({
  product,
  reviews,
  customWeights = null,
}) {
  const cleanReviews = (reviews || [])
    .map((item) => {
      if (typeof item === 'string') {
        return { text: item.trim(), rating: null, date: null };
      }
      return {
        text: typeof item?.text === 'string' ? item.text.trim() : '',
        rating: typeof item?.rating === 'number' ? item.rating : null,
        date: typeof item?.date === 'string' && item.date.trim() ? item.date.trim() : null,
      };
    })
    .filter((item) => item.text.length >= 3);

  const analysedReviews = [];
  const skippedReviews = [];

  for (const item of cleanReviews) {
    try {
      const rawPred = predictSentiment(item.text);
      const pred = calibrateSentimentWithRating(rawPred, item.rating);
      analysedReviews.push({
        text: item.text,
        rating: item.rating,
        date: item.date,
        predicted_sentiment: pred.predicted_sentiment,
        confidence: pred.confidence,
        probabilities: pred.probabilities,
        cleaned_text: pred.preprocessing.cleaned_text,
        important_words: pred.important_words,
      });
    } catch (err) {
      skippedReviews.push({ text: item.text, reason: err.message });
    }
  }

  const total = analysedReviews.length;
  const counts = { Positive: 0, Negative: 0, Neutral: 0 };
  const posWords = new Map();
  const negWords = new Map();
  let confidenceSum = 0;
  let polaritySum = 0;

  for (const r of analysedReviews) {
    counts[r.predicted_sentiment] += 1;
    confidenceSum += r.confidence;
    polaritySum += (r.probabilities.Positive || 0) - (r.probabilities.Negative || 0);

    const tokens = (r.cleaned_text || '').split(/\s+/).filter((t) => t.length > 2);
    const targetMap =
      r.predicted_sentiment === 'Positive'
        ? posWords
        : r.predicted_sentiment === 'Negative'
          ? negWords
          : null;
    if (targetMap) {
      for (const tok of tokens) {
        targetMap.set(tok, (targetMap.get(tok) || 0) + 1);
      }
    }
  }

  const positivePct = total > 0 ? Number(((counts.Positive / total) * 100).toFixed(1)) : 0;
  const negativePct = total > 0 ? Number(((counts.Negative / total) * 100).toFixed(1)) : 0;
  const neutralPct = total > 0 ? Number(((counts.Neutral / total) * 100).toFixed(1)) : 0;
  const sentimentIndex = total > 0 ? Number((polaritySum / total).toFixed(4)) : 0;
  const avgModelConfidence = total > 0 ? Number((confidenceSum / total).toFixed(4)) : 0;

  const topPositiveWords = Array.from(posWords.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([term, count]) => ({ term, count }));

  const commonComplaints = Array.from(negWords.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([term, count]) => ({ term, count }));

  const category = product.category || 'General';
  const aspects = analyseAspects(analysedReviews, category);
  const quality = detectSuspiciousSignals(analysedReviews);

  const specsList = Array.isArray(product.specifications) ? product.specifications.filter(Boolean) : [];
  const complaintRatio = total > 0 ? counts.Negative / total : 0;
  const valueAnalysis = evaluateValueForMoney(product, sentimentIndex, complaintRatio, specsList.length);

  const aggRating = product.aggregate_rating;
  const hasAggRating =
    Boolean(aggRating) &&
    typeof aggRating.rating_value === 'number' &&
    aggRating.rating_value > 0 &&
    typeof aggRating.review_count === 'number' &&
    aggRating.review_count >= 10;

  // Evidence coverage (distinct from ML model confidence)
  const effectiveReviewCount = hasAggRating ? Math.max(total, aggRating.review_count) : total;
  const reviewCoverage = Math.min(1, effectiveReviewCount / 15) * 55;
  const aspectCoverage = Math.min(1, aspects.length / 4) * 20;
  const metadataFields = [
    Boolean(product.name),
    Boolean(product.brand),
    typeof product.price === 'number' && product.price > 0,
    specsList.length > 0,
  ].filter(Boolean).length;
  const metadataCoverage = (metadataFields / 4) * 25;
  const evidenceCoverage = Math.round(reviewCoverage + aspectCoverage + metadataCoverage);

  // Component scores (0-100)
  const rawSentimentScore = Math.round(((sentimentIndex + 1) / 2) * 100);
  const marketplaceScore = hasAggRating ? Math.round((aggRating.rating_value / 5) * 100) : null;
  const sentimentScore =
    marketplaceScore !== null
      ? total >= 5
        ? Math.round(rawSentimentScore * 0.65 + marketplaceScore * 0.35)
        : Math.round(marketplaceScore * 0.75 + rawSentimentScore * 0.25)
      : rawSentimentScore;
  const aspectQualityScore =
    aspects.length > 0
      ? Math.round(
          aspects.reduce((acc, a) => acc + (a.positive_pct - a.negative_pct + 100) / 2, 0) /
            aspects.length
        )
      : sentimentScore;
  const evidenceQualityScore = quality.quality_score;
  const specScore = Math.min(100, specsList.length * 20 + (product.description ? 20 : 0));

  const weights = { ...DEFAULT_DECISION_WEIGHTS, ...(customWeights || {}) };

  const positiveFactors = [];
  const negativeFactors = [];
  const reasons = [];

  if (positivePct >= 55) {
    positiveFactors.push(`${positivePct}% of analysed reviews are classified as Positive.`);
  }
  for (const asp of aspects.filter((a) => a.sentiment === 'Positive').slice(0, 3)) {
    positiveFactors.push(`Strong positive feedback on ${asp.aspect} (${asp.positive_pct}% positive across ${asp.mentions} mentions).`);
  }
  if (quality.quality_score >= 85 && total >= 3) {
    positiveFactors.push(`High review quality score (${quality.quality_score}/100) with low duplication or spam signals.`);
  }
  if (valueAnalysis.available && valueAnalysis.value_score >= 70) {
    positiveFactors.push(`Favourable value-for-money score (${valueAnalysis.value_score}/100).`);
  }

  if (negativePct >= 35) {
    negativeFactors.push(`${negativePct}% of analysed reviews express negative sentiment.`);
  }
  for (const asp of aspects.filter((a) => a.sentiment === 'Negative' || a.sentiment === 'Mixed').slice(0, 3)) {
    negativeFactors.push(`${asp.aspect} shows ${asp.sentiment.toLowerCase()} sentiment (${asp.negative_pct}% negative across ${asp.mentions} mentions).`);
  }
  if (quality.quality_score < 70 && total >= 3) {
    negativeFactors.push(`Elevated review quality concerns (${quality.quality_score}/100): ${quality.signals.map((s) => s.type).join(', ')}.`);
  }
  if (!valueAnalysis.available) {
    negativeFactors.push('Current price is unavailable, limiting value-for-money verification.');
  }

  if (hasAggRating && aggRating.rating_value >= 4.0) {
    positiveFactors.push(
      `Strong marketplace rating of ${aggRating.rating_value}/5 across ${aggRating.review_count.toLocaleString()} customer ratings.`
    );
  } else if (hasAggRating && aggRating.rating_value < 3.2) {
    negativeFactors.push(
      `Low marketplace rating of ${aggRating.rating_value}/5 across ${aggRating.review_count.toLocaleString()} customer ratings.`
    );
  }

  let recommendation = 'INSUFFICIENT DATA';
  let overallScore = null;

  if (!product.name || !product.name.trim() || (total < 3 && !hasAggRating)) {
    reasons.push(
      total < 3
        ? `Only ${total} valid review(s) were provided. At least 3 reviews are required for a reliable purchase recommendation.`
        : 'Product name is required to anchor the product intelligence report.'
    );
  } else {
    const activeEntries = [
      { key: 'sentiment', score: sentimentScore, weight: weights.sentiment },
      { key: 'aspect_quality', score: aspectQualityScore, weight: weights.aspect_quality },
      { key: 'evidence_quality', score: evidenceQualityScore, weight: weights.evidence_quality },
      { key: 'specifications', score: specScore, weight: weights.specifications },
    ];
    if (valueAnalysis.available && valueAnalysis.value_score !== null) {
      activeEntries.push({
        key: 'value_for_money',
        score: valueAnalysis.value_score,
        weight: weights.value_for_money,
      });
    }

    const totalWeight = activeEntries.reduce((sum, item) => sum + item.weight, 0) || 1;
    const weightedSum = activeEntries.reduce(
      (sum, item) => sum + item.score * (item.weight / totalWeight),
      0
    );
    overallScore = Math.round(weightedSum);

    if (overallScore >= 70 && negativePct < 45) {
      recommendation = 'WORTH BUYING';
      reasons.push(
        hasAggRating && total < 5
          ? `Overall score of ${overallScore}/100 backed by ${aggRating.rating_value}/5 across ${aggRating.review_count.toLocaleString()} marketplace ratings and ${total} extracted review(s).`
          : `Overall weighted score of ${overallScore}/100 driven by ${positivePct}% positive sentiment and ${quality.quality_score}/100 review quality.`
      );
    } else if (overallScore >= 50) {
      recommendation = 'CONSIDER ALTERNATIVES';
      reasons.push(`Moderate overall score (${overallScore}/100). Review the flagged aspect trade-offs before purchasing.`);
    } else {
      recommendation = 'NOT RECOMMENDED';
      reasons.push(`Low overall score (${overallScore}/100) due to ${negativePct}% negative sentiment and/or quality concerns.`);
    }

    if (evidenceCoverage < 50) {
      reasons.push(`Evidence coverage is ${evidenceCoverage}% (based on ${total} reviews); additional reviews will improve reliability.`);
    }
  }

  return {
    product: {
      ...product,
      specifications: specsList,
      category,
    },
    review_summary: {
      total_reviews: total,
      skipped_count: skippedReviews.length,
      distribution: {
        Positive: counts.Positive,
        Negative: counts.Negative,
        Neutral: counts.Neutral,
      },
      percentages: {
        Positive: positivePct,
        Negative: negativePct,
        Neutral: neutralPct,
      },
      average_sentiment_score: sentimentIndex,
      average_model_confidence: avgModelConfidence,
      common_positive_words: topPositiveWords,
      common_complaints: commonComplaints,
      frequently_mentioned_features: aspects.map((a) => ({
        feature: a.aspect,
        mentions: a.mentions,
        sentiment: a.sentiment,
      })),
    },
    aspects,
    quality_analysis: quality,
    value_analysis: valueAnalysis,
    decision: {
      overall_score: overallScore,
      recommendation,
      model_confidence: Math.round(avgModelConfidence * 100),
      evidence_coverage: evidenceCoverage,
      component_scores: {
        sentiment: sentimentScore,
        aspect_quality: aspectQualityScore,
        evidence_quality: evidenceQualityScore,
        value_for_money: valueAnalysis.value_score,
        specifications: specScore,
      },
      weights_used: weights,
      positive_factors: positiveFactors,
      negative_factors: negativeFactors,
      reasons,
    },
    analysed_reviews: analysedReviews.slice(0, 50),
  };
}
