import crypto from 'node:crypto';

const MARKETPLACE_CONFIG = {
  'amazon.com': { host: 'webservices.amazon.com', region: 'us-east-1', currency: 'USD' },
  'amazon.in': { host: 'webservices.amazon.in', region: 'eu-west-1', currency: 'INR' },
  'amazon.co.uk': { host: 'webservices.amazon.co.uk', region: 'eu-west-1', currency: 'GBP' },
  'amazon.de': { host: 'webservices.amazon.de', region: 'eu-west-1', currency: 'EUR' },
  'amazon.fr': { host: 'webservices.amazon.fr', region: 'eu-west-1', currency: 'EUR' },
  'amazon.ca': { host: 'webservices.amazon.ca', region: 'us-east-1', currency: 'CAD' },
  'amazon.co.jp': { host: 'webservices.amazon.co.jp', region: 'us-west-2', currency: 'JPY' },
  'amazon.com.au': { host: 'webservices.amazon.com.au', region: 'us-west-2', currency: 'AUD' },
  'amazon.es': { host: 'webservices.amazon.es', region: 'eu-west-1', currency: 'EUR' },
  'amazon.it': { host: 'webservices.amazon.it', region: 'eu-west-1', currency: 'EUR' },
  'amazon.sg': { host: 'webservices.amazon.sg', region: 'us-west-2', currency: 'SGD' },
  'amazon.ae': { host: 'webservices.amazon.ae', region: 'eu-west-1', currency: 'AED' },
};

