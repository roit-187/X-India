'use client';

import { useEffect, useRef, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { getPortfolioChatLinks, getWhatsAppMessage, launchAndroidPortfolioChat, portfolioPhoneDigits } from '@/lib/portfolioContact';
import { trackPortfolioEvent } from '@/lib/portfolioAnalytics';
import './PortfolioContactActions.css';

export function usePortfolioContact({ sellerSlug, sellerId, sellerName, playStoreUrl }) {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const cancelLaunch = useRef(null);
  const pending = useRef(false);
  useEffect(() => () => cancelLaunch.current?.(), []);

  const chat = (product) => {
    const productId = product?._id || product?.id;
    const source = new URLSearchParams(window.location.search).get('src');
    const links = getPortfolioChatLinks({ sellerId, sellerSlug, productId, source, playStoreUrl });
    if (!links) { setFeedback({ text: 'Chat is unavailable for this supplier.' }); return; }
    trackPortfolioEvent(sellerSlug, 'contact_click', productId ? { productId } : {});
    cancelLaunch.current?.();
    cancelLaunch.current = launchAndroidPortfolioChat(links);
    if (cancelLaunch.current) setFeedback(null);
    else setFeedback({ text: 'Get XIndia to chat with this supplier.', store: links.playStoreUrl });
  };

  const reveal = async (channel, product) => {
    if (!sellerSlug || pending.current) return;
    pending.current = true;
    setBusy(true);
    setFeedback(null);
    try {
      const response = await fetch(`/api/public/sellers/${encodeURIComponent(sellerSlug)}/reveal-contact`, { method: 'POST' });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error('Could not load contact details. Please try again.');
      const digits = portfolioPhoneDigits(data.contact?.[channel]);
      if (!digits) {
        setFeedback({
          text: channel === 'whatsapp'
            ? 'Supplier isn’t on WhatsApp. Chat through the official XIndia app!'
            : 'Supplier’s phone number is unavailable. Chat through the official XIndia app!',
          chat: true,
          product,
        });
        return;
      }
      const productId = product?._id || product?.id;
      trackPortfolioEvent(sellerSlug, 'contact_click', productId ? { productId } : {});
      if (channel === 'phone') window.location.assign(`tel:+${digits}`);
      else {
        const message = getWhatsAppMessage(sellerName, product, window.location.origin);
        window.location.assign(`https://wa.me/${digits}?text=${encodeURIComponent(message)}`);
      }
    } catch {
      setFeedback({ text: 'Could not load contact details. Please try again.' });
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  return { busy, feedback, chat, reveal, close: () => setFeedback(null) };
}

export function PortfolioContactFeedback({ contact }) {
  const dialog = useRef(null);
  const feedback = contact.feedback;
  useEffect(() => {
    const current = dialog.current;
    if (feedback && current && !current.open) current.showModal();
    else if (!feedback && current?.open) current.close();
  }, [feedback]);

  return <dialog ref={dialog} className="portfolio-contact-feedback" aria-labelledby="portfolio-contact-feedback-title"
    onCancel={contact.close}>
    {feedback && <>
      <h2 id="portfolio-contact-feedback-title">{feedback.text}</h2>
      {feedback.chat && <button type="button" className="public-product-primary" onClick={() => contact.chat(feedback.product)}>
        Chat in XIndia
      </button>}
      {feedback.store && <a className="public-choice-primary" href={feedback.store}>Open Play Store</a>}
      <button type="button" className="public-choice-secondary" onClick={contact.close}>Close</button>
    </>}
  </dialog>;
}

export default function PortfolioWhatsAppButton({ sellerSlug, sellerId, sellerName, product, playStoreUrl }) {
  const contact = usePortfolioContact({ sellerSlug, sellerId, sellerName, playStoreUrl });
  return <>
    <button type="button" className="public-product-primary portfolio-whatsapp-button" onClick={() => contact.reveal('whatsapp', product)} disabled={contact.busy}>
      <MessageCircle size={16} aria-hidden="true" /> WhatsApp
    </button>
    <PortfolioContactFeedback contact={contact} />
  </>;
}
