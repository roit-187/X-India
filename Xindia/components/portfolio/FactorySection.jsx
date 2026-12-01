'use client';

import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Factory,
  Cpu,
  Users,
  Layers,
  Globe2,
  Building,
  Maximize2,
  Images,
  X,
  Video,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import YouTubePlayer from '@/components/common/YouTubePlayer';
import { isValidYouTubeUrl } from '@/lib/youtube';
import { resolveImageUrl } from '@/lib/image';
import PortfolioImage from './PortfolioImage';

function getFactorySpecs(seller) {
  const cleanExport = seller.exportPercentage
    ? `${String(seller.exportPercentage).replace(/%+$/, '')}%`
    : '';
  return [
    [Factory, 'Facility size', seller.factorySize],
    [Cpu, 'Industrial machines', seller.machinesCount > 0 ? seller.machinesCount : null],
    [Users, 'Employees', seller.employeesCount > 0 ? seller.employeesCount : null],
    [Layers, 'Monthly capacity', seller.monthlyCapacity],
    [Globe2, 'Export share', cleanExport],
  ].filter(([, , value]) => Boolean(value));

}

export function getFactoryPhotos(seller) {
  const rawPhotos = [seller.manufacturingPlants, seller.factoryPhotos, seller.gallery]
    .find((items) => Array.isArray(items) && items.length) || [];
  return rawPhotos.map((photo) => resolveImageUrl(photo)).filter(Boolean);
}

export function hasFactorySpecsOrTour(seller) {
  return getFactorySpecs(seller).length > 0 || isValidYouTubeUrl(seller.factoryVideo);
}

export function FactoryProfileDetails({ seller, byPhotos = false }) {
  const factories = !byPhotos && Array.isArray(seller.factories) ? seller.factories : [];
  const aboutFactory = byPhotos ? '' : seller.aboutFactory;
  const specs = byPhotos ? getFactorySpecs(seller) : [];
  const url = byPhotos ? seller.factoryVideo : seller.introVideo;
  const title = byPhotos ? 'Watch factory tour' : 'Watch company introduction';
  const showVideo = isValidYouTubeUrl(url) && (byPhotos || seller.introVideo !== seller.factoryVideo);
  if (specs.length === 0 && !showVideo && !aboutFactory && !factories.length) return null;

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] },
    },
  };

  return (
    <div className="portfolio-company-factory">
      {specs.length > 0 && <>
        <h3 className="portfolio-card-heading">Factory specs</h3>
        <motion.dl className="portfolio-stats-grid" initial="hidden" whileInView="visible"
          viewport={{ once: true, margin: '-35px' }} variants={{ visible: { transition: { staggerChildren: 0.06 } } }}>
          {specs.map(([Icon, label, value]) => (
            <motion.div key={label} variants={itemVariants} className="portfolio-stat-card">
              <div className="portfolio-stat-icon-wrap" aria-hidden="true"><Icon size={19} /></div>
              <div><dt className="portfolio-stat-label">{label}</dt><dd className="portfolio-stat-value">{value}</dd></div>
            </motion.div>
          ))}
        </motion.dl>
      </>}
      {showVideo && (
        <div className="portfolio-factory-video-card">
          <div className="portfolio-compact-video-header">
            <Video size={15} aria-hidden="true" /> <span>{title}</span>
          </div>
          <div className="portfolio-compact-player-body">
            <YouTubePlayer videoUrl={url} title={title} showThumbnailFirst />
          </div>
        </div>
      )}

        {/* ─── 3. Machinery Story & Process Capabilities ─────────────────────── */}
        {aboutFactory && (
          <motion.div
            className="portfolio-about-container"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: '-50px' }}
            variants={itemVariants}
          >
            <div className="portfolio-about-card">
              <h3 className="portfolio-card-heading">Manufacturing Line & Process Overview</h3>
              <p className="portfolio-prose">{aboutFactory}</p>
            </div>
          </motion.div>
        )}

        {/* ─── 3. Multiple Plant Units Breakdown (if present) ───────────────── */}
        {factories.length > 0 && (
          <div className="portfolio-factories-grid">
            {factories.map((fac, idx) => (
              <div key={idx} className="portfolio-factory-unit-card">
                <div className="portfolio-factory-unit-header">
                  <Building size={18} color="var(--p-primary)" />
                  <div>
                    <h4 className="portfolio-factory-unit-name">{fac.name || `Plant Unit ${idx + 1}`}</h4>
                    {fac.location && <div className="portfolio-factory-unit-loc">{fac.location}</div>}
                  </div>
                </div>
                {fac.size && <div className="portfolio-factory-unit-detail">Floor Space: {fac.size}</div>}
                {fac.capacity && <div className="portfolio-factory-unit-detail">Production Capacity: {fac.capacity}</div>}
              </div>
            ))}
          </div>
        )}

    </div>
  );
}

