import { errorResponse, handlePreflight, jsonResponse } from './lib/http.js';
import { predictSentiment } from './lib/inference.js';
import { saveReview } from './lib/storage.js';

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

  const rawText = typeof body?.text === 'string' ? body.text.trim() : '';
  if (!rawText) {
    return errorResponse('Review text cannot be empty or whitespace only.', 422);
  }
  if (rawText.length < 3) {
    return errorResponse(
      'Please enter at least 3 characters for meaningful sentiment analysis.',
      422
    );
  }
  if (rawText.length > 10000) {
    return errorResponse('Review text cannot exceed 10,000 characters.', 422);
  }

  try {
    const prediction = predictSentiment(rawText);
    const createdAt = new Date().toISOString();

    const stored = await saveReview({
      review_text: rawText,
      cleaned_text: prediction.preprocessing.cleaned_text,
      predicted_sentiment: prediction.predicted_sentiment,
      confidence: prediction.confidence,
      probabilities: prediction.probabilities,
      important_words: prediction.important_words,
      model_name: prediction.model_name,
      created_at: createdAt,
    });

    return jsonResponse(
      {
        id: stored.id,
        review_text: stored.review_text,
        predicted_sentiment: stored.predicted_sentiment,
        confidence: stored.confidence,
        probabilities: stored.probabilities,
        important_words: stored.important_words,
        preprocessing: prediction.preprocessing,
        model_name: stored.model_name,
        created_at: stored.created_at,
      },
      201
    );
  } catch (err) {
    const status = err?.statusCode || 500;
    return errorResponse(err?.message || 'Sentiment analysis failed.', status);
  }
};
