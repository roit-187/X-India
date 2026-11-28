import { resolveImageUrl } from './image';

const materialNames = [
  ['stainless steel', /\bstainless[ -]steel\b/i],
  ['aluminium', /\balumin(?:i)?um\b/i],
  ['carbon steel', /\b(?:carbon|mild) steel\b/i],
  ['copper', /\bcopper\b/i],
  ['brass', /\bbrass\b/i],
  ['wood', /\b(?:solid )?wood\b/i],
  ['cotton', /\bcotton\b/i],
  ['plastic', /\bplastic\b/i],
];

function text(value) {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
}

function shortText(value, limit) {
  const label = text(value);
  if (label.length <= limit) return label;
  const clipped = label.slice(0, limit);
  const lastSpace = clipped.lastIndexOf(' ');
  return (lastSpace > limit / 2 ? clipped.slice(0, lastSpace) : clipped) + '…';
}

function productImage(product) {
  const images = Array.isArray(product.images) ? product.images : [];
  return resolveImageUrl(product.imageUrl) || images.map((image) => resolveImageUrl(image)).find(Boolean);
}

function positiveCount(value, singular, plural) {
  const count = Number(String(value ?? '').replace(/,/g, ''));
  return Number.isSafeInteger(count) && count > 0 ? `${count.toLocaleString('en-IN')} ${count === 1 ? singular : plural}` : '';
}

function productPrice(product) {
  if (product.priceDisplayMode === 'on_request') return 'Price on request';
  if (product.priceDisplayMode === 'range') return shortText(product.priceRange, 30) || 'Price on request';
  const price = Number(String(product.price ?? '').replace(/,/g, ''));
  if (!Number.isFinite(price) || price <= 0) return '';
  const unit = text(product.unit).toLowerCase();
  return `₹${price.toLocaleString('en-IN', { maximumFractionDigits: 2 })}${unit ? ' / ' + unit : ''}`;
}

function productSignal(product) {
  if (product.samplePolicy?.available === true) return 'Samples available';
  if (product.deliveryTimeConfirmed === true && text(product.deliveryTime)) return shortText(product.deliveryTime, 27);
  if (product.customizationCapabilities?.hasLogoPrinting === true) return 'Logo printing';
  return shortText(product.bannerSpecs?.find((spec) => /grade/i.test(spec.name))?.value, 24);
}

function supplierRange(products, totalProducts) {
  const materialCounts = new Map();
  const productGrades = [];
  for (const product of products) {
    const specs = Array.isArray(product.bannerSpecs) ? product.bannerSpecs : [];
    const recordedMaterials = specs.filter((spec) => !/grade/i.test(spec.name)).map((spec) => text(spec.value));
    const source = [text(product.name), ...recordedMaterials].join(' ');
    const materials = materialNames.filter(([, pattern]) => pattern.test(source)).map(([name]) => name);
    for (const material of new Set(materials.length ? materials : recordedMaterials.filter(Boolean))) {
      materialCounts.set(material, (materialCounts.get(material) || 0) + 1);
    }
    productGrades.push(text(specs.find((spec) => /grade/i.test(spec.name))?.value));
  }
  const materials = [...materialCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([name]) => name);
  if (!materials.length) return '';
  const grade = productGrades[0];
  const allSameGrade = grade && products.length === totalProducts && materials.length === 1 &&
    productGrades.every((value) => value === grade) && materialCounts.get(materials[0]) === products.length;
  if (allSameGrade) return `${grade} · ${materials[0]}`;
  const range = materials.join(' & ');
  return range[0].toUpperCase() + range.slice(1) + ' products';
}

