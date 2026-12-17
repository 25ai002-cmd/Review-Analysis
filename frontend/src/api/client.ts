import type {
  AnalyseResponse,
  AnalyticsResponse,
  DecisionWeights,
  HealthResponse,
  ModelPerformanceResponse,
  PaginatedReviewsResponse,
  ProductAnalysisReport,
  ProductComparisonResponse,
  ProductInfo,
  ProductLookupResponse,
  ProductUrlAnalyseResponse,
  ReviewInputItem,
} from '../types/sentiment';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/.netlify/functions';

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
    ...options,
  });

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    try {
      const payload = await response.json();
      if (typeof payload?.detail === 'string') {
        message = payload.detail;
      } else if (Array.isArray(payload?.detail) && payload.detail[0]?.msg) {
        message = payload.detail[0].msg;
      }
    } catch {
      // Ignore JSON parse errors on non-JSON error responses
    }
    throw new ApiError(message, response.status);
  }

  return (await response.json()) as T;
}

export const apiClient = {
  getHealth(): Promise<HealthResponse> {
    return request<HealthResponse>('/health');
  },

  analyseText(text: string): Promise<AnalyseResponse> {
    return request<AnalyseResponse>('/analyse', {
      method: 'POST',
      body: JSON.stringify({ text }),
    });
  },

  getReviews(params: {
    sentiment?: string;
    search?: string;
    sort_by?: 'created_at' | 'confidence';
    sort_order?: 'asc' | 'desc';
    page?: number;
    page_size?: number;
  }): Promise<PaginatedReviewsResponse> {
    const query = new URLSearchParams();
    if (params.sentiment && params.sentiment !== 'All') {
      query.set('sentiment', params.sentiment);
    }
    if (params.search && params.search.trim()) {
      query.set('search', params.search.trim());
    }
    if (params.sort_by) query.set('sort_by', params.sort_by);
    if (params.sort_order) query.set('sort_order', params.sort_order);
    if (params.page) query.set('page', String(params.page));
    if (params.page_size) query.set('page_size', String(params.page_size));

    const qs = query.toString();
    return request<PaginatedReviewsResponse>(`/reviews${qs ? `?${qs}` : ''}`);
  },

  deleteReview(id: string | number): Promise<{ deleted: boolean; id: string | number }> {
    return request<{ deleted: boolean; id: string | number }>(
      `/reviews?id=${encodeURIComponent(String(id))}`,
      {
        method: 'DELETE',
      }
    );
  },

  getAnalytics(): Promise<AnalyticsResponse> {
    return request<AnalyticsResponse>('/analytics');
  },

  getModelPerformance(): Promise<ModelPerformanceResponse> {
    return request<ModelPerformanceResponse>('/model-performance');
  },

  lookupAmazonProduct(url: string): Promise<ProductLookupResponse> {
    return request<ProductLookupResponse>('/product-lookup', {
      method: 'POST',
      body: JSON.stringify({ url }),
    });
  },

  analyseProductUrl(
    url: string,
    weights?: DecisionWeights
  ): Promise<ProductUrlAnalyseResponse> {
    return request<ProductUrlAnalyseResponse>('/product-url-analyse', {
      method: 'POST',
      body: JSON.stringify({ url, weights }),
    });
  },

  analyseProduct(payload: {
    product: ProductInfo;
    reviews: ReviewInputItem[];
    weights?: DecisionWeights;
  }): Promise<ProductAnalysisReport> {
    return request<ProductAnalysisReport>('/product-analyse', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getProducts(): Promise<{ items: ProductAnalysisReport[]; total: number }> {
    return request<{ items: ProductAnalysisReport[]; total: number }>('/products');
  },

  deleteProduct(id: string): Promise<{ deleted: boolean; id: string }> {
    return request<{ deleted: boolean; id: string }>(
      `/products?id=${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
  },

  compareProducts(
    product_a_id: string,
    product_b_id: string
  ): Promise<ProductComparisonResponse> {
    return request<ProductComparisonResponse>('/product-compare', {
      method: 'POST',
      body: JSON.stringify({ product_a_id, product_b_id }),
    });
  },
};