export default function FactorySection({ seller }) {
  const [activePhoto, setActivePhoto] = useState(null);
  const viewer = useRef(null);
  const photos = getFactoryPhotos(seller);
  if (!photos.length && !hasFactorySpecsOrTour(seller)) return null;

  function openPhoto(index) {
    setActivePhoto(index);
    viewer.current?.showModal();
  }

  function movePhoto(offset) {
    setActivePhoto((index) => (index + offset + photos.length) % photos.length);
  }

  return (
    <section id="factory" className="portfolio-section">
      <div className="portfolio-container">
        {photos.length > 0 && <div className="portfolio-factory-photos">
          <div className="portfolio-factory-photos-heading">
            <div><h2 className="portfolio-section-title">Factory photos</h2>
              <p>Seller-provided · {photos.length} {photos.length === 1 ? 'photo' : 'photos'}</p></div>
            {photos.length > 1 && <button type="button" onClick={() => openPhoto(0)}>
              <Images size={16} aria-hidden="true" /> View all
            </button>}
          </div>
          <button type="button" className="portfolio-factory-photo-lead" onClick={() => openPhoto(0)} aria-label="Enlarge factory photo 1">
            <PortfolioImage src={photos[0]} loading="lazy" alt="" showPlaceholderText={false} />
            <span><Maximize2 size={17} aria-hidden="true" /></span>
          </button>
          {photos.length > 1 && <div className="portfolio-factory-photo-thumbs">
            {photos.slice(1, 3).map((photo, index) => (
              <button key={index} type="button" onClick={() => openPhoto(index + 1)}
                aria-label={index === 1 && photos.length > 3 ? 'Browse more factory photos' : 'Enlarge factory photo ' + (index + 2)}>
                <PortfolioImage src={photo} loading="lazy" alt="" showPlaceholderText={false} />
                {index === 1 && photos.length > 3 && <span>+{photos.length - 3}</span>}
              </button>
            ))}
          </div>}
        </div>}
        {photos.length === 0 && <h2 className="portfolio-section-title">Factory</h2>}
        <FactoryProfileDetails seller={seller} byPhotos />
      </div>

      {photos.length > 0 && <dialog ref={viewer} className="portfolio-factory-viewer" aria-label="Factory photos"
        onClose={() => setActivePhoto(null)}
        onClick={(event) => { if (event.target === event.currentTarget) viewer.current?.close(); }}
        onKeyDown={({ key }) => {
          if (photos.length > 1 && ['ArrowLeft', 'ArrowRight'].includes(key)) movePhoto(key === 'ArrowLeft' ? -1 : 1);
        }}>
        {activePhoto !== null && <>
          <button type="button" className="product-lightbox-close" onClick={() => viewer.current?.close()} aria-label="Close photo">
            <X size={22} />
          </button>
          <PortfolioImage src={photos[activePhoto]} alt={'Factory photo ' + (activePhoto + 1)} />
          {photos.length > 1 && <div className="portfolio-factory-viewer-controls">
            <button type="button" aria-label="Previous photo" onClick={() => movePhoto(-1)}><ChevronLeft size={22} /></button>
            <span aria-live="polite">{activePhoto + 1} / {photos.length}</span>
            <button type="button" aria-label="Next photo" onClick={() => movePhoto(1)}><ChevronRight size={22} /></button>
          </div>}
        </>}
      </dialog>}
    </section>
  );
}
