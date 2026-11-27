'use client';

import { ArrowUpRight } from 'lucide-react';
import { usePlayStoreUrl } from '@/lib/usePlayStoreUrl';
import { PortfolioReportButton } from './PortfolioSellerActions';

export default function ViralShowroomFooter({ seller }) {
  const playStoreUrl = usePlayStoreUrl();

  return (
    <footer className="portfolio-seller-footer">
      <div className="portfolio-container">
        <PortfolioReportButton sellerId={seller._id || seller.id} sellerName={seller.name} />
        <div className="portfolio-seller-promo">
          <div>
            <p className="portfolio-powered-by">Powered by <strong>XINDIA</strong></p>
            <h2>Put your business in front of buyers</h2>
            <p>Showcase your products and connect with buyers through your own XINDIA seller portfolio.</p>
          </div>
          <a href={playStoreUrl} target="_blank" rel="noopener noreferrer">
            Create your seller portfolio <ArrowUpRight size={17} aria-hidden="true" />
          </a>
        </div>
      </div>
    </footer>
  );
}
