import { lookupAmazonProduct, parseAmazonUrl } from './amazon.js';
import { listAllProductAnalyses } from './productStorage.js';

const BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9',
  'Cache-Control': 'no-cache',
  Pragma: 'no-cache',
};

const TLD_CURRENCY_MAP = {
  in: 'INR',
  'co.uk': 'GBP',
  uk: 'GBP',
  de: 'EUR',
  fr: 'EUR',
  es: 'EUR',
  it: 'EUR',
  nl: 'EUR',
  ca: 'CAD',
  'com.au': 'AUD',
  au: 'AUD',
  'co.jp': 'JPY',
  jp: 'JPY',
  sg: 'SGD',
  ae: 'AED',
};

export function normalizeProductUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { valid: false, error: 'Please provide a product URL.' };
  }
  let trimmed = rawUrl.trim();
  if (!/^https?:\/\//i.test(trimmed)) {
    trimmed = `https://${trimmed}`;
  }
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'Invalid URL format. Please enter a valid product URL.' };
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    return { valid: false, error: 'Only http:// and https:// product URLs are supported.' };
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^www\./, '');
  let currency = 'USD';
  for (const [tld, curr] of Object.entries(TLD_CURRENCY_MAP)) {
    if (hostname.endsWith(`.${tld}`)) {
      currency = curr;
      break;
    }
  }

  return {
    valid: true,
    url: parsed.toString(),
    hostname,
    currency,
    canonical_key: `${hostname}${parsed.pathname}`.replace(/\/+$/, '').toLowerCase(),
  };
}

function decodeHtmlEntities(str) {
  if (!str) return '';
  return str
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(Number.parseInt(hex, 16)));
}

function stripTags(html) {
  if (!html) return '';
  return decodeHtmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\s+/g, ' ')
    .trim();
}

function parsePriceValue(raw) {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) return raw;
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/[^0-9.,]/g, '');
  if (!cleaned) return null;
  // Handle European comma decimal vs thousands separator
  const normalized =
    cleaned.includes(',') && cleaned.includes('.')
      ? cleaned.replace(/,/g, '')
      : cleaned.includes(',') && cleaned.split(',')[1]?.length <= 2
        ? cleaned.replace(',', '.')
        : cleaned.replace(/,/g, '');
  const num = Number.parseFloat(normalized);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function extractMetaTag(html, attrName, attrValue) {
  const re1 = new RegExp(
    `<meta[^>]+${attrName}=["']${attrValue}["'][^>]+content=["']([^"']+)["']`,
    'i'
  );
  const re2 = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+${attrName}=["']${attrValue}["']`,
    'i'
  );
  const match = html.match(re1) || html.match(re2);
  return match ? decodeHtmlEntities(match[1]).trim() : '';
}

function extractJsonLdObjects(html) {
  const objects = [];
  const scriptRegex = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = scriptRegex.exec(html)) !== null) {
    const rawJson = match[1].trim();
    if (!rawJson) continue;
    try {
      const parsed = JSON.parse(rawJson);
      const pushNode = (node) => {
        if (!node || typeof node !== 'object') return;
        if (Array.isArray(node)) {
          node.forEach(pushNode);
          return;
        }
        objects.push(node);
        if (Array.isArray(node['@graph'])) {
          node['@graph'].forEach(pushNode);
        }
      };
      pushNode(parsed);
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  }
  return objects;
}

function isProductType(node) {
  const t = node?.['@type'];
  if (!t) return false;
  if (Array.isArray(t)) return t.some((v) => String(v).toLowerCase() === 'product');
  return String(t).toLowerCase() === 'product';
}

