import PortfolioImage from './PortfolioImage';

export default function ProductSellerSections({ sellerName, opportunities, portfolioHref }) {
  if (opportunities.length === 0) return null;
  return (
    <section className="public-product-section" aria-labelledby="more-seller-opportunities">
      <h2 id="more-seller-opportunities">Business opportunities from {sellerName}</h2>
      <ul className="public-product-related-grid">
        {opportunities.map((opportunity) => (
          <li key={opportunity._id}>
            <a href={`${portfolioHref}#opportunities`}>
              {opportunity.imageUrl && <PortfolioImage src={opportunity.imageUrl} alt="" loading="lazy" showPlaceholderText={false} />}
              <span>{opportunity.title}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
