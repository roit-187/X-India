'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { Building2, Factory, FileCheck2, MapPin, Receipt, ShieldCheck } from 'lucide-react';
import { getPortfolioVerificationSignals } from '@/lib/portfolioTrust';

const steps = [
  [Building2, 'Seller onboarding', 'The seller submits business and contact details.'],
  [FileCheck2, 'KYC review', 'XINDIA reviews identity and business documents where applicable.'],
  [MapPin, 'Physical business verification', 'A site visit can confirm that the business operates at the listed address.'],
  [Receipt, 'GST check', 'XINDIA checks business GST registration where applicable.'],
  [Factory, 'On-site factory check', 'A factory visit can include checks of facilities and listed equipment.'],
];

export default function PortfolioTrustSection({ seller }) {
  const checks = getPortfolioVerificationSignals(seller);
  const certifications = Array.isArray(seller?.certifications)
    ? [...new Set(seller.certifications.filter((value) => typeof value === 'string').map((value) => value.trim()).filter(Boolean))]
    : [];
  const reduceMotion = useReducedMotion();

  return (
    <section id="trust" className="portfolio-section" aria-labelledby="portfolio-trust-heading">
      <div className="portfolio-container">
        <div className="portfolio-verification-card">
          <div className="portfolio-verification-heading">
            <ShieldCheck size={27} aria-hidden="true" />
            <h2 id="portfolio-trust-heading" className="portfolio-section-title">Trust &amp; verification</h2>
          </div>
          {checks.length > 0 && <ul className="portfolio-recorded-checks" aria-label="Recorded seller verification">
            {checks.map(({ id, title, icon: Icon }) => <li key={id}><Icon size={16} aria-hidden="true" /> {title}</li>)}
          </ul>}
          <h3>How XINDIA verifies sellers</h3>
          <p>The checks required can vary by seller.</p>
          <ol className="portfolio-verification-steps">
            {steps.map(([Icon, title, description], index) => (
              <motion.li key={title}
                initial={reduceMotion ? false : { opacity: 0.65, y: 8 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.35 }}
                transition={{ duration: reduceMotion ? 0 : 0.27, delay: reduceMotion ? 0 : index * 0.035 }}>
                <span><Icon size={20} strokeWidth={1.8} aria-hidden="true" /></span>
                <div><strong>{title}</strong><p>{description}</p></div>
              </motion.li>
            ))}
          </ol>
          {certifications.length > 0 && <>
            <h3>Certifications</h3>
            <div className="portfolio-tag-cloud">
              {certifications.map((certification) => <span className="portfolio-tag-chip" key={certification}>{certification}</span>)}
            </div>
          </>}
        </div>
      </div>
    </section>
  );
}