const ASIN_PATTERNS = [
  /\/dp\/([A-Z0-9]{10})(?:[/?#]|$)/i,
  /\/gp\/product\/([A-Z0-9]{10})(?:[/?#]|$)/i,
  /\/gp\/aw\/d\/([A-Z0-9]{10})(?:[/?#]|$)/i,
  /\/product\/([A-Z0-9]{10})(?:[/?#]|$)/i,
  /[?&]asin=([A-Z0-9]{10})(?:&|$)/i,
];

export function parseAmazonUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { valid: false, error: 'Please provide an Amazon product URL.' };
  }

  let trimmed = rawUrl.trim();
  if (!/^https?:\/\//i.test(trimmed)) {
    trimmed = `https://${trimmed}`;
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'Invalid URL format. Please enter a valid Amazon product link.' };
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^www\./, '').replace(/^smile\./, '');
  const marketplaceKey = Object.keys(MARKETPLACE_CONFIG).find(
    (domain) => hostname === domain || hostname.endsWith(`.${domain}`)
  );

  if (!marketplaceKey) {
    return {
      valid: false,
      error:
        'Unsupported domain. Please enter a product URL from amazon.in, amazon.com, or another supported Amazon marketplace.',
    };
  }

  const fullPath = `${parsed.pathname}${parsed.search}`;
  let asin = null;
  for (const pattern of ASIN_PATTERNS) {
    const match = fullPath.match(pattern);
    if (match && match[1]) {
      asin = match[1].toUpperCase();
      break;
    }
  }

  if (!asin) {
    return {
      valid: false,
      error:
        'Could not extract a 10-character ASIN from this URL. Please paste a direct product page URL containing /dp/<ASIN> or /gp/product/<ASIN>.',
    };
  }

  return {
    valid: true,
    asin,
    marketplace: marketplaceKey,
    currency: MARKETPLACE_CONFIG[marketplaceKey].currency,
    canonical_url: `https://www.${marketplaceKey}/dp/${asin}`,
  };
}

function hmacSha256(key, data) {
  return crypto.createHmac('sha256', key).update(data, 'utf8').digest();
}

function sha256Hex(data) {
  return crypto.createHash('sha256').update(data, 'utf8').digest('hex');
}

export async function lookupAmazonProduct(rawUrl) {
  const parsed = parseAmazonUrl(rawUrl);
  if (!parsed.valid) {
    return {
      valid: false,
      retrieved: false,
      error: parsed.error,
    };
  }

  const accessKey = process.env.AMAZON_ACCESS_KEY;
  const secretKey = process.env.AMAZON_SECRET_KEY;
  const partnerTag = process.env.AMAZON_PARTNER_TAG;
  const retrievedAt = new Date().toISOString();

  if (!accessKey || !secretKey || !partnerTag) {
    return {
      valid: true,
      retrieved: false,
      requires_manual_input: true,
      asin: parsed.asin,
      marketplace: parsed.marketplace,
      currency: parsed.currency,
      canonical_url: parsed.canonical_url,
      source: 'Manual Input Required (Amazon Creators API unconfigured)',
      retrieved_at: retrievedAt,
      reason:
        'Amazon Creators API credentials (AMAZON_ACCESS_KEY, AMAZON_SECRET_KEY, AMAZON_PARTNER_TAG) are not configured on the server. Enter product details manually below.',
    };
  }

  const cfg = MARKETPLACE_CONFIG[parsed.marketplace];
  const host = process.env.AMAZON_CREATORS_API_HOST || cfg.host;
  const region = process.env.AMAZON_CREATORS_API_REGION || cfg.region;
  const apiPath = '/paapi5/getitems';
  const target = 'com.amazon.paapi5.v1.ProductAdvertisingAPIv1.GetItems';

  const payload = JSON.stringify({
    ItemIds: [parsed.asin],
    Resources: [
      'Images.Primary.Large',
      'ItemInfo.Title',
      'ItemInfo.ByLineInfo',
      'ItemInfo.Features',
      'ItemInfo.Classifications',
      'ItemInfo.TechnicalInfo',
      'Offers.Listings.Price',
    ],
    PartnerTag: partnerTag,
    PartnerType: 'Associates',
    Marketplace: `www.${parsed.marketplace}`,
  });

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);

  const headers = {
    'content-encoding': 'amz-1.0',
    'content-type': 'application/json; charset=utf-8',
    host,
    'x-amz-date': amzDate,
    'x-amz-target': target,
  };

  const sortedHeaderKeys = Object.keys(headers).sort();
  const canonicalHeaders = sortedHeaderKeys.map((k) => `${k}:${headers[k]}\n`).join('');
  const signedHeaders = sortedHeaderKeys.join(';');

  const canonicalRequest = [
    'POST',
    apiPath,
    '',
    canonicalHeaders,
    signedHeaders,
    sha256Hex(payload),
  ].join('\n');

  const credentialScope = `${dateStamp}/${region}/ProductAdvertisingAPI/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = hmacSha256(`AWS4${secretKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, 'ProductAdvertisingAPI');
  const kSigning = hmacSha256(kService, 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign, 'utf8').digest('hex');

  const authorization = `AWS4-HMAC-SHA256 Credential=${accessKey}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  try {
    const res = await fetch(`https://${host}${apiPath}`, {
      method: 'POST',
      headers: {
        ...headers,
        Authorization: authorization,
      },
      body: payload,
    });

    if (!res.ok) {
      const errText = await res.text();
      return {
        valid: true,
        retrieved: false,
        requires_manual_input: true,
        asin: parsed.asin,
        marketplace: parsed.marketplace,
        currency: parsed.currency,
        canonical_url: parsed.canonical_url,
        source: 'Amazon Creators API (Error Fallback)',
        retrieved_at: retrievedAt,
        reason: `Amazon API returned HTTP ${res.status}. You can enter product details manually below. (${errText.slice(0, 140)})`,
      };
    }

    const data = await res.json();
    const item = data?.ItemsResult?.Items?.[0];
    if (!item) {
      return {
        valid: true,
        retrieved: false,
        requires_manual_input: true,
        asin: parsed.asin,
        marketplace: parsed.marketplace,
        currency: parsed.currency,
        canonical_url: parsed.canonical_url,
        source: 'Amazon Creators API (Item Not Found)',
        retrieved_at: retrievedAt,
        reason: 'Product was not returned by the Amazon Creators API. Enter product details manually below.',
      };
    }

    const listingPrice = item?.Offers?.Listings?.[0]?.Price;
    const features = item?.ItemInfo?.Features?.DisplayValues || [];

    return {
      valid: true,
      retrieved: true,
      requires_manual_input: false,
      asin: parsed.asin,
      marketplace: parsed.marketplace,
      currency: listingPrice?.Currency || parsed.currency,
      canonical_url: item.DetailPageURL || parsed.canonical_url,
      source: 'Amazon Creators API (Official)',
      retrieved_at: retrievedAt,
      product: {
        name: item?.ItemInfo?.Title?.DisplayValue || '',
        brand: item?.ItemInfo?.ByLineInfo?.Brand?.DisplayValue || '',
        image_url: item?.Images?.Primary?.Large?.URL || '',
        price: typeof listingPrice?.Amount === 'number' ? listingPrice.Amount : null,
        currency: listingPrice?.Currency || parsed.currency,
        category: item?.ItemInfo?.Classifications?.ProductGroup?.DisplayValue || 'General',
        description: features.join(' '),
        specifications: features,
        url: item.DetailPageURL || parsed.canonical_url,
        asin: parsed.asin,
        marketplace: parsed.marketplace,
      },
    };
  } catch (err) {
    return {
      valid: true,
      retrieved: false,
      requires_manual_input: true,
      asin: parsed.asin,
      marketplace: parsed.marketplace,
      currency: parsed.currency,
      canonical_url: parsed.canonical_url,
      source: 'Manual Input Required (API Request Failed)',
      retrieved_at: retrievedAt,
      reason: `Unable to reach Amazon Creators API: ${err?.message || 'Network error'}. Enter product details manually below.`,
    };
  }
}
