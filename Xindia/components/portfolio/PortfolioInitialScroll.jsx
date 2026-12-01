'use client';

import { useEffect } from 'react';

export default function PortfolioInitialScroll() {
  useEffect(() => {
    // Keep QR catalogue links and explicit Products links aligned with the sticky tabs.
    const requestedSection = window.location.hash.slice(1);
    const fromQr = new URLSearchParams(window.location.search).get('src') === 'qr';
    const mobile = window.matchMedia('(max-width: 767px)').matches;
    if (requestedSection !== 'products' && (requestedSection || (!fromQr && !mobile))) return undefined;
    if (!requestedSection && performance.getEntriesByType('navigation')[0]?.type === 'back_forward') return undefined;

    let secondFrame = 0;
    const firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => {
        if (window.location.hash && window.location.hash !== '#products') return;
        const products = document.getElementById('products');
        if (!products) return;
        const navHeight = document.querySelector('.portfolio-sticky-dock')?.getBoundingClientRect().height || 0;
        const top = products.getBoundingClientRect().top + window.scrollY - navHeight - 8;
        const root = document.documentElement;
        const previousScrollBehavior = root.style.scrollBehavior;
        root.style.scrollBehavior = 'auto';
        window.scrollTo({ top: Math.max(0, top), behavior: 'auto' });
        root.style.scrollBehavior = previousScrollBehavior;
      });
    });

    return () => {
      window.cancelAnimationFrame(firstFrame);
      if (secondFrame) window.cancelAnimationFrame(secondFrame);
    };
  }, []);

  return null;
}
