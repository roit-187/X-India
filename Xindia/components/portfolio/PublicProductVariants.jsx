import PortfolioImage from './PortfolioImage';

function VariantPhoto({ src, alt }) {
  return <PortfolioImage src={src} alt={alt} loading="lazy" className="public-product-variant-photo" showPlaceholderText={false} />;
}

export default function PublicProductVariants({ options, variants, unit }) {
  const dimensions = Array.isArray(options) ? options.filter((option) => option?.name && Array.isArray(option.values) && option.values.some((value) => value?.label)) : [];
  const rows = Array.isArray(variants) ? variants.filter((variant) => variant && typeof variant === 'object') : [];
  if (!dimensions.length && !rows.length) return null;

  return (
    <section className="public-product-section">
      <h2>Available variants</h2>
      {dimensions.map((dimension) => (
        <div key={dimension.id || dimension.name} className="public-product-variant-options">
          <strong>{dimension.name}</strong>
          <ul>
            {dimension.values.filter((value) => value?.label).map((value) => {
              const photo = value.imageUrl || value.imageUri;
              return <li key={value.id || value.label}>{photo && <VariantPhoto src={photo} alt="" />}{value.label}</li>;
            })}
          </ul>
        </div>
      ))}
      <div className="public-product-variants">
        {rows.map((variant, index) => {
          const values = Object.values(variant.dimensionValues || {}).filter(Boolean).join(' · ');
          const label = variant.combinationLabel || values || variant.name || `Variant ${index + 1}`;
          const variantUnit = variant.unit || unit;
          const photos = [...new Set([variant.imageUrl || variant.imageUri, ...(Array.isArray(variant.images) ? variant.images : [])].filter(Boolean))];
          return (
            <div key={variant._id || variant.id || index} className="public-product-variant-entry">
              <div className="public-product-variant">
                <span>{label}</span>
                {variant.price != null && variant.price !== '' && <strong>₹{variant.price}{variantUnit ? ` / ${variantUnit}` : ''}</strong>}
                {variant.moq && <small>MOQ: {variant.moq} {variantUnit || ''}</small>}
                {variant.available === false && <small>Unavailable</small>}
              </div>
              {photos.length > 0 && <div className="public-product-variant-photos">
                {photos.map((photo, photoIndex) => <VariantPhoto key={photo} src={photo} alt={`${label}, photo ${photoIndex + 1}`} />)}
              </div>}
            </div>
          );
        })}
      </div>
    </section>
  );
}
