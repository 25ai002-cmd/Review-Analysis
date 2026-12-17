import fs from 'node:fs';
import path from 'node:path';

let cachedModel = null;
let cachedStopwords = null;

function resolveModelPath(relativePath) {
  const candidates = [
    path.resolve(process.cwd(), relativePath),
    path.resolve(process.cwd(), '..', relativePath),
    path.resolve(process.cwd(), '..', '..', relativePath),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error(`Could not locate model artifact at ${relativePath}`);
}

export function loadModel() {
  if (cachedModel) return cachedModel;
  const modelPath = resolveModelPath('ml/model/model_weights.json');
  const raw = fs.readFileSync(modelPath, 'utf-8');
  cachedModel = JSON.parse(raw);
  cachedStopwords = new Set(cachedModel.stopwords || []);
  return cachedModel;
}

export function loadEvaluationReport() {
  const evalPath = resolveModelPath('ml/evaluation/model_evaluation.json');
  const raw = fs.readFileSync(evalPath, 'utf-8');
  return JSON.parse(raw);
}

export function preprocessText(text) {
  const model = loadModel();
  const lemmaMap = model.lemma_map || {};

  let normalized = text.toLowerCase().trim();
  normalized = normalized.replace(/https?:\/\/\S+|www\.\S+/gi, ' ');
  normalized = normalized.replace(/@\w+/g, ' ');
  normalized = normalized.replace(/<[^>]+>/g, ' ');
  normalized = normalized.replace(/’/g, "'");
  normalized = normalized.replace(/[^a-z\s']/g, ' ');
  normalized = normalized.replace(/\s+/g, ' ').trim();

  if (!normalized) {
    return {
      original_char_count: text.length,
      original_word_count: text.trim() ? text.trim().split(/\s+/).length : 0,
      cleaned_text: '',
      token_count: 0,
      filtered_token_count: 0,
      removed_stopwords_count: 0,
      tokens: [],
    };
  }

  const rawWords = normalized.split(' ');
  const alphaTokens = [];
  for (const w of rawWords) {
    const cleanedTok = w.replace(/^'+|'+$/g, '');
    if (cleanedTok && /[a-z]/.test(cleanedTok) && (cleanedTok.length > 1 || cleanedTok === 'i')) {
      alphaTokens.push(cleanedTok);
    }
  }

  const filteredTokens = [];
  let removedCount = 0;
  for (const tok of alphaTokens) {
    if (cachedStopwords.has(tok)) {
      removedCount += 1;
      continue;
    }
    const lemma = lemmaMap[tok] || tok;
    if (lemma.length > 1) {
      filteredTokens.push(lemma);
    }
  }

  return {
    original_char_count: text.length,
    original_word_count: text.trim() ? text.trim().split(/\s+/).length : 0,
    cleaned_text: filteredTokens.join(' '),
    token_count: alphaTokens.length,
    filtered_token_count: filteredTokens.length,
    removed_stopwords_count: removedCount,
    tokens: filteredTokens,
  };
}

export function predictSentiment(text) {
  const model = loadModel();
  const prep = preprocessText(text);

  if (!prep.cleaned_text) {
    const err = new Error(
      'No meaningful alphabetic tokens remained after text preprocessing. Please enter a review with descriptive words.'
    );
    err.statusCode = 422;
    throw err;
  }

  const tokens = prep.tokens;
  const termCounts = new Map();

  // Unigrams
  for (const tok of tokens) {
    if (Object.prototype.hasOwnProperty.call(model.vocabulary, tok)) {
      termCounts.set(tok, (termCounts.get(tok) || 0) + 1);
    }
  }

  // Bigrams
  if (model.ngram_range && model.ngram_range[1] >= 2) {
    for (let i = 0; i < tokens.length - 1; i += 1) {
      const bigram = `${tokens[i]} ${tokens[i + 1]}`;
      if (Object.prototype.hasOwnProperty.call(model.vocabulary, bigram)) {
        termCounts.set(bigram, (termCounts.get(bigram) || 0) + 1);
      }
    }
  }

  // TF-IDF weights + L2 normalization
  const tfidfEntries = [];
  let normSq = 0;
  for (const [term, count] of termCounts.entries()) {
    const weights = model.vocabulary[term];
    const idf = weights[0];
    const tf = model.sublinear_tf ? 1 + Math.log(count) : count;
    const val = tf * idf;
    normSq += val * val;
    tfidfEntries.push({ term, val, weights });
  }

  const norm = normSq > 0 ? Math.sqrt(normSq) : 1;
  const classes = model.classes;
  const logits = [...model.intercept];

  for (const entry of tfidfEntries) {
    entry.normVal = entry.val / norm;
    for (let c = 0; c < classes.length; c += 1) {
      logits[c] += entry.normVal * entry.weights[c + 1];
    }
  }

  // Softmax probabilities
  const maxLogit = Math.max(...logits);
  const expScores = logits.map((l) => Math.exp(l - maxLogit));
  const sumExp = expScores.reduce((a, b) => a + b, 0);
  const probs = expScores.map((e) => e / sumExp);

  const probabilities = {
    Positive: 0,
    Negative: 0,
    Neutral: 0,
  };
  let predictedSentiment = classes[0];
  let bestProb = -1;

  for (let c = 0; c < classes.length; c += 1) {
    const cls = classes[c];
    const p = Number(probs[c].toFixed(4));
    probabilities[cls] = p;
    if (probs[c] > bestProb) {
      bestProb = probs[c];
      predictedSentiment = cls;
    }
  }

  // Important influencing words
  const contributions = [];
  for (const entry of tfidfEntries) {
    const classScores = {};
    let dominantClass = classes[0];
    let maxScore = -Infinity;

    for (let c = 0; c < classes.length; c += 1) {
      const cls = classes[c];
      const score = entry.weights[c + 1] * entry.normVal;
      classScores[cls] = score;
      if (score > maxScore) {
        maxScore = score;
        dominantClass = cls;
      }
    }

    const otherScores = classes
      .filter((cls) => cls !== predictedSentiment)
      .map((cls) => classScores[cls]);
    const meanOther =
      otherScores.length > 0
        ? otherScores.reduce((a, b) => a + b, 0) / otherScores.length
        : 0;
    const relativeWeight = Math.abs(classScores[predictedSentiment] - meanOther);

    if (relativeWeight > 0) {
      contributions.push({
        term: entry.term,
        weight: Number(relativeWeight.toFixed(4)),
        contribution: dominantClass,
      });
    }
  }

  contributions.sort((a, b) => b.weight - a.weight);

  return {
    predicted_sentiment: predictedSentiment,
    confidence: Number(bestProb.toFixed(4)),
    probabilities,
    important_words: contributions.slice(0, 8),
    preprocessing: prep,
    model_name: model.model_name,
  };
}
