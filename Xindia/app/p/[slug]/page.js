import { notFound, redirect } from 'next/navigation';
import {
  getSeller,
  getSellerProducts,
  getSellerReviews,
  getSellerOpportunities,
  getSellerDestination,
  getSystemConfig,
} from '@/lib/api';

import PortfolioStickyNav from '@/components/portfolio/PortfolioStickyNav';
import PortfolioHero from '@/components/portfolio/PortfolioHero';
import OverviewSection from '@/components/portfolio/OverviewSection';
import FactorySection from '@/components/portfolio/FactorySection';
import PortfolioTrustSection from '@/components/portfolio/PortfolioTrustSection';
import ProductCatalogSection from '@/components/portfolio/ProductCatalogSection';
import RatingsSection from '@/components/portfolio/RatingsSection';
import OpportunitiesSection from '@/components/portfolio/OpportunitiesSection';
import ContactRFQSection from '@/components/portfolio/ContactRFQSection';
import ViralShowroomFooter from '@/components/portfolio/ViralShowroomFooter';
import PortfolioViewTracker from '@/components/portfolio/PortfolioViewTracker';
import PortfolioInitialScroll from '@/components/portfolio/PortfolioInitialScroll';
import PortfolioRouteMotion from '@/components/portfolio/PortfolioMotionProvider';
import PortfolioBanner from '@/components/portfolio/PortfolioBanner';
import PortfolioWhatsAppButton from '@/components/portfolio/PortfolioContactControls';
import { getPortfolioBannerSlides } from '@/lib/portfolioBanner';

// Subscription validity and custom destinations must be checked for every request.
export const dynamic = 'force-dynamic';

