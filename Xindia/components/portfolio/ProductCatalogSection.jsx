'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  Package,
  Zap,
  Tag,
  Search,
  Sparkles,
  X,
  FileText,
  Building2,
  Grid2X2,
  List,
  MessageCircle,
  Phone,
  Monitor,
  Send,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { resolveImageUrl } from '@/lib/image';
import PortfolioImage from './PortfolioImage';
import { usePortfolioContact, PortfolioContactFeedback } from './PortfolioContactControls';
import { trackPortfolioEvent } from '@/lib/portfolioAnalytics';
import './PortfolioCatalog.css';

const categoryIcons = {
  electronics: Zap,
  'it-telecom': Monitor,
  'construction-materials': Building2,
  'hardware-machinery': Wrench,
};
const CATEGORY_IMAGE_FALLBACK_LIMIT = 3;

export default function ProductCatalogSection({ products = [], totalProducts = products.length, categories: initialCategories = [], initialCategory = 'ALL', seller, showRequirement = true, embeddedTitle }) {
  const [catalogProducts, setCatalogProducts] = useState(products);
  const [categories, setCategories] = useState(initialCategories);
  const [totalProductCount, setTotalProductCount] = useState(totalProducts);
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMoreProducts, setHasMoreProducts] = useState(totalProducts > products.length);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [searchQuery, setSearchQuery] = useState('');
  const firstFilterEffect = useRef(true);
  const picker = useRef(null);
  const [whatsAppProduct, setWhatsAppProduct] = useState('');
  const contact = usePortfolioContact({ sellerSlug: seller?.slug, sellerId: seller?._id || seller?.id, sellerName: seller?.name });

  useEffect(() => {
    setCatalogProducts(products);
    setCategories(initialCategories);
    setTotalProductCount(totalProducts);
    setCurrentPage(1);
    setHasMoreProducts(totalProducts > products.length);
  }, [products, totalProducts, initialCategories]);

  useEffect(() => {
    if (firstFilterEffect.current) {
      firstFilterEffect.current = false;
      return undefined;
    }
    if (!seller?.slug) return undefined;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoadingCatalog(true);
      setLoadMoreError('');
      const params = new URLSearchParams({ page: '1', limit: '20' });
      if (selectedCategory !== 'ALL') params.set('category', selectedCategory);
      if (searchQuery.trim()) params.set('search', searchQuery.trim());

      try {
        const response = await fetch(`/api/public/sellers/${encodeURIComponent(seller.slug)}/products?${params}`, {
          cache: 'no-store',
          signal: controller.signal,
        });
        const data = await response.json();
        if (!response.ok || !data.success) throw new Error(data.message || 'Could not search products.');
        setCatalogProducts(Array.isArray(data.products) ? data.products : []);
        setCategories(Array.isArray(data.categories) ? data.categories : initialCategories);
        setTotalProductCount(Number(data.total) || 0);
        setCurrentPage(Number(data.page) || 1);
        setHasMoreProducts((Number(data.page) || 1) < (Number(data.totalPages) || 1));
      } catch (error) {
        if (error.name !== 'AbortError') setLoadMoreError(error.message || 'Could not search products.');
      } finally {
        if (!controller.signal.aborted) setLoadingCatalog(false);
      }
    }, searchQuery.trim() ? 250 : 0);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [selectedCategory, searchQuery, seller?.slug, initialCategories]);

  const loadMoreProducts = async () => {
    if (loadingMore || !hasMoreProducts || !seller?.slug) return;
    setLoadingMore(true);
    setLoadMoreError('');
    try {
      const nextPage = currentPage + 1;
      const params = new URLSearchParams({ page: String(nextPage), limit: '20' });
      if (selectedCategory !== 'ALL') params.set('category', selectedCategory);
      if (searchQuery.trim()) params.set('search', searchQuery.trim());
      const response = await fetch(`/api/public/sellers/${encodeURIComponent(seller.slug)}/products?${params}`, {
        cache: 'no-store',
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || 'Could not load more products.');
      setTotalProductCount(Number(data.total) || 0);
      if (Array.isArray(data.categories)) setCategories(data.categories);
      const nextProducts = Array.isArray(data.products) ? data.products : [];
      setCatalogProducts((current) => {
        const currentIds = new Set(current.map((product) => String(product._id)));
        return [...current, ...nextProducts.filter((product) => !currentIds.has(String(product._id)))];
      });
      setCurrentPage(Number(data.page) || nextPage);
      setHasMoreProducts((Number(data.page) || nextPage) < (Number(data.totalPages) || 1));
    } catch (error) {
      console.error('[portfolio] Failed to load more products:', error.message);
      setLoadMoreError('Could not load more products. Please try again.');
    } finally {
      setLoadingMore(false);
    }
  };

  // Catalogue link (opens PDF or Image brochure in a new tab)
  const catalogueUrl = useMemo(() => {
    if (!seller) return null;
    const cat = seller.catalogue;
    const sellerId = seller._id || seller.id || seller.slug;
    if ((cat?.pdfUrl || cat?.storageUrl) && sellerId) {
      return resolveImageUrl(`/api/manufacturer/catalogue-pdf/${sellerId}`);
    }
    return null;
  }, [seller]);

  const filteredProducts = catalogProducts;

  const productPhotosByCategory = useMemo(() => {
    const photosByCategory = new Map();
    for (const product of [...products, ...catalogProducts]) {
      const categoryId = product.categoryId?._id || product.categoryId;
      if (!categoryId) continue;
      const id = String(categoryId);
      const photos = photosByCategory.get(id) || new Set();
      const gallery = Array.isArray(product.images) ? product.images : [];
      for (const source of [product.imageUrl, ...gallery]) {
        const url = resolveImageUrl(source);
        if (url) photos.add(url);
      }
      photosByCategory.set(id, photos);
    }
    return photosByCategory;
  }, [products, catalogProducts]);

  const selectCategory = (category) => {
    setSelectedCategory(category);
    setSearchQuery('');
    if (embeddedTitle) return;
    const url = new URL(window.location.href);
    if (category === 'ALL') url.searchParams.delete('category');
    else url.searchParams.set('category', category);
    window.history.replaceState(window.history.state, '', url);
  };

  const openProductDetails = (product) => {
    trackPortfolioEvent(seller?.slug, 'product_click', { productId: product._id });
    const source = new URLSearchParams(window.location.search).get('src');
    const params = new URLSearchParams();
    if (['qr', 'direct_share', 'app', 'search'].includes(source)) params.set('src', source);
    const query = params.toString();
    window.open(`/product/${encodeURIComponent(product._id)}${query ? `?${query}` : ''}`, '_blank', 'noopener,noreferrer');
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.45, ease: [0.16, 1, 0.3, 1] },
    },
  };

  return (
    <section className={embeddedTitle ? 'public-product-catalogue portfolio-catalogue-products' : 'portfolio-section portfolio-catalogue-products'}
      aria-labelledby={embeddedTitle ? 'product-seller-catalogue' : undefined}>
      <div className="portfolio-container">
        {embeddedTitle && <h2 id="product-seller-catalogue" className="public-product-catalogue-title">{embeddedTitle}</h2>}
        {categories.length > 0 && (
          <div id="portfolio-categories" className="portfolio-catalogue-categories">
            {embeddedTitle
              ? <h3 className="public-product-category-label">Filter by category</h3>
              : <h2 className="portfolio-section-title">Main categories</h2>}
            <div className="portfolio-catalogue-category-list">
              {[{ id: 'ALL', name: 'All products' }, ...categories].map((category) => {
                const Icon = category.id === 'ALL' ? Grid2X2 : categoryIcons[category.slug] || Package;
                const image = resolveImageUrl(category.imageUrl);
                const fallbackSources = [...(productPhotosByCategory.get(category.id) || [])]
                  .filter((url) => url !== image)
                  .slice(0, CATEGORY_IMAGE_FALLBACK_LIMIT);
                return (
                  <button type="button" key={category.id} aria-pressed={selectedCategory === category.id}
                    onClick={() => selectCategory(category.id)}>
                    <span>
                      <PortfolioImage
                        src={image}
                        fallbackSources={fallbackSources}
                        fallback={<Icon size={22} aria-hidden="true" />}
                        alt=""
                        loading="lazy"
                      />
                    </span>
                    {category.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {!embeddedTitle && <h2 className="portfolio-visually-hidden">Products</h2>}
        <div className="portfolio-catalog-toolbar portfolio-catalogue-toolbar">
          <div className="portfolio-search-box">
            <Search size={16} className="portfolio-search-icon" />
            <input
              type="text"
              aria-label="Search products by name or description"
              placeholder="Search products by keyword..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="portfolio-search-input"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="portfolio-search-clear"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {showRequirement && <a href="#contact" className="portfolio-custom-requirement">
            <Send size={15} aria-hidden="true" /> Send custom requirement
          </a>}
        </div>
        {catalogueUrl && (
          <a href={catalogueUrl} onClick={() => trackPortfolioEvent(seller?.slug, 'catalogue_open')}
            target="_blank" rel="noopener noreferrer" className="portfolio-catalogue-badge-link">
            <FileText size={14} aria-hidden="true" /> View catalogue PDF
          </a>
        )}

        {/* ─── Product Cards Grid ────────────────────────────────────────────── */}
        {(!filteredProducts || filteredProducts.length === 0) ? (
          <div className="portfolio-empty-state">
            <Package size={36} color="#94A3B8" style={{ marginBottom: 12 }} />
            <div>
              {loadingCatalog
                ? 'Searching products…'
                : searchQuery.trim() || selectedCategory !== 'ALL'
                  ? 'No products found matching your search or category.'
                : `${seller?.name || 'This seller'} has not added products yet.`}
            </div>
            {showRequirement && catalogProducts.length === 0 && !hasMoreProducts && (
              <a href="#contact" className="portfolio-rfq-badge-link" style={{ marginTop: 14 }}>
                Contact seller
              </a>
            )}
            {hasMoreProducts && (
              <button type="button" className="portfolio-rfq-badge-link" style={{ marginTop: 14 }} onClick={loadMoreProducts} disabled={loadingMore}>
                {loadingMore ? 'Loading products…' : 'Load more products'}
              </button>
            )}
          </div>
        ) : (
          <motion.div
            className="portfolio-product-grid"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: '-50px' }}
            variants={{
              visible: { transition: { staggerChildren: 0.06 } }
            }}
          >
            {filteredProducts.map((p) => {
              const custOpts = p.customizationCapabilities || {};
              const hasLogo = custOpts.hasLogoPrinting;
              const hasPkg = custOpts.hasCustomPackaging;
              const resolvedImg = resolveImageUrl(p.imageUrl || p.images?.[0]);

              return (
                <motion.article
                  key={p._id}
                  className="portfolio-product-card"
                  variants={itemVariants}
                  whileTap={{ scale: 0.99 }}
                  transition={{ duration: 0.14 }}
                >
                  <div className="portfolio-product-image-frame">
                    <button
                      type="button"
                      className="portfolio-product-image-open"
                      onClick={() => openProductDetails(p)}
                      aria-label={`View ${p.name}`}
                    >
                      <PortfolioImage
                        src={resolvedImg}
                        alt=""
                        className="portfolio-product-image"
                        placeholderLabel="Product image not provided"
                        loading="lazy"
                      />
                    </button>

                    {seller?.verified === true && <span className="portfolio-card-verified">
                      <ShieldCheck size={15} aria-hidden="true" /> <span>XINDIA Verified Seller</span>
                    </span>}

                    {p.deliveryTimeConfirmed && p.deliveryTime && (
                      <div className="portfolio-product-dispatch-pill">
                        <Zap size={11} />
                        <span>{p.deliveryTime}</span>
                      </div>
                    )}

                    {p.samplePolicy?.available && (
                      <button
                        type="button"
                        className="portfolio-sample-overlay-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          openProductDetails(p);
                        }}
                      >
                        <Sparkles size={12} />
                        <span>Samples available</span>
                      </button>
                    )}
                  </div>

                  <div className="portfolio-product-body">
                    <h3 className="portfolio-product-name" title={p.name}>
                      <button
                        type="button"
                        className="portfolio-product-name-btn"
                        onClick={() => openProductDetails(p)}
                        aria-label={`View ${p.name}`}
                      >
                        {p.name}
                      </button>
                    </h3>

                    {p.description && (
                      <p className="portfolio-product-description-preview" title={p.description}>
                        {p.description}
                      </p>
                    )}

                    <div className="portfolio-product-price-row">
                      <div className="portfolio-product-price">
                        {p.priceDisplayMode === 'on_request'
                          ? 'Price on request'
                          : p.priceDisplayMode === 'range' && p.priceRange
                            ? p.priceRange
                            : p.price ?? p.minPrice
                              ? `₹${p.price ?? p.minPrice}`
                              : 'Price on request'}{' '}
                        {p.unit ? <span className="portfolio-product-unit">/ {p.unit}</span> : ''}
                      </div>
                      <span className="portfolio-product-moq">
                        {p.moq ? `MOQ: ${p.moq}` : 'MOQ not specified'}
                      </span>
                    </div>

                    <div className="portfolio-product-card-footer">
                      {p.categoryName && <span className="portfolio-card-category">{p.categoryName}</span>}
                      <div className="portfolio-product-custom-tags">
                        {hasLogo && (
                          <span className="portfolio-custom-tag">
                            <Tag size={10} /> Logo
                          </span>
                        )}
                        {hasPkg && (
                          <span className="portfolio-custom-tag">
                            <Package size={10} /> Custom Pkg
                          </span>
                        )}
                      </div>

                      <div className="portfolio-card-contact-actions">
                        <button type="button" disabled={contact.busy} onClick={() => contact.reveal('phone', p)}
                          aria-label={`Call seller about ${p.name}`}><Phone size={14} aria-hidden="true" /> Call</button>
                        <button type="button" onClick={() => contact.chat(p)}
                          aria-label={`Chat about ${p.name}`}><MessageCircle size={14} aria-hidden="true" /> Chat</button>
                      </div>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </motion.div>
        )}

        {loadingCatalog && filteredProducts.length > 0 && <p role="status" className="portfolio-catalog-status">Updating products…</p>}
        {hasMoreProducts && filteredProducts.length > 0 && (
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: 24 }}>
            <button type="button" className="portfolio-rfq-badge-link" onClick={loadMoreProducts} disabled={loadingMore}>
              {loadingMore ? 'Loading products…' : `Load more products (${Math.max(0, totalProductCount - catalogProducts.length)} remaining)`}
            </button>
          </div>
        )}
        {loadMoreError && <p role="status" style={{ textAlign: 'center', color: '#B91C1C', marginTop: 12 }}>{loadMoreError}</p>}
      </div>
      {!embeddedTitle && <><nav className="portfolio-contact-dock" aria-label="Catalogue contact actions">
        {categories.length > 0 && <a href="#portfolio-categories"><List size={17} aria-hidden="true" /> Categories</a>}
        {showRequirement && <a href="#contact"><Send size={17} aria-hidden="true" /> Send inquiry</a>}
        <button type="button" disabled={contact.busy} onClick={() => {
          if (catalogProducts.length === 1) contact.reveal('whatsapp', catalogProducts[0]);
          else if (catalogProducts.length) picker.current?.showModal();
          else contact.reveal('whatsapp');
        }}><MessageCircle size={17} aria-hidden="true" /> WhatsApp</button>
      </nav>
      <dialog ref={picker} className="portfolio-action-dialog" aria-labelledby="portfolio-wa-title">
        <form onSubmit={(event) => {
          event.preventDefault();
          const product = catalogProducts.find(({ _id }) => String(_id) === whatsAppProduct);
          if (!product) return;
          picker.current.close();
          contact.reveal('whatsapp', product);
        }}>
          <h2 id="portfolio-wa-title">Which product are you asking about?</h2>
          <label>Product<select value={whatsAppProduct} required onChange={(event) => setWhatsAppProduct(event.target.value)}>
            <option value="">Choose a product</option>
            {catalogProducts.map((product) => <option key={product._id} value={product._id}>{product.name}</option>)}
          </select></label>
          <button type="submit" className="portfolio-custom-requirement">Continue to WhatsApp</button>
          <button type="button" className="portfolio-action-secondary" onClick={() => picker.current.close()}>Cancel</button>
        </form>
      </dialog></>}
      <PortfolioContactFeedback contact={contact} />
    </section>
  );
}
