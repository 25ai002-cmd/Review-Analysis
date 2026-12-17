export type SentimentLabel = 'Positive' | 'Negative' | 'Neutral';

export type NavTab =
  | 'overview'
  | 'analyse'
  | 'product-intelligence'
  | 'explorer'
  | 'analytics'
  | 'models'
  | 'about';

export interface ImportantWord {
  term: string;
  weight: number;
  contribution: SentimentLabel;
}

export interface PreprocessingInfo {
  original_char_count: number;
  original_word_count: number;
  cleaned_text: string;
  token_count: number;
  filtered_token_count: number;
  removed_stopwords_count: number;
  tokens: string[];
}

export interface AnalyseResponse {
  id: string | number;
  review_text: string;
  predicted_sentiment: SentimentLabel;
  confidence: number;
  probabilities: Record<SentimentLabel, number>;
  important_words: ImportantWord[];
  preprocessing: PreprocessingInfo;
  model_name: string;
  created_at: string;
}

export interface ReviewRecord {
  id: string | number;
  review_text: string;
  cleaned_text: string;
  predicted_sentiment: SentimentLabel;
  confidence: number;
  probabilities: Record<SentimentLabel, number>;
  important_words: ImportantWord[];
  model_name: string;
  created_at: string;
}

export interface PaginatedReviewsResponse {
  items: ReviewRecord[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface SentimentCount {
  sentiment: SentimentLabel;
  count: number;
  percentage: number;
}

export interface TrendPoint {
  date: string;
  positive: number;
  negative: number;
  neutral: number;
  total: number;
}

export interface TermFrequency {
  term: string;
  count: number;
}

export interface RecentProductSummary {
  id: string;
  name: string;
  brand: string;
  category: string;
  total_reviews: number;
  overall_score: number | null;
  recommendation: RecommendationLabel;
  created_at: string;
}

export interface ProductDashboardSummary {
  products_analysed: number;
  total_product_reviews_processed: number;
  average_positive_sentiment_pct: number;
  worth_buying_count: number;
  not_recommended_count: number;
  consider_alternatives_count: number;
  insufficient_data_count: number;
  recent_product_analyses: RecentProductSummary[];
}

export interface AnalyticsResponse {
  total_reviews: number;
  sentiment_counts: Record<SentimentLabel, number>;
  sentiment_percentages: Record<SentimentLabel, number>;
  distribution: SentimentCount[];
  trend_over_time: TrendPoint[];
  top_terms_by_sentiment: Record<SentimentLabel, TermFrequency[]>;
  recent_reviews: ReviewRecord[];
  average_confidence: number;
  product_summary?: ProductDashboardSummary;
}

export interface PerClassMetrics {
  precision: number;
  recall: number;
  f1_score: number;
  support: number;
}

export interface ModelEvaluationItem {
  name: string;
  accuracy: number;
  precision_macro: number;
  recall_macro: number;
  f1_macro: number;
  precision_weighted: number;
  recall_weighted: number;
  f1_weighted: number;
  training_time_seconds: number;
  confusion_matrix: {
    labels: SentimentLabel[];
    matrix: number[][];
  };
  classification_report: Record<SentimentLabel, PerClassMetrics>;
}

export interface ModelPerformanceResponse {
  generated_at: string;
  best_model: string;
  selection_criterion: string;
  dataset: {
    name: string;
    source_url: string;
    raw_records_after_dedup: number;
    usable_records: number;
    train_size: number;
    test_size: number;
    split_ratio: string;
    class_distribution: Record<SentimentLabel, number>;
  };
  preprocessing: {
    steps: string[];
    vectorization: {
      method: string;
      ngram_range: number[];
      max_features: number;
      min_df: number;
      max_df: number;
      sublinear_tf: boolean;
      vocabulary_size: number;
      leakage_prevention: string;
    };
  };
  models: ModelEvaluationItem[];
}

export interface HealthResponse {
  status: string;
  model_loaded: boolean;
  active_model: string | null;
  database_connected: boolean;
  total_reviews_stored: number;
}

// SentiScope 2.0 Product Intelligence Types
export type RecommendationLabel =
  | 'WORTH BUYING'
  | 'CONSIDER ALTERNATIVES'
  | 'NOT RECOMMENDED'
  | 'INSUFFICIENT DATA';

export interface ProductInfo {
  name: string;
  brand: string;
  image_url: string;
  price: number | null;
  currency: string;
  description: string;
  specifications: string[];
  category: string;
  url: string;
  asin: string;
  marketplace: string;
  source?: string;
  retrieved_at?: string;
  aggregate_rating?: {
    rating_value: number;
    review_count: number;
  } | null;
}

export interface ProductLookupResponse {
  valid: boolean;
  retrieved: boolean;
  requires_manual_input?: boolean;
  blocked_by_site?: boolean;
  asin?: string;
  marketplace?: string;
  currency?: string;
  canonical_url?: string;
  source?: string;
  retrieved_at?: string;
  reason?: string;
  error?: string;
  product?: Partial<ProductInfo>;
  reviews?: ReviewInputItem[];
  live_reviews_count?: number;
  past_reviews_count?: number;
}

export interface ProductUrlAnalyseResponse {
  status: 'analysed' | 'needs_reviews';
  lookup: ProductLookupResponse;
  report: ProductAnalysisReport | null;
}

export interface ReviewInputItem {
  text: string;
  rating?: number | null;
  date?: string | null;
}

export interface DecisionWeights {
  sentiment: number;
  aspect_quality: number;
  evidence_quality: number;
  value_for_money: number;
  specifications: number;
}

export interface AspectEvidence {
  quote: string;
  sentiment: SentimentLabel;
}

export interface AspectSentimentItem {
  aspect: string;
  sentiment: 'Positive' | 'Negative' | 'Neutral' | 'Mixed';
  mentions: number;
  positive_count: number;
  negative_count: number;
  neutral_count: number;
  positive_pct: number;
  negative_pct: number;
  neutral_pct: number;
  evidence: AspectEvidence[];
}

export interface QualitySignal {
  type: string;
  severity: 'Low' | 'Moderate' | 'High';
  description: string;
  affected_count: number;
}

export interface QualityAnalysis {
  quality_score: number;
  suspiciousness_level: 'Low' | 'Moderate' | 'Elevated';
  flagged_count: number;
  signals: QualitySignal[];
  disclaimer: string;
}

export interface ValueAnalysis {
  available: boolean;
  value_score: number | null;
  status: string;
  price?: number;
  currency?: string;
  summary: string;
}

export interface PurchaseDecision {
  overall_score: number | null;
  recommendation: RecommendationLabel;
  model_confidence: number;
  evidence_coverage: number;
  component_scores: {
    sentiment: number;
    aspect_quality: number;
    evidence_quality: number;
    value_for_money: number | null;
    specifications: number;
  };
  weights_used: DecisionWeights;
  positive_factors: string[];
  negative_factors: string[];
  reasons: string[];
}

export interface AnalysedReviewItem {
  text: string;
  rating: number | null;
  date: string | null;
  predicted_sentiment: SentimentLabel;
  confidence: number;
  probabilities: Record<SentimentLabel, number>;
}

export interface ProductAnalysisReport {
  id: string;
  created_at: string;
  product: ProductInfo;
  review_summary: {
    total_reviews: number;
    skipped_count: number;
    distribution: Record<SentimentLabel, number>;
    percentages: Record<SentimentLabel, number>;
    average_sentiment_score: number;
    average_model_confidence: number;
    common_positive_words: TermFrequency[];
    common_complaints: TermFrequency[];
    frequently_mentioned_features: {
      feature: string;
      mentions: number;
      sentiment: string;
    }[];
  };
  aspects: AspectSentimentItem[];
  quality_analysis: QualityAnalysis;
  value_analysis: ValueAnalysis;
  decision: PurchaseDecision;
  analysed_reviews?: AnalysedReviewItem[];
}

export interface ProductComparisonItem {
  id: string;
  name: string;
  brand: string;
  category: string;
  url: string;
  asin: string;
  price: number | null;
  currency: string;
  specifications: string[];
  total_reviews: number;
  positive_pct: number;
  negative_pct: number;
  overall_score: number | null;
  recommendation: RecommendationLabel;
  value_score: number | null;
  quality_score: number | null;
  positive_features: string[];
  complaints: string[];
}

export interface ProductComparisonResponse {
  product_a: ProductComparisonItem;
  product_b: ProductComparisonItem;
  aspect_comparison: {
    aspect: string;
    product_a: { sentiment: string; positive_pct: number; mentions: number } | null;
    product_b: { sentiment: string; positive_pct: number; mentions: number } | null;
  }[];
  winner: string | null;
  verdict: string;
}