function getDefaultSlides({ seller, products, totalProducts, searchParams, showFactoryDetails }) {
  if (totalProducts <= 0) return [];
  const curated = (seller.portfolioCustomization?.featuredProductIds || []).map(String);
  const candidates = products.flatMap((product) => {
    const id = String(product._id || '');
    const image = productImage(product);
    return id && text(product.name) && image
      ? [{ id, product, image, price: productPrice(product), moq: text(String(product.moq ?? '')) }]
      : [];
  });
  const featured = curated.map((id) => candidates.find((candidate) => candidate.id === id)).find(Boolean) ||
    candidates.find(({ price, moq }) => price && moq && price !== 'Price on request') ||
    candidates.find(({ price, moq }) => price || moq) || candidates[0];

  const factoryPhoto = showFactoryDetails
    ? [seller.manufacturingPlants, seller.factoryPhotos, seller.gallery]
      .filter(Array.isArray).flat().map((image) => resolveImageUrl(image)).find(Boolean) : '';
  const settings = seller.portfolioCustomization?.banner || {};
  const slides = [];
  const businessType = text(seller.businessType).split(',')[0].trim();
  const category = products.find((product) => text(product.categoryName) || text(product.categoryId?.name));
  const range = supplierRange(products, totalProducts) || text(category?.categoryName) || text(category?.categoryId?.name) || businessType;
  if (range) {
    const query = new URLSearchParams(searchParams);
    query.delete('category');
    slides.push({
      id: 'range', kind: 'range', title: shortText(range, 62),
      image: factoryPhoto || candidates.find(({ id }) => id !== featured?.id)?.image || featured?.image,
      facts: [businessType !== range && shortText(businessType, 25)].filter(Boolean),
      href: `?${query}#products`, action: 'Browse products',
    });
  }

  if (featured) {
    const { id, product, image, price, moq } = featured;
    const label = settings.productLabelProductId === id && text(settings.productLabel);
    const source = searchParams.get('src');
    const query = ['qr', 'direct_share', 'app', 'search'].includes(source) ? `?src=${source}` : '';
    slides.push({
      id: 'featured', kind: 'product', title: shortText(label || product.name, 42), image, productId: id, productName: text(product.name),
      facts: [price, moq && `MOQ ${shortText(moq, 20)}`, productSignal(product)].filter(Boolean),
      href: `/product/${encodeURIComponent(id)}${query}`, action: 'View product',
    });
  }

  const year = Number(seller.yearOfEstablishment);
  const factoryFacts = showFactoryDetails ? [
    positiveCount(seller.machinesCount, 'machine', 'machines'),
    positiveCount(seller.employeesCount, 'employee', 'employees'),
  ] : [];
  const facts = [text(seller.stateName), Number.isInteger(year) && year > 0 && `Est. ${year}`, ...factoryFacts].filter(Boolean);
  const leadership = settings.leadership;
  const subtitle = text(leadership?.name) && text(leadership?.role)
    ? shortText(`${leadership.name} · ${leadership.role}`, 85) : '';
  if (facts.length || subtitle) {
    slides.push({
      id: 'business', kind: 'business', title: 'Behind the business', subtitle, facts,
      image: resolveImageUrl(seller.coverImage) || factoryPhoto,
      href: '#overview', action: 'Company profile',
    });
  }
  return slides;
}

export function getPortfolioBannerSlides(options) {
  const defaults = getDefaultSlides(options);
  const { seller, totalProducts, searchParams, hasProductsSection = totalProducts > 0 } = options;
  const configured = seller.portfolioCustomization?.bannerSlides;
  if (!Array.isArray(configured)) return defaults;

  const products = new Map((seller.bannerProducts || []).map((product) => [String(product._id), product]));
  const catalogueQuery = new URLSearchParams(searchParams);
  catalogueQuery.delete('category');
  const source = searchParams.get('src');
  const productQuery = ['qr', 'direct_share', 'app', 'search'].includes(source) ? `?src=${source}` : '';

  const buttonFor = (action, productId) => ({
    browse: hasProductsSection && { href: `?${catalogueQuery}#products`, action: 'Browse products' },
    product: productId && { href: `/product/${encodeURIComponent(productId)}${productQuery}`, action: 'View product' },
    contact: { href: '#contact', action: 'Contact seller' },
    quote: { href: '#portfolio-rfq-form', action: 'Request a quote', quote: true },
  })[action];

  return configured.flatMap((slide) => {
    if (slide.hidden) return [];
    if (slide.type === 'default') {
      const original = defaults.find(({ id }) => id === slide.defaultKey);
      if (!original) return [];
      if (!slide.action) return [{ ...original, id: slide.id }];
      return [{ ...original, id: slide.id, href: undefined, action: undefined, ...buttonFor(slide.action, original.productId) }];
    }

    const product = slide.type === 'product' ? products.get(String(slide.productId)) : null;
    if (slide.type === 'product' && !product) return [];
    const image = product ? productImage(product) : resolveImageUrl(slide.imageUrl);
    if (!product && !image) return [];

    const moq = text(String(product?.moq ?? ''));
    return [{
      id: slide.id,
      kind: product ? 'product' : 'artwork',
      title: product ? shortText(product.name, 42) : 'Custom banner',
      image,
      position: slide.position,
      ...(product && {
        productId: String(product._id),
        productName: text(product.name),
        facts: [productPrice(product), moq && `MOQ ${shortText(moq, 20)}`, productSignal(product)].filter(Boolean),
      }),
      ...buttonFor(slide.action, product?._id),
    }];
  });
}
