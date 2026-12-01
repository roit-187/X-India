'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { ArrowRight, Building2, Factory, Package } from 'lucide-react';
import { trackPortfolioBannerClick } from '@/lib/portfolioAnalytics';
import PortfolioImage from './PortfolioImage';

const canOptimize = (src) => {
  try {
    const { hostname, protocol } = new URL(src);
    return protocol === 'https:' && (
      ['res.cloudinary.com', 'images.unsplash.com', 'api.xindia.live'].includes(hostname)
      || hostname.endsWith('.workers.dev')
    );
  } catch {
    return false;
  }
};

const slideIcons = { business: Building2, range: Factory, product: Package };

export default function PortfolioBanner({ slides, sellerSlug, preview = false }) {
  const [selected, setSelected] = useState(0);
  const [failedImages, setFailedImages] = useState([]);
  const touchStart = useRef(null);
  const activeIndex = selected < slides.length ? selected : 0;
  const current = slides[activeIndex];
  const artwork = current.kind === 'artwork';
  const Icon = slideIcons[current.kind] || Package;
  const move = (direction) => setSelected((index) => (index + direction + slides.length) % slides.length);
  const imageFailed = failedImages.includes(current.image);
  const imageLoading = activeIndex === 0 ? 'eager' : 'lazy';
  const button = current.href && (
    <a href={preview ? undefined : current.href} onClick={preview ? undefined : () => {
      trackPortfolioBannerClick(sellerSlug, current.productId);
      if (current.quote) {
        window.dispatchEvent(new CustomEvent('xindia:portfolio-rfq-prefill', {
          detail: { requirement: current.productName, productId: current.productId || null },
        }));
      }
    }}>
      {current.action}<ArrowRight size={14} aria-hidden="true" />
    </a>
  );
  return (
    <section className="portfolio-banner-section" aria-label="Seller highlights">
      <div
        className={`portfolio-highlight-banner${!artwork && slides.length > 1 ? ' portfolio-highlight-banner-inline-dots' : ''}`}
        aria-roledescription={slides.length > 1 ? 'carousel' : undefined}
        onTouchStart={({ touches }) => { touchStart.current = [touches[0].clientX, touches[0].clientY]; }}
        onTouchCancel={() => { touchStart.current = null; }}
        onTouchEnd={({ changedTouches }) => {
          const start = touchStart.current;
          touchStart.current = null;
          if (!start) return;
          const dx = changedTouches[0].clientX - start[0];
          const dy = changedTouches[0].clientY - start[1];
          if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy)) move(dx < 0 ? 1 : -1);
        }}
      >
        <div className={`portfolio-highlight-slide${artwork ? ' portfolio-highlight-artwork' : ''}`} key={current.id}>
          {!artwork && <div className="portfolio-highlight-copy" aria-live="polite">
            <h2>{current.title}</h2>
            {current.subtitle && <p className="portfolio-highlight-subtitle" title={current.subtitle}>{current.subtitle}</p>}
            {current.facts?.length > 0 && (
              <ul className="portfolio-highlight-facts">
                {current.facts.map((fact) => <li key={fact}>{fact}</li>)}
              </ul>
            )}
            {button}
          </div>}
          <div className="portfolio-highlight-media">
            {current.image && !imageFailed
              ? canOptimize(current.image)
                ? <Image
                    src={current.image}
                    alt=""
                    fill
                    sizes={artwork ? '(max-width: 640px) 100vw, 1200px' : '(max-width: 600px) 43vw, 420px'}
                    loading={imageLoading}
                    onError={() => setFailedImages((images) => [...images, current.image])}
                  />
                : <PortfolioImage src={current.image} alt="" loading={imageLoading} showPlaceholderText={false} />
              : <Icon size={44} strokeWidth={1.4} aria-hidden="true" />}
          </div>
          {artwork && button && (
            <div className="portfolio-highlight-copy portfolio-highlight-artwork-action" data-position={current.position}>
              {button}
            </div>
          )}
        </div>
        {slides.length > 1 && <div className="portfolio-highlight-dots" data-slide-count={slides.length} aria-label="Banner slides">
          {slides.map((slide, index) => (
            <button key={slide.id} type="button" aria-label={`Show slide ${index + 1}: ${slide.title}`}
              aria-current={activeIndex === index ? 'true' : undefined} onClick={() => setSelected(index)} />
          ))}
        </div>}
      </div>
    </section>
  );
}
