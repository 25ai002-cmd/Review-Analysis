import { errorResponse, handlePreflight, jsonResponse } from './lib/http.js';
import { deleteReviewById, listAllReviews } from './lib/storage.js';

export default async (req) => {
  const preflight = handlePreflight(req);
  if (preflight) return preflight;

  const url = new URL(req.url);

  if (req.method === 'GET') {
    try {
      const sentiment = url.searchParams.get('sentiment');
      const search = (url.searchParams.get('search') || '').trim().toLowerCase();
      const sortBy = url.searchParams.get('sort_by') === 'confidence' ? 'confidence' : 'created_at';
      const sortOrder = url.searchParams.get('sort_order') === 'asc' ? 'asc' : 'desc';
      const page = Math.max(1, Number.parseInt(url.searchParams.get('page') || '1', 10) || 1);
      const pageSize = Math.min(
        100,
        Math.max(1, Number.parseInt(url.searchParams.get('page_size') || '10', 10) || 10)
      );

      let items = await listAllReviews();

      if (sentiment && ['Positive', 'Negative', 'Neutral'].includes(sentiment)) {
        items = items.filter((item) => item.predicted_sentiment === sentiment);
      }

      if (search) {
        items = items.filter((item) =>
          (item.review_text || '').toLowerCase().includes(search)
        );
      }

      items.sort((a, b) => {
        const valA =
          sortBy === 'confidence'
            ? Number(a.confidence || 0)
            : new Date(a.created_at).getTime();
        const valB =
          sortBy === 'confidence'
            ? Number(b.confidence || 0)
            : new Date(b.created_at).getTime();
        return sortOrder === 'asc' ? valA - valB : valB - valA;
      });

      const total = items.length;
      const totalPages = total > 0 ? Math.max(1, Math.ceil(total / pageSize)) : 1;
      const offset = (page - 1) * pageSize;
      const paginated = items.slice(offset, offset + pageSize);

      return jsonResponse({
        items: paginated,
        total,
        page,
        page_size: pageSize,
        total_pages: totalPages,
      });
    } catch (err) {
      return errorResponse(err?.message || 'Failed to fetch reviews.', 500);
    }
  }

  if (req.method === 'DELETE') {
    let targetId = url.searchParams.get('id');
    if (!targetId) {
      const segments = url.pathname.split('/').filter(Boolean);
      const last = segments[segments.length - 1];
      if (last && last !== 'reviews') {
        targetId = last;
      }
    }

    if (!targetId) {
      return errorResponse('Missing review id parameter.', 400);
    }

    try {
      const deleted = await deleteReviewById(targetId);
      if (!deleted) {
        return errorResponse(`Review with id ${targetId} not found.`, 404);
      }
      return jsonResponse({ deleted: true, id: targetId });
    } catch (err) {
      return errorResponse(err?.message || 'Failed to delete review.', 500);
    }
  }

  return errorResponse('Method not allowed. Use GET or DELETE.', 405);
};