export default async function SellerDigitalShowroomPage({ params, searchParams }) {
  const source = typeof searchParams?.src === 'string' && ['qr', 'direct_share', 'app', 'search'].includes(searchParams.src)
    ? searchParams.src
    : '';
  const resolved = await getSellerDestination(params.slug);
  if (!resolved) notFound();
  if (resolved.destination && searchParams?.standard !== '1') {
    const destination = new URL(resolved.destination);
    if (source) destination.searchParams.set('src', source);
    redirect(destination.href);
  }
  const seller = await getSeller(params.slug);
  if (!seller) notFound();

  // Canonical redirection if accessed via MongoDB ObjectId instead of slug
  if (seller.slug && params.slug !== seller.slug && /^[0-9a-fA-F]{24}$/.test(params.slug)) {
    const query = new URLSearchParams();
    if (source) query.set('src', source);
    if (searchParams?.standard === '1') query.set('standard', '1');
    redirect(`/p/${encodeURIComponent(seller.slug)}${query.size ? '?' + query : ''}`);
  }

  const requestedCategory = typeof searchParams?.category === 'string' && /^[a-f\d]{24}$/i.test(searchParams.category)
    ? searchParams.category.toLowerCase()
    : '';
  const [productsData, reviewsData, opportunityData, filteredData, systemConfig] = await Promise.all([
    getSellerProducts(params.slug, { page: 1, limit: 20 }),
    getSellerReviews(params.slug, { page: 1 }),
    getSellerOpportunities(params.slug),
    requestedCategory ? getSellerProducts(params.slug, { category: requestedCategory }) : null,
    getSystemConfig(),
  ]);
  const opportunities = opportunityData.opportunities || [];

  const products = productsData?.products || [];
  const reviews = reviewsData?.reviews || [];
  const averageRating = reviewsData?.averageRating ?? 0;
  const totalReviews = reviewsData?.totalReviews ?? 0;
  const hasReviews = reviews.length > 0 || totalReviews > 0;
  const totalProducts = productsData?.total ?? products.length;
  const categories = productsData?.categories || [];
  const selectedCategory = filteredData?.success && categories.some(({ id }) => id === requestedCategory)
    ? requestedCategory
    : 'ALL';
  const catalogueData = selectedCategory === 'ALL' ? productsData : filteredData;
  const hasCataloguePdf = Boolean(seller?.catalogue?.pdfUrl || seller?.catalogue?.storageUrl);
  const hasProductsSection = products.length > 0 || totalProducts > 0 || hasCataloguePdf;
  const customization = seller.portfolioCustomization || {};
  const showFactoryDetails = !customization.hiddenSections?.includes('factory');
  const showRequirement = !customization.hiddenSections?.includes('contact');
  const bannerQuery = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams || {})) {
    for (const entry of Array.isArray(value) ? value : [value]) {
      if (typeof entry === 'string') bannerQuery.append(key, entry);
    }
  }
  const slides = getPortfolioBannerSlides({ seller, products, totalProducts, searchParams: bannerQuery, showFactoryDetails, hasProductsSection });
  const allSections = {
    products: hasProductsSection ? (
      <ProductCatalogSection
        key={selectedCategory}
        products={catalogueData?.products || []}
        totalProducts={catalogueData?.total}
        categories={categories}
        initialCategory={selectedCategory}
        seller={seller}
        showRequirement={showRequirement}
      />
    ) : null,
    ratings: hasReviews ? (
      <RatingsSection
        reviews={reviews}
        averageRating={averageRating}
        totalReviews={totalReviews}
        slug={params.slug}
      />
    ) : null,
    opportunities: opportunities.length > 0 ? (
      <OpportunitiesSection opportunities={opportunities} totalPages={opportunityData.totalPages} seller={seller} />
    ) : null,
    factory: <FactorySection seller={seller} />,
    contact: <ContactRFQSection seller={seller} supportEmail={systemConfig?.supportEmail || 'support@xindia.live'} supportPhone={systemConfig?.supportPhone} />,
  };
  const defaultSectionOrder = ['products', 'opportunities', 'overview', 'factory', 'ratings', 'contact'];
  const hiddenSections = new Set(customization.hiddenSections || []);
  const savedSectionOrder = Array.isArray(customization.sectionOrder)
    ? customization.sectionOrder.filter((id) => defaultSectionOrder.includes(id))
    : [];
  const requestedOrder = savedSectionOrder.length
    ? [...savedSectionOrder, ...defaultSectionOrder.filter((id) => !savedSectionOrder.includes(id))]
    : defaultSectionOrder;
  const sectionOrder = ['opportunities', ...requestedOrder.filter((id) => !['products', 'opportunities', 'overview'].includes(id))];

  return (
    <PortfolioRouteMotion pageKey="catalog">
      <main className="portfolio-showroom-wrapper portfolio-catalogue-layout" data-theme={customization.theme || 'industrial'}>
      <PortfolioViewTracker slug={seller.slug || params.slug} />
      <PortfolioInitialScroll />
      <PortfolioStickyNav
        seller={seller}
        slug={params.slug}
        currentPage="catalog"
        totalProducts={productsData?.total ?? products.length}
        totalReviews={totalReviews}
        totalOpportunities={opportunityData.total || opportunities.length}
      />

      <div id="home">
        <PortfolioHero seller={seller} slug={params.slug} averageRating={averageRating} totalReviews={totalReviews} />
        <OverviewSection seller={seller} showFactoryDetails={showFactoryDetails} />
      </div>
      {hasProductsSection ? <div id="products">
        {slides.length > 0 && <PortfolioBanner slides={slides} sellerSlug={seller.slug || params.slug} />}
        {allSections.products}
      </div> : slides.length > 0 && <PortfolioBanner slides={slides} sellerSlug={seller.slug || params.slug} />}
      {!hasProductsSection && (
        <nav className="portfolio-contact-dock" aria-label="Portfolio contact actions">
          {!hiddenSections.has('contact') && <a href="#contact">Send inquiry</a>}
          <PortfolioWhatsAppButton sellerSlug={seller.slug} sellerId={seller._id || seller.id} sellerName={seller.name} />
        </nav>
      )}

      {sectionOrder.map((id) => {
        if ((id !== 'opportunities' && hiddenSections.has(id)) || !allSections[id]) return null;
        return <div key={id} style={{ display: 'contents' }}>{allSections[id]}</div>;
      })}

      <PortfolioTrustSection seller={seller} />

      <ViralShowroomFooter seller={seller} />
      </main>
    </PortfolioRouteMotion>
  );
}
