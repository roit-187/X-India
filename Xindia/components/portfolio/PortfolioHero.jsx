import { Building2, Calendar, MapPin, ShieldCheck } from 'lucide-react';
import PortfolioImage from './PortfolioImage';
import { PortfolioHeaderActions } from './PortfolioSellerActions';
import './PortfolioHero.css';

export default function PortfolioHero({ seller, slug }) {
  return (
    <header className="portfolio-seller-header">
      <div className="portfolio-container portfolio-seller-card">
        <div className="portfolio-seller-avatar">
          {seller.logo
            ? <PortfolioImage src={seller.logo} alt="" showPlaceholderText={false} />
            : <Building2 size={25} aria-hidden="true" />}
        </div>
        <div className="portfolio-seller-identity">
          <h1>{seller.name}</h1>
          {seller.address && <p className="portfolio-seller-location"><MapPin size={14} aria-hidden="true" /><span>{seller.address}</span></p>}
          <div className="portfolio-seller-facts">
            {seller.businessType && <span>{seller.businessType}</span>}
            {seller.yearOfEstablishment && <span><Calendar size={13} aria-hidden="true" /> Est. {seller.yearOfEstablishment}</span>}
            {seller.verified === true && <span className="portfolio-seller-verified"><ShieldCheck size={15} aria-hidden="true" /> XINDIA Verified Seller</span>}
          </div>
        </div>
        <PortfolioHeaderActions sellerId={seller._id || seller.id} sellerName={seller.name} slug={seller.slug || slug} />
      </div>
    </header>
  );
}
