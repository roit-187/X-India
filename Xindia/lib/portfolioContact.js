const DEFAULT_STORE = 'https://play.google.com/store/apps/details?id=com.xindia.marketplace';
const SOURCES = ['qr', 'direct_share', 'app', 'search'];
const OBJECT_ID = /^[a-f\d]{24}$/i;

export function getPortfolioChatLinks({ sellerId, sellerSlug, productId, source, playStoreUrl }) {
  const product = OBJECT_ID.test(productId || '') ? productId : '';
  const seller = OBJECT_ID.test(sellerId || '') ? sellerId : '';
  if (!product && !seller) return null;
  const portfolioSource = SOURCES.includes(source) ? source : 'unknown';
  const params = new URLSearchParams({ portfolioSlug: sellerSlug || '', portfolioSource, contactIntent: '1' });
  if (product) params.set('productId', product);
  let store = new URL(DEFAULT_STORE);
  try {
    const candidate = new URL(playStoreUrl);
    if (candidate.origin === 'https://play.google.com' && candidate.pathname === '/store/apps/details' &&
        candidate.searchParams.get('id') === 'com.xindia.marketplace') store = candidate;
  } catch {}
  const referrer = new URLSearchParams({
    source: 'seller_portfolio', portfolio: sellerSlug || '', src: portfolioSource, contact: '1',
  });
  if (product) referrer.set('product', product);
  if (seller) referrer.set('seller', seller);
  store.searchParams.set('referrer', referrer.toString());
  return {
    appUrl: `xindia://${product ? 'product/detail' : `seller/${seller}`}?${params}`,
    playStoreUrl: store.href,
  };
}

export function portfolioPhoneDigits(value) {
  const raw = typeof value === 'string' ? value.trim() : '';
  if (!raw || !/^\+?[\d(). -]+$/.test(raw)) return '';
  const digits = raw.replace(/\D/g, '');
  if (!raw.startsWith('+') && /^0?[1-9]\d{9}$/.test(digits)) return '91' + digits.slice(-10);
  if (/^91[1-9]\d{9}$/.test(digits) || (raw.startsWith('+') && /^[1-9]\d{7,14}$/.test(digits))) return digits;
  return '';
}

export function getWhatsAppMessage(sellerName, product, origin) {
  const greeting = `Hi ${sellerName || 'there'}, I found your business on XIndia.`;
  if (!product?.name) return `${greeting} I'd like to discuss a sourcing requirement.`;
  const sku = product.sku ? ` (SKU: ${product.sku})` : '';
  const id = product._id || product.id;
  const link = OBJECT_ID.test(id || '') ? `\n${origin}/product/${id}` : '';
  return `${greeting} I'm interested in ${product.name}${sku}. Could you share availability and a quote?${link}`;
}

export function launchAndroidPortfolioChat({ appUrl, playStoreUrl }) {
  if (!/Android/i.test(window.navigator.userAgent)) return null;
  if (/Chrome\//i.test(window.navigator.userAgent)) {
    const target = appUrl.slice('xindia://'.length);
    const fallback = encodeURIComponent(playStoreUrl);
    window.location.assign(`intent://${target}#Intent;scheme=xindia;package=com.xindia.marketplace;S.browser_fallback_url=${fallback};end`);
    return () => {};
  }

  const stop = () => {
    window.clearTimeout(timer);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('pagehide', stop);
  };
  const onVisibilityChange = () => { if (document.hidden) stop(); };
  const timer = window.setTimeout(() => {
    stop();
    if (!document.hidden) window.location.assign(playStoreUrl);
  }, 1500);
  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('pagehide', stop, { once: true });
  window.location.assign(appUrl);
  return stop;
}