function extractFromJsonLd(html, defaultCurrency) {
  const nodes = extractJsonLdObjects(html);
  const productNode = nodes.find(isProductType);
  const reviews = [];
  const seenTexts = new Set();

  const addReview = (text, rating = null, date = null) => {
    const clean = decodeHtmlEntities(String(text || '')).replace(/\s+/g, ' ').trim();
    if (clean.length < 8) return;
    const key = clean.toLowerCase();
    if (seenTexts.has(key)) return;
    seenTexts.add(key);
    reviews.push({
      text: clean,
      rating: typeof rating === 'number' && rating >= 1 && rating <= 5 ? rating : null,
      date: date ? String(date).slice(0, 32) : null,
    });
  };

  // Collect reviews from Product node and any standalone Review nodes
  const collectReviewsFromList = (list) => {
    const arr = Array.isArray(list) ? list : list ? [list] : [];
    for (const r of arr) {
      if (!r || typeof r !== 'object') continue;
      const body = r.reviewBody || r.description || r.name || '';
      const rawRating = r.reviewRating?.ratingValue ?? r.ratingValue ?? null;
      const rating = rawRating !== null ? Number.parseFloat(String(rawRating)) : null;
      addReview(body, Number.isFinite(rating) ? rating : null, r.datePublished || null);
    }
  };

  if (productNode?.review) {
    collectReviewsFromList(productNode.review);
  }
  for (const node of nodes) {
    const t = String(node?.['@type'] || '').toLowerCase();
    if (t === 'review') {
      collectReviewsFromList([node]);
    }
  }

  if (!productNode) {
    return { product: null, reviews };
  }

  const offers = Array.isArray(productNode.offers) ? productNode.offers[0] : productNode.offers;
  const price = parsePriceValue(offers?.price ?? offers?.lowPrice ?? offers?.highPrice);
  const currency = offers?.priceCurrency || defaultCurrency;
  const brand =
    typeof productNode.brand === 'string'
      ? productNode.brand
      : productNode.brand?.name || '';
  const rawImage = Array.isArray(productNode.image) ? productNode.image[0] : productNode.image;
  const imageUrl = typeof rawImage === 'string' ? rawImage : rawImage?.url || '';

  const agg = productNode.aggregateRating;
  const aggRatingVal = agg?.ratingValue ? Number.parseFloat(String(agg.ratingValue)) : null;
  const aggReviewCount = agg?.reviewCount || agg?.ratingCount
    ? Number.parseInt(String(agg.reviewCount || agg.ratingCount).replace(/[^0-9]/g, ''), 10)
    : null;

  return {
    product: {
      name: decodeHtmlEntities(productNode.name || '').trim(),
      brand: decodeHtmlEntities(brand).trim(),
      image_url: imageUrl,
      price,
      currency,
      description: decodeHtmlEntities(productNode.description || '').trim(),
      category: decodeHtmlEntities(productNode.category || '').trim() || 'General',
      aggregate_rating:
        Number.isFinite(aggRatingVal) && Number.isFinite(aggReviewCount) && aggReviewCount > 0
          ? { rating_value: aggRatingVal, review_count: aggReviewCount }
          : null,
    },
    reviews,
  };
}

