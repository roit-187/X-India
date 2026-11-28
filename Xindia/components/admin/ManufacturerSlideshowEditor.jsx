'use client';

import { useEffect, useRef, useState } from 'react';
import { getPortfolioBannerSlides } from '@/lib/portfolioBanner';
import PortfolioBanner from '@/components/portfolio/PortfolioBanner';
import '@/components/portfolio/PortfolioHero.css';

const DEFAULTS = { range: 'What you supply', featured: 'Featured product', business: 'Behind the business' };
const ACTIONS = [
  ['browse', 'Browse products'], ['product', 'View product'], ['contact', 'Contact seller'],
  ['quote', 'Request a quote'], ['none', 'No button'],
];
const MAX_SLIDES = 5;
const asDefault = (id, defaultKey) => ({ id, defaultKey, type: 'default', hidden: false });

export default function ManufacturerSlideshowEditor({ manufacturer, products, onCancel, onSaved }) {
  const [slides, setSlides] = useState(() => manufacturer.portfolioCustomization?.bannerSlides ??
    Object.keys(DEFAULTS).map((key) => asDefault(key, key)));
  const [updatedAt, setUpdatedAt] = useState(manufacturer.updatedAt || '');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const objectUrls = useRef(new Set());

  useEffect(() => {
    const urls = objectUrls.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const catalogue = products.filter((product) => product.isActive && !['inactive', 'draft'].includes(product.status));
  const customization = manufacturer.portfolioCustomization || {};
  const banner = customization.banner || {};
  const selected = new Set((customization.featuredProductIds || []).map(String));
  const defaultProducts = [...catalogue.filter((product) => selected.has(String(product._id))),
    ...catalogue.filter((product) => !selected.has(String(product._id)))].slice(0, 20);
  const preview = getPortfolioBannerSlides({
    seller: {
      ...manufacturer,
      stateName: manufacturer.stateId?.name,
      bannerProducts: catalogue,
      portfolioCustomization: {
        ...customization,
        banner: {
          ...banner,
          leadership: banner.publishLeadership ? { name: banner.leadershipName, role: banner.leadershipRole } : undefined,
        },
        bannerSlides: slides.map((slide) => ({ ...slide, imageUrl: slide.previewUrl || slide.imageUrl })),
      },
    },
    products: defaultProducts,
    totalProducts: catalogue.length,
    searchParams: new URLSearchParams(),
    showFactoryDetails: !customization.hiddenSections?.includes('factory'),
  });

  const clearPreview = (slide) => {
    if (!slide.previewUrl) return;
    URL.revokeObjectURL(slide.previewUrl);
    objectUrls.current.delete(slide.previewUrl);
  };

  const update = (id, patch) => {
    setError('');
    setMessage('');
    setSlides((current) => current.map((slide) => slide.id === id ? { ...slide, ...patch } : slide));
  };

  const move = (index, offset) => {
    setMessage('');
    setSlides((current) => {
      const next = [...current];
      [next[index], next[index + offset]] = [next[index + offset], next[index]];
      return next;
    });
  };

  const chooseImage = (slide, file) => {
    if (!file) return;
    if (!/^image\/(?:jpe?g|png|webp|gif)$/.test(file.type) || file.size > 10 * 1024 * 1024) {
      setError('Choose a JPG, PNG, WebP, or GIF image up to 10 MB.');
      return;
    }
    clearPreview(slide);
    const previewUrl = URL.createObjectURL(file);
    objectUrls.current.add(previewUrl);
    update(slide.id, { file, previewUrl });
  };

  const save = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    if (!reason.trim()) { setError('Enter a reason for the change.'); return; }
    setBusy(true);
    try {
      const data = new FormData();
      data.append('reason', reason.trim());
      data.append('updatedAt', updatedAt);
      data.append('slides', JSON.stringify(slides.map(({ file, previewUrl, ...slide }, index) => {
        if (slide.type === 'image' && file) data.append(`bannerSlide${index}`, file);
        return slide;
      })));
      const response = await fetch(`/api/admin/manufacturers/${manufacturer._id}/portfolio-slideshow`, {
        method: 'PATCH', body: data,
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || 'Could not save the slideshow.');
      slides.forEach(clearPreview);
      setSlides(result.manufacturer.portfolioCustomization.bannerSlides);
      setUpdatedAt(result.manufacturer.updatedAt);
      setReason('');
      setMessage(manufacturer.portfolioStatus === 'published' ? 'Standard portfolio slideshow saved.' : 'Slideshow saved for this draft portfolio.');
      onSaved(result.manufacturer);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  return (
    <form onSubmit={save} aria-label="Edit slideshow banner">
      <h4 style={{ margin: '0 0 8px' }}>Edit slideshow banner</h4>
      <p style={{ fontSize: 13, color: '#475569' }}>The first visible slide opens first. Saving updates the standard portfolio.</p>
      {preview.length ? <div style={{ maxWidth: 460, marginBottom: 14 }}>
        <PortfolioBanner slides={preview} preview />
      </div> : <p style={{ fontSize: 13 }}>No slides to preview.</p>}
      <fieldset disabled={busy} style={{ border: 0, padding: 0, margin: 0, display: 'grid', gap: 12 }}>
        {slides.map((slide, index) => {
          const title = slide.type === 'image' ? 'Custom image'
            : slide.type === 'product' ? catalogue.find((product) => String(product._id) === slide.productId)?.name || 'Catalogue product'
              : DEFAULTS[slide.defaultKey];
          const actions = ACTIONS.filter(([id]) => id !== 'product' || slide.type === 'product' ||
            (slide.type === 'default' && slide.defaultKey === 'featured'));
          return <details key={slide.id} style={{ border: '1px solid #E2E8F0', borderRadius: 8, padding: 12 }}>
            <summary style={{ fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>
              {index + 1}. {title}{slide.hidden ? ' · Hidden' : ''}
            </summary>
            <div style={{ display: 'grid', gap: 9, marginTop: 12, fontSize: 13 }}>
              <label>Slide type
                <select className="admin-input" value={slide.type}
                  onChange={(event) => {
                    const type = event.target.value;
                    update(slide.id, { type, action: type === 'default' ? undefined : type === 'image' ? 'browse' : 'product', position: 'default' });
                  }}>
                  {!!slide.defaultKey && <option value="default">Use default</option>}
                  <option value="image">Upload an image</option>
                  <option value="product">Feature a product</option>
                </select>
              </label>
              {slide.type === 'image' && <label>Artwork
                <input className="admin-input" type="file" accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={(event) => chooseImage(slide, event.target.files?.[0])} />
                {(slide.previewUrl || slide.imageUrl) && <span>Image selected</span>}
              </label>}
              {slide.type === 'product' && <label>Catalogue product
                <select className="admin-input" value={slide.productId || ''}
                  onChange={(event) => update(slide.id, { productId: event.target.value })}>
                  <option value="">Select a product</option>
                  {slide.productId && !catalogue.some((product) => String(product._id) === slide.productId) &&
                    <option value={slide.productId}>Previously selected product unavailable</option>}
                  {catalogue.map((product) => <option key={product._id} value={product._id}>{product.name}</option>)}
                </select>
              </label>}
              <label>Button
                <select className="admin-input" value={slide.action ?? ''}
                  onChange={(event) => update(slide.id, { action: event.target.value || undefined })}>
                  {slide.type === 'default' && <option value="">Original button</option>}
                  {actions.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                </select>
              </label>
              {slide.type === 'image' && slide.action !== 'none' && <label>Button position
                <select className="admin-input" value={slide.position || 'default'}
                  onChange={(event) => update(slide.id, { position: event.target.value })}>
                  <option value="default">Default</option><option value="lower">Lower</option>
                </select>
              </label>}
              <label><input type="checkbox" checked={Boolean(slide.hidden)}
                onChange={(event) => update(slide.id, { hidden: event.target.checked })} /> Hide slide</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button className="admin-btn admin-btn-secondary" type="button" disabled={!index}
                  onClick={() => move(index, -1)}>Move up</button>
                <button className="admin-btn admin-btn-secondary" type="button" disabled={index === slides.length - 1}
                  onClick={() => move(index, 1)}>Move down</button>
                {!!slide.defaultKey && <button className="admin-btn admin-btn-secondary" type="button" onClick={() => {
                  clearPreview(slide);
                  update(slide.id, { ...asDefault(slide.id, slide.defaultKey), action: undefined, productId: undefined,
                    imageUrl: undefined, file: undefined, previewUrl: undefined });
                }}>Reset slide</button>}
                <button className="admin-btn admin-btn-secondary" type="button" onClick={() => {
                  clearPreview(slide); setMessage(''); setSlides((current) => current.filter(({ id }) => id !== slide.id));
                }}>Remove slide</button>
              </div>
            </div>
          </details>;
        })}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="admin-btn admin-btn-secondary" type="button" disabled={slides.length >= MAX_SLIDES}
            onClick={() => {
              const id = `custom-${crypto.randomUUID()}`;
              setMessage('');
              setSlides((current) => [...current, { id, type: 'image', action: 'browse', position: 'default' }]);
            }}>Add slide</button>
          <span style={{ fontSize: 13 }}>{slides.length} of {MAX_SLIDES} slides</span>
        </div>
        <label style={{ display: 'grid', gap: 6, fontSize: 13 }}>Reason for change
          <textarea className="admin-input" required maxLength={500} rows={2} value={reason}
            onChange={(event) => setReason(event.target.value)} />
        </label>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="admin-btn admin-btn-primary" type="submit">{busy ? 'Saving…' : 'Save slideshow'}</button>
          <button className="admin-btn admin-btn-secondary" type="button" onClick={onCancel}>Close</button>
        </div>
      </fieldset>
      {error && <p role="alert" style={{ color: '#B91C1C' }}>{error}</p>}
      {message && <p role="status" style={{ color: '#047857' }}>{message}</p>}
    </form>
  );
}
