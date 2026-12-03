'use client';

import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  PhoneCall,
  Mail,
  Globe,
  FileCheck,
  ShieldCheck,
  Send,
  Building2,
  User,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Lock,
} from 'lucide-react';
import { getPlayStoreUrl, getPortfolioBannerVisit, trackPortfolioEvent } from '@/lib/portfolioAnalytics';
import PortfolioProductAppActions from './PortfolioProductAppActions';
import { getPortfolioChatLinks } from '@/lib/portfolioContact';

export default function ContactRFQSection({ seller, supportEmail, supportPhone }) {
  const [buyerName, setBuyerName] = useState('');
  const [buyerCompany, setBuyerCompany] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [buyerEmail, setBuyerEmail] = useState('');
  const [productReq, setProductReq] = useState('');
  const [productId, setProductId] = useState(null);
  const [orderQty, setOrderQty] = useState('');
  const [timeline, setTimeline] = useState('Within 1-2 Weeks');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [confirmation, setConfirmation] = useState(null);
  const [honeypot, setHoneypot] = useState('');
  const [fanOut, setFanOut] = useState(false);
  const [playStoreUrl, setPlayStoreUrl] = useState('');

  useEffect(() => {
    let active = true;
    getPlayStoreUrl({ slug: seller.slug }).then((url) => {
      if (active) setPlayStoreUrl(url);
    });
    return () => { active = false; };
  }, [seller.slug]);

  useEffect(() => {
    const handleRequirementPrefill = (event) => {
      const requirement = typeof event.detail?.requirement === 'string'
        ? event.detail.requirement.trim()
        : '';
      if (requirement) {
        setProductReq(requirement.slice(0, 2000));
      } else if (event.detail?.productId === null && productId) {
        setProductReq('');
      }
      setConfirmation(null);
      setProductId(event.detail?.productId || null);
    };
    window.addEventListener('xindia:portfolio-rfq-prefill', handleRequirementPrefill);
    return () => window.removeEventListener('xindia:portfolio-rfq-prefill', handleRequirementPrefill);
  }, [productId]);

  const source = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('src') || 'unknown' : 'unknown';
  const chatLinks = getPortfolioChatLinks({
    sellerId: seller._id || seller.id, sellerSlug: seller.slug, source, playStoreUrl,
  });

  const websiteUrl = seller.contact?.website || (seller.website ? seller.website : null);
  const formattedWebsite = websiteUrl && !websiteUrl.startsWith('http') ? `https://${websiteUrl}` : websiteUrl;
  const dialableSupportPhone = typeof supportPhone === 'string' ? supportPhone.replace(/[^\d+]/g, '') : '';
  // [Finding 13] Allowlist check: only render the link if the URL uses http/https
  // with a valid hostname. Blocks javascript: URIs and other dangerous schemes.
  const isSafeWebsite = formattedWebsite &&
    /^https?:\/\/[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.[a-zA-Z]{2,}/.test(formattedWebsite);
  const handleSendRFQ = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    if (!buyerName.trim() || !productReq.trim()) {
      setErrorMessage('Please fill in your name and product requirement.');
      return;
    }

    const cleanInputPhone = buyerPhone.replace(/\D/g, '');
    const validDigits = cleanInputPhone.length === 12 && cleanInputPhone.startsWith('91')
      ? cleanInputPhone.slice(2)
      : (cleanInputPhone.length === 11 && cleanInputPhone.startsWith('0') ? cleanInputPhone.slice(1) : cleanInputPhone);

    if (validDigits.length !== 10) {
      setErrorMessage('Please enter a valid 10-digit mobile number so the factory can reach you.');
      return;
    }

    setSubmitting(true);
    trackPortfolioEvent(seller.slug, 'rfq_start');

    try {
      const res = await fetch('/api/public/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          buyerName: buyerName.trim(),
          buyerPhone: `+91${validDigits}`,
          buyerEmail: buyerEmail.trim() || undefined,
          buyerCompany: buyerCompany.trim() || undefined,
          productRequirement: productReq.trim(),
          productId: productId || undefined,
          orderQty: orderQty.trim() || undefined,
          timeline,
          slug: seller.slug,
          company_fax: honeypot || undefined,
          fanOut,
          bannerVisitId: getPortfolioBannerVisit(seller.slug),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to submit inquiry to manufacturer.');
      }

      setConfirmation({
        referenceNumber: data.referenceNumber,
        fanOut,
      });

      setFanOut(false);

      setBuyerName('');
      setBuyerCompany('');
      setBuyerPhone('');
      setBuyerEmail('');
      setProductReq('');
      setProductId(null);
      setOrderQty('');
    } catch (err) {
      setErrorMessage(err.message || 'Network error submitting RFQ. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] },
    },
  };

  return (
    <section id="contact" className="portfolio-section">
      <div className="portfolio-container">
        {/* Section Header */}
        <div className="portfolio-section-header">
          <div>
            <h2 className="portfolio-section-title">Send custom requirement</h2>
            <p className="portfolio-section-desc">
              Tell {seller.name} what you need and how to reach you.
            </p>

          </div>
        </div>

        {/* ─── Main 2-Column Contact & RFQ Grid ───────────────────────────────── */}
        <PortfolioProductAppActions appUrl={chatLinks?.appUrl} playStoreUrl={chatLinks?.playStoreUrl} sellerSlug={seller.slug} listenForContact inlineForm showChatButton={false}>
        <motion.div
          className="portfolio-contact-split-grid"
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-50px' }}
          variants={itemVariants}
        >
          {/* Left Column: Direct B2B RFQ Form */}
          <div className="portfolio-rfq-card">
            <div className="portfolio-rfq-head">
              <div className="portfolio-rfq-head-icon">
                <Sparkles size={18} color="var(--p-primary)" />
              </div>
              <div>
                <h3 className="portfolio-rfq-title">Your requirements</h3>
                <p className="portfolio-rfq-desc">Share your requirements with {seller.name} through XINDIA.</p>
              </div>
            </div>

            {confirmation ? (
              <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: 18, padding: 28, textAlign: 'center' }}>
                <div style={{ display: 'inline-flex', padding: 12, background: '#DCFCE7', borderRadius: '50%', color: '#16A34A', marginBottom: 14 }}>
                  <CheckCircle2 size={36} />
                </div>
                <h4 style={{ margin: '0 0 8px', fontSize: 20, fontWeight: 800, color: '#14532D' }}>
                  RFQ Dispatched to Manufacturer Desk!
                </h4>
                <p style={{ margin: '0 0 16px', fontSize: 14, color: '#166534', lineHeight: 1.5 }}>
                  Your requirement has been submitted to {seller.name} through XINDIA.
                  {confirmation.fanOut && ' A request for additional competitive quotes has also been submitted.'}
                </p>
                <div style={{ display: 'inline-block', background: '#fff', border: '1px solid #86EFAC', borderRadius: 8, padding: '8px 18px', fontSize: 13, fontWeight: 800, color: '#15803D', marginBottom: 18 }}>
                  Reference: {confirmation.referenceNumber}
                </div>
                <div>
                  <button
                    type="button"
                    onClick={() => setConfirmation(null)}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: '#4B5563',
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: 'pointer',
                      textDecoration: 'underline',
                      marginTop: 8,
                    }}
                  >
                    Submit Another Inquiry
                  </button>
                </div>
              </div>
            ) : (
              <form id="portfolio-rfq-form" onSubmit={handleSendRFQ} className="portfolio-rfq-form">
                {/* Honeypot field for bot protection */}
                <input
                  type="text"
                  name="company_fax"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                  style={{ display: 'none' }}
                  tabIndex="-1"
                  autoComplete="off"
                />

                {errorMessage && (
                  <div className="portfolio-form-alert error" style={{ marginBottom: 14 }}>
                    <AlertCircle size={16} /> {errorMessage}
                  </div>
                )}

                <div className="portfolio-rfq-row-2">
                  <div className="portfolio-form-group">
                    <label className="portfolio-form-label">
                      <User size={12} style={{ display: 'inline', marginRight: 4 }} />
                      Your Name <span className="portfolio-required">*</span>
                    </label>
                    <input
                      className="portfolio-form-input"
                      value={buyerName}
                      onChange={(e) => setBuyerName(e.target.value)}
                      placeholder="e.g. Rahul Sharma"
                      required
                    />
                  </div>

                  <div className="portfolio-form-group">
                    <label className="portfolio-form-label">
                      <Building2 size={12} style={{ display: 'inline', marginRight: 4 }} />
                      Company / Brand
                    </label>
                    <input
                      className="portfolio-form-input"
                      value={buyerCompany}
                      onChange={(e) => setBuyerCompany(e.target.value)}
                      placeholder="e.g. Apex Lifestyle Brands"
                    />
                  </div>
                </div>

                <div className="portfolio-rfq-row-2">
                  <div className="portfolio-form-group">
                    <label className="portfolio-form-label">
                      <PhoneCall size={12} style={{ display: 'inline', marginRight: 4 }} />
                      WhatsApp / Phone <span className="portfolio-required">*</span>
                    </label>
                    <input
                      className="portfolio-form-input"
                      value={buyerPhone}
                      onChange={(e) => setBuyerPhone(e.target.value)}
                      placeholder="10-digit mobile number"
                      required
                    />
                  </div>

                  <div className="portfolio-form-group">
                    <label className="portfolio-form-label">
                      <Mail size={12} style={{ display: 'inline', marginRight: 4 }} />
                      Email Address
                    </label>
                    <input
                      className="portfolio-form-input"
                      type="email"
                      value={buyerEmail}
                      onChange={(e) => setBuyerEmail(e.target.value)}
                      placeholder="buyer@company.com"
                    />
                  </div>
                </div>

                <div className="portfolio-form-group">
                  <label className="portfolio-form-label">
                    Product Requirement / Specifications <span className="portfolio-required">*</span>
                  </label>
                  <textarea
                    className="portfolio-form-textarea"
                    rows={3}
                    value={productReq}
                    onChange={(e) => setProductReq(e.target.value)}
                    placeholder="Describe your target product, custom dimensions, color preferences, material grades, or logo branding..."
                    required
                  />
                </div>

                <div className="portfolio-rfq-row-2">
                  <div className="portfolio-form-group">
                    <label className="portfolio-form-label">Target Quantity / Units</label>
                    <input
                      className="portfolio-form-input"
                      value={orderQty}
                      onChange={(e) => setOrderQty(e.target.value)}
                      placeholder="e.g. 500 pcs, 1000 units"
                    />
                  </div>

                  <div className="portfolio-form-group">
                    <label className="portfolio-form-label">Required Delivery Timeline</label>
                    <select
                      className="portfolio-form-input"
                      value={timeline}
                      onChange={(e) => setTimeline(e.target.value)}
                    >
                      <option value="Urgent (Within 7 Days)">Urgent (Within 7 Days)</option>
                      <option value="Within 1-2 Weeks">Within 1-2 Weeks</option>
                      <option value="Within 1 Month">Within 1 Month</option>
                      <option value="Long Term Annual Contract">Long Term Annual Contract</option>
                    </select>
                  </div>
                </div>

                <label
                  className="portfolio-rfq-fanout-label"
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 8,
                    cursor: 'pointer',
                    margin: '8px 0 16px',
                    fontSize: 13,
                    color: '#334155',
                    lineHeight: 1.4,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={fanOut}
                    onChange={(e) => setFanOut(e.target.checked)}
                    style={{ marginTop: 2, accentColor: '#059669', cursor: 'pointer' }}
                  />
                  <span>Also receive competitive quotes from up to 3 other verified factories in this category</span>
                </label>

                <button type="submit" disabled={submitting} className="portfolio-rfq-submit-btn">
                  <Send size={15} />
                  <span>{submitting ? 'Sending…' : 'Send requirement'}</span>
                </button>

                <div className="portfolio-rfq-guarantee">
                  <Lock size={12} color="#10B981" />
                  <span>Your inquiry is submitted to XINDIA for this seller.</span>
                </div>
              </form>
            )}
          </div>

          {/* Right Column: XINDIA Support & Seller Credentials */}
          <div className="portfolio-desk-column">
            <section className="portfolio-rfq-card" aria-labelledby="portfolio-xindia-support">
              <div className="portfolio-rfq-head">
                <div>
                  <h3 id="portfolio-xindia-support" className="portfolio-rfq-title">Contact XINDIA</h3>
                  <p className="portfolio-rfq-desc">XINDIA hosts this seller’s portfolio. Contact us for help using the platform or reporting a problem with this listing. Use the inquiry form to ask the seller about products, pricing, or orders.</p>
                </div>
              </div>
              <div className="portfolio-channels-list">
                <a href={`mailto:${supportEmail}`} className="portfolio-channel-card">
                  <Mail size={17} aria-hidden="true" />
                  <span className="portfolio-channel-val">{supportEmail}</span>
                </a>
                {/^[+]?\d+$/.test(dialableSupportPhone) && <a href={`tel:${dialableSupportPhone}`} className="portfolio-channel-card">
                  <PhoneCall size={17} aria-hidden="true" />
                  <span className="portfolio-channel-val">{supportPhone}</span>
                </a>}
              </div>
            </section>

            <div className="portfolio-channels-list">
              {isSafeWebsite && (
                <a
                  href={formattedWebsite}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="portfolio-channel-card"
                >
                  <div className="portfolio-channel-icon" style={{ background: '#F1F5F9', color: '#475569' }}>
                    <Globe size={18} />
                  </div>
                  <div>
                    <div className="portfolio-channel-label">Official Website</div>
                    <div className="portfolio-channel-val">{websiteUrl}</div>
                  </div>
                  <span className="portfolio-channel-btn-text">Visit Web</span>
                </a>
              )}


            </div>

            {/* GSTIN & Compliance Verification Badge Box */}
            {seller.gstVerified && (
              <div className="portfolio-gst-trust-card">
                <FileCheck size={20} color="#10B981" />
                <div>
                  <div className="portfolio-gst-title">GST Verified</div>
                  <div className="portfolio-gst-num portfolio-mono">GST registration verified</div>
                </div>
                <span className="portfolio-verified-badge" style={{ marginLeft: 'auto' }}>
                  <ShieldCheck size={12} /> Active
                </span>
              </div>
            )}
          </div>
        </motion.div>
        </PortfolioProductAppActions>
      </div>
    </section>
  );
}