function extractAmazonHtml(html, defaultCurrency) {
  const titleMatch = html.match(/<span[^>]+id=["']productTitle["'][^>]*>([\s\S]*?)<\/span>/i);
  const brandMatch = html.match(/<a[^>]+id=["']bylineInfo["'][^>]*>([\s\S]*?)<\/a>/i);
  const priceMatch =
    html.match(/<span[^>]+class=["'][^"']*a-price[^"']*["'][^>]*>[\s\S]*?<span[^>]+class=["']a-offscreen["'][^>]*>([\s\S]*?)<\/span>/i) ||
    html.match(/<span[^>]+id=["']priceblock_ourprice["'][^>]*>([\s\S]*?)<\/span>/i);

  const imgMatch =
    html.match(/<img[^>]+id=["']landingImage["'][^>]+data-old-hires=["']([^"']+)["']/i) ||
    html.match(/<img[^>]+id=["']landingImage["'][^>]+src=["']([^"']+)["']/i);

  const specs = [];
  const bulletsBlock = html.match(/<div[^>]+id=["']feature-bullets["'][^>]*>([\s\S]*?)<\/div>/i);
  if (bulletsBlock) {
    const liRegex = /<span[^>]+class=["'][^"']*a-list-item[^"']*["'][^>]*>([\s\S]*?)<\/span>/gi;
    let m;
    while ((m = liRegex.exec(bulletsBlock[1])) !== null) {
      const txt = stripTags(m[1]);
      if (txt && txt.length > 4 && !/make sure this fits/i.test(txt)) {
        specs.push(txt);
      }
    }
  }

  // Extract aggregate rating & total review count from Amazon HTML
  const acrRatingMatch =
    html.match(/id=["']acrPopover["'][^>]*title=["']([0-9.]+)\s+out of\s+5\s+stars["']/i) ||
    html.match(/data-hook=["']rating-out-of-text["'][^>]*>([0-9.]+)\s+out of\s+5/i);
  const acrCountMatch =
    html.match(/id=["']acrCustomerReviewText["'][^>]*>([\s\S]*?)<\/span>/i) ||
    html.match(/data-hook=["']total-review-count["'][^>]*>([\s\S]*?)<\/span>/i);

  const aggRatingVal = acrRatingMatch ? Number.parseFloat(acrRatingMatch[1]) : null;
  const aggCountText = acrCountMatch ? stripTags(acrCountMatch[1]).replace(/[^0-9]/g, '') : '';
  const aggReviewCount = aggCountText ? Number.parseInt(aggCountText, 10) : null;

  // Extract reviews from Amazon HTML (support local + global reviews)
  const reviews = [];
  const seen = new Set();
  const hasDataHookReview = /data-hook=["']review["']/i.test(html);
  const reviewBlocks = (
    hasDataHookReview
      ? html.split(/data-hook=["']review["']/i)
      : html.split(/id=["']customer_review(?:_foreign)?-/i)
  ).slice(1);

  for (const block of reviewBlocks.slice(0, 80)) {
    const bodyMatch =
      block.match(/data-hook=["']review-body["'][^>]*>([\s\S]*?)(?:<div[^>]+class=["'][^"']*review-comments|<span[^>]+class=["']cr-vote|<div[^>]+data-hook=["']review-footer|<\/div>\s*<\/div>)/i) ||
      block.match(/data-hook=["']review-collapsed["'][^>]*>([\s\S]*?)<\/div>/i) ||
      block.match(/class=["'][^"']*review-text-content[^"']*["'][^>]*>([\s\S]*?)<\/div>/i) ||
      block.match(/data-hook=["']review-body["'][^>]*>([\s\S]*?)<\/span>/i);
    if (!bodyMatch) continue;
    const bodyText = stripTags(bodyMatch[1]).replace(/Read more$/i, '').trim();
    if (bodyText.length < 8) continue;

    const titleM = block.match(/data-hook=["']review-title["'][^>]*>([\s\S]*?)<\/a>/i) ||
      block.match(/data-hook=["']review-title["'][^>]*>([\s\S]*?)<\/span>/i);
    const titleText = titleM ? stripTags(titleM[1]).replace(/^\d+(\.\d+)?\s+out of\s+5\s+stars\s*/i, '').trim() : '';

    const fullText = titleText && !bodyText.toLowerCase().startsWith(titleText.toLowerCase())
      ? `${titleText}. ${bodyText}`
      : bodyText;

    const key = fullText.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const starMatch = block.match(/(\d(?:\.\d)?)\s+out of\s+5\s+stars/i);
    const rating = starMatch ? Number.parseFloat(starMatch[1]) : null;
    const dateMatch = block.match(/data-hook=["']review-date["'][^>]*>([\s\S]*?)<\/span>/i);
    const dateText = dateMatch ? stripTags(dateMatch[1]).replace(/^Reviewed in .*? on /i, '').trim() : null;

    reviews.push({
      text: fullText,
      rating: Number.isFinite(rating) ? rating : null,
      date: dateText || null,
    });
  }

  // Also extract Amazon "Customers say" summary sentences if present
  const summaryMatch =
    html.match(/id=["']product-summary["'][^>]*>([\s\S]*?)<\/div>\s*<\/div>/i) ||
    html.match(/data-hook=["']cr-insights-widget-summary["'][^>]*>([\s\S]*?)<\/div>/i);
  if (summaryMatch) {
    const summaryText = stripTags(summaryMatch[1])
      .replace(/^Customers say\s*/i, '')
      .replace(/AI-generated from the text of customer reviews\.?/i, '')
      .trim();
    if (summaryText.length >= 20) {
      const sentences = summaryText
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 15);
      for (const s of sentences.slice(0, 6)) {
        const key = s.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          reviews.push({ text: s, rating: null, date: null });
        }
      }
    }
  }

  let brand = brandMatch ? stripTags(brandMatch[1]) : '';
  brand = brand.replace(/^Visit the\s+/i, '').replace(/\s+Store$/i, '').replace(/^Brand:\s*/i, '').trim();

  return {
    product: {
      name: titleMatch ? stripTags(titleMatch[1]) : '',
      brand,
      image_url: imgMatch ? imgMatch[1] : '',
      price: priceMatch ? parsePriceValue(stripTags(priceMatch[1])) : null,
      currency: defaultCurrency,
      specifications: specs.slice(0, 8),
      description: specs.slice(0, 4).join(' '),
      aggregate_rating:
        Number.isFinite(aggRatingVal) && Number.isFinite(aggReviewCount) && aggReviewCount > 0
          ? { rating_value: aggRatingVal, review_count: aggReviewCount }
          : null,
    },
    reviews,
  };
}

function extractGenericReviewsFromHtml(html) {
  const reviews = [];
  const seen = new Set();
  const patterns = [
    /<[^>]+itemprop=["']reviewBody["'][^>]*>([\s\S]*?)<\/[a-z0-9]+>/gi,
    /<[^>]+class=["'][^"']*(?:review-body|review-text|review-content|customer-review-text|comment-text)[^"']*["'][^>]*>([\s\S]*?)<\/[a-z0-9]+>/gi,
  ];

  for (const regex of patterns) {
    let m;
    while ((m = regex.exec(html)) !== null && reviews.length < 40) {
      const txt = stripTags(m[1]);
      if (txt.length >= 10 && txt.length <= 3000) {
        const key = txt.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          reviews.push({ text: txt, rating: null, date: null });
        }
      }
    }
  }
  return reviews;
}

function isBotBlocked(status, html) {
  if (status === 403 || status === 429 || status === 503) return true;
  if (!html) return false;
  const lower = html.toLowerCase();
  return (
    lower.includes('validatecaptcha') ||
    lower.includes('enter the characters you see below') ||
    lower.includes('sorry, we just need to make sure you\'re not a robot') ||
    lower.includes('cf-browser-verification') ||
    lower.includes('attention required! | cloudflare') ||
    (lower.includes('ap/signin') && !lower.includes('producttitle'))
  );
}

async function fetchHtmlWithTimeout(url, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: BROWSER_HEADERS,
      redirect: 'follow',
      signal: controller.signal,
    });
    const html = await res.text();
    return {
      ok: res.ok,
      status: res.status,
      finalUrl: res.url || url,
      html,
      blocked: isBotBlocked(res.status, html),
    };
  } finally {
    clearTimeout(timer);
  }
}

function mergeReviews(...lists) {
  const merged = [];
  const seen = new Set();
  for (const list of lists) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      const text = typeof item === 'string' ? item.trim() : String(item?.text || '').trim();
      if (text.length < 3) continue;
      const norm = text.toLowerCase().replace(/\s+/g, ' ');
      if (seen.has(norm)) continue;
      seen.add(norm);
      merged.push({
        text,
        rating: typeof item?.rating === 'number' ? item.rating : null,
        date: item?.date || null,
      });
    }
  }
  return merged;
}

async function findPastStoredProductData(asin, canonicalUrl, canonicalKey) {
  try {
    const stored = await listAllProductAnalyses();
    const matches = stored.filter((item) => {
      const p = item?.product;
      if (!p) return false;
      if (asin && p.asin && p.asin.toUpperCase() === asin.toUpperCase()) return true;
      if (canonicalUrl && p.url && p.url.toLowerCase() === canonicalUrl.toLowerCase()) return true;
      if (canonicalKey && p.url) {
        try {
          const parsed = new URL(p.url);
          const itemKey = `${parsed.hostname.toLowerCase().replace(/^www\./, '')}${parsed.pathname}`
            .replace(/\/+$/, '')
            .toLowerCase();
          if (itemKey === canonicalKey) return true;
        } catch {
          // Ignore invalid stored URL
        }
      }
      return false;
    });

    if (matches.length === 0) {
      return { pastProduct: null, pastReviews: [], pastAnalysesCount: 0 };
    }

    const latest = matches[0].product;
    const pastReviews = [];
    for (const m of matches) {
      if (Array.isArray(m.analysed_reviews)) {
        for (const r of m.analysed_reviews) {
          if (r?.text) {
            pastReviews.push({
              text: r.text,
              rating: typeof r.rating === 'number' ? r.rating : null,
              date: r.date || null,
            });
          }
        }
      }
    }

    return {
      pastProduct: latest,
      pastReviews: mergeReviews(pastReviews),
      pastAnalysesCount: matches.length,
    };
  } catch {
    return { pastProduct: null, pastReviews: [], pastAnalysesCount: 0 };
  }
}

export async function scrapeProductAndReviews(rawUrl) {
  const norm = normalizeProductUrl(rawUrl);
  if (!norm.valid) {
    return { valid: false, retrieved: false, error: norm.error };
  }

  const retrievedAt = new Date().toISOString();
  let targetUrl = norm.url;
  let amazonParsed = parseAmazonUrl(targetUrl);
  let officialApiProduct = null;
  let sourceLabel = 'Live Web Extraction';

  // If Amazon URL and PA-API is configured, fetch official metadata first
  if (amazonParsed.valid) {
    const apiRes = await lookupAmazonProduct(targetUrl);
    if (apiRes.retrieved && apiRes.product) {
      officialApiProduct = apiRes.product;
      sourceLabel = apiRes.source || 'Amazon Creators API + Live Reviews';
    }
    targetUrl = amazonParsed.canonical_url;
  }

  // Fetch live HTML page
  let pageRes = null;
  let fetchError = null;
  try {
    pageRes = await fetchHtmlWithTimeout(targetUrl, 10000);
    // Re-check Amazon URL in case it was a short link (amzn.to / a.co) that redirected
    if (!amazonParsed.valid && pageRes?.finalUrl) {
      const redirectedAmazon = parseAmazonUrl(pageRes.finalUrl);
      if (redirectedAmazon.valid) {
        amazonParsed = redirectedAmazon;
      }
    }
  } catch (err) {
    fetchError = err?.name === 'AbortError' ? 'Request timed out while fetching product page.' : err?.message;
  }

  let extractedProduct = {
    name: '',
    brand: '',
    image_url: '',
    price: null,
    currency: amazonParsed.valid ? amazonParsed.currency : norm.currency,
    description: '',
    specifications: [],
    category: 'General',
    url: amazonParsed.valid ? amazonParsed.canonical_url : pageRes?.finalUrl || targetUrl,
    asin: amazonParsed.valid ? amazonParsed.asin : '',
    marketplace: amazonParsed.valid ? amazonParsed.marketplace : norm.hostname,
  };

  let liveReviews = [];
  let blockedBySite = false;

  if (pageRes) {
    blockedBySite = pageRes.blocked;
    if (!blockedBySite && pageRes.html) {
      const jsonLd = extractFromJsonLd(pageRes.html, extractedProduct.currency);
      const amazonHtml = amazonParsed.valid
        ? extractAmazonHtml(pageRes.html, extractedProduct.currency)
        : { product: {}, reviews: [] };
      const genericReviews = extractGenericReviewsFromHtml(pageRes.html);

      const ogTitle = extractMetaTag(pageRes.html, 'property', 'og:title');
      const ogDesc = extractMetaTag(pageRes.html, 'property', 'og:description') ||
        extractMetaTag(pageRes.html, 'name', 'description');
      const ogImage = extractMetaTag(pageRes.html, 'property', 'og:image');
      const ogPrice = parsePriceValue(extractMetaTag(pageRes.html, 'property', 'product:price:amount'));
      const ogCurrency = extractMetaTag(pageRes.html, 'property', 'product:price:currency');
      const titleTagMatch = pageRes.html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const titleTag = titleTagMatch ? stripTags(titleTagMatch[1]) : '';

      extractedProduct = {
        ...extractedProduct,
        name:
          officialApiProduct?.name ||
          amazonHtml.product.name ||
          jsonLd.product?.name ||
          ogTitle ||
          titleTag ||
          '',
        brand:
          officialApiProduct?.brand ||
          amazonHtml.product.brand ||
          jsonLd.product?.brand ||
          '',
        image_url:
          officialApiProduct?.image_url ||
          amazonHtml.product.image_url ||
          jsonLd.product?.image_url ||
          ogImage ||
          '',
        price:
          officialApiProduct?.price ??
          amazonHtml.product.price ??
          jsonLd.product?.price ??
          ogPrice ??
          null,
        currency:
          officialApiProduct?.currency ||
          jsonLd.product?.currency ||
          ogCurrency ||
          extractedProduct.currency,
        description:
          officialApiProduct?.description ||
          amazonHtml.product.description ||
          jsonLd.product?.description ||
          ogDesc ||
          '',
        specifications:
          officialApiProduct?.specifications?.length
            ? officialApiProduct.specifications
            : amazonHtml.product.specifications || [],
        category:
          officialApiProduct?.category ||
          jsonLd.product?.category ||
          'General',
        aggregate_rating:
          amazonHtml.product.aggregate_rating ||
          jsonLd.product?.aggregate_rating ||
          null,
      };

      liveReviews = mergeReviews(amazonHtml.reviews, jsonLd.reviews, genericReviews);

      // If Amazon product page had few reviews, try fetching pages 1 & 2 of public reviews
      if (amazonParsed.valid && liveReviews.length < 15) {
        try {
          const reviewUrls = [
            `https://www.${amazonParsed.marketplace}/product-reviews/${amazonParsed.asin}/ref=cm_cr_dp_d_show_all_btm?ie=UTF8&reviewerType=all_reviews&pageNumber=1`,
            `https://www.${amazonParsed.marketplace}/product-reviews/${amazonParsed.asin}/ref=cm_cr_arp_d_paging_btm_next_2?ie=UTF8&reviewerType=all_reviews&pageNumber=2`,
          ];
          const revPages = await Promise.all(
            reviewUrls.map((u) => fetchHtmlWithTimeout(u, 6000).catch(() => null))
          );
          for (const revPage of revPages) {
            if (revPage && !revPage.blocked && revPage.html) {
              const extraAmazon = extractAmazonHtml(revPage.html, extractedProduct.currency);
              if (!extractedProduct.aggregate_rating && extraAmazon.product.aggregate_rating) {
                extractedProduct.aggregate_rating = extraAmazon.product.aggregate_rating;
              }
              liveReviews = mergeReviews(liveReviews, extraAmazon.reviews);
            }
          }
        } catch {
          // Ignore secondary fetch error
        }
      }
    }
  }

  // Also check past stored analyses in SentiScope for this product URL / ASIN
  const { pastProduct, pastReviews, pastAnalysesCount } = await findPastStoredProductData(
    extractedProduct.asin,
    extractedProduct.url,
    norm.canonical_key
  );

  if (pastProduct) {
    extractedProduct = {
      ...extractedProduct,
      name: extractedProduct.name || pastProduct.name || '',
      brand: extractedProduct.brand || pastProduct.brand || '',
      image_url: extractedProduct.image_url || pastProduct.image_url || '',
      price: extractedProduct.price ?? pastProduct.price ?? null,
      currency: extractedProduct.currency || pastProduct.currency || 'USD',
      description: extractedProduct.description || pastProduct.description || '',
      specifications:
        extractedProduct.specifications.length > 0
          ? extractedProduct.specifications
          : pastProduct.specifications || [],
      category:
        extractedProduct.category !== 'General'
          ? extractedProduct.category
          : pastProduct.category || 'General',
      aggregate_rating: extractedProduct.aggregate_rating || pastProduct.aggregate_rating || null,
    };
  }

  const allReviews = mergeReviews(liveReviews, pastReviews);

  let reason = '';
  if (allReviews.length === 0) {
    if (blockedBySite) {
      reason =
        'The target website blocked automated server-side review fetching (bot/CAPTCHA protection). Product metadata was preserved where available — paste reviews or upload a CSV below to complete the analysis.';
    } else if (fetchError) {
      reason = `Could not reach the product URL (${fetchError}). Paste reviews or upload a CSV below.`;
    } else {
      reason =
        'Product page was fetched, but customer reviews on this site are loaded dynamically via JavaScript. Paste reviews or upload a CSV below to analyse.';
    }
  } else if (pastReviews.length > 0 && liveReviews.length > 0) {
    sourceLabel = `Live Web + ${pastAnalysesCount} Past SentiScope Analysis`;
  } else if (pastReviews.length > 0 && liveReviews.length === 0) {
    sourceLabel = `Past Stored Reviews (${pastAnalysesCount} previous analysis)`;
  }

  return {
    valid: true,
    retrieved: Boolean(extractedProduct.name || allReviews.length > 0),
    requires_manual_input: allReviews.length === 0,
    blocked_by_site: blockedBySite,
    asin: extractedProduct.asin,
    marketplace: extractedProduct.marketplace,
    currency: extractedProduct.currency,
    canonical_url: extractedProduct.url,
    source: sourceLabel,
    retrieved_at: retrievedAt,
    reason,
    product: extractedProduct,
    reviews: allReviews,
    live_reviews_count: liveReviews.length,
    past_reviews_count: pastReviews.length,
  };
}
