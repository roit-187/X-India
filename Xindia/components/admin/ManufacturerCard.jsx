'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import Badge from './Badge';
import Toggle from './Toggle';

export default function ManufacturerCard({
  manufacturer,
  canManageSellers = false,
  canEdit = false,
  onToggleActive,
  onOpenBlockModal,
  onUnblock,
  onInspect,
  onQuickEdit,
}) {
  const [canAssist, setCanAssist] = useState(false);
  useEffect(() => {
    if (!window.ReactNativeWebView) return;
    try {
      const profile = JSON.parse(localStorage.getItem('admin_profile') || '{}');
      setCanAssist(profile.canAssist === true);
    } catch {
      setCanAssist(false);
    }
  }, []);

  const planVariant = manufacturer.planStatus === 'active' ? 'active'
    : manufacturer.planStatus === 'grace' ? 'grace'
    : manufacturer.planStatus === 'expired' ? 'expired'
    : 'none';

  const isBlocked = manufacturer.blockedUntil && new Date(manufacturer.blockedUntil) > new Date();
  const isDeactivated = manufacturer.isActive === false;

  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  return (
    <div className="admin-card" style={isDeactivated ? { borderLeft: '4px solid #EF4444' } : {}}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <h3
            style={{ margin: 0, cursor: onInspect ? 'pointer' : 'default', color: '#2563EB', wordBreak: 'break-word' }}
            onClick={() => onInspect && onInspect(manufacturer._id)}
          >
            {manufacturer.name} ↗
          </h3>
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end', flexShrink: 0, maxWidth: '100%' }}>
          <Link
            href={`/staff/add-user?edit=${manufacturer._id}`}
            className="admin-btn admin-btn-secondary"
            style={{ padding: '4px 8px', fontSize: 11, textDecoration: 'none' }}
            title="Full 360° Onboarding Edit"
          >
            Full Edit
          </Link>
          {canAssist && <Link className="admin-btn admin-btn-primary" href={`/admin/mobile?seller=${manufacturer._id}`}>
            Assist Seller
          </Link>}
          {onQuickEdit && canEdit && (
            <button
              className="admin-btn admin-btn-secondary"
              style={{ padding: '4px 8px', fontSize: 11 }}
              onClick={() => onQuickEdit(manufacturer)}
              title="Quick edit contact & profile details"
            >
              Quick Edit
            </button>
          )}
          {onInspect && (
            <button
              className="admin-btn admin-btn-secondary"
              style={{ padding: '4px 8px', fontSize: 11 }}
              onClick={() => onInspect(manufacturer._id)}
            >
              Inspect 360°
            </button>
          )}
          {canManageSellers && (
            <>
              {manufacturer.isBlacklisted || isBlocked ? (
                <button className="admin-btn admin-btn-secondary" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => onUnblock(manufacturer._id)}>Unblock</button>
              ) : (
                <button className="admin-btn admin-btn-danger" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => onOpenBlockModal(manufacturer)}>Block</button>
              )}
              <Link
                href={`/admin/spotlights?promoteType=Manufacturer&promoteId=${manufacturer._id}`}
                className="admin-btn admin-btn-secondary"
                style={{ padding: '4px 8px', fontSize: 12, color: '#E8581C', textDecoration: 'none', background: '#FFF7ED', borderColor: '#FFEDD5' }}
                title="Spotlight / Banner Boost"
              >
                ⚡ Spotlight
              </Link>
              <div style={{ flexShrink: 0 }}>
                <Toggle checked={manufacturer.isActive} onChange={(next) => onToggleActive(manufacturer._id, next)} />
              </div>
            </>
          )}
        </div>
      </div>

      {/* Complete status indicators visible to both staff and admins */}
      <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
        {isDeactivated && <Badge label="Deactivated" variant="deactivated" />}
        {manufacturer.isBlacklisted && <Badge label="Blacklisted" variant="blacklisted" />}
        {isBlocked && !manufacturer.isBlacklisted && (
          <Badge label={`Blocked until ${formatDate(manufacturer.blockedUntil)}`} variant="blocked" />
        )}
        {!isDeactivated && !manufacturer.isBlacklisted && !isBlocked && (
          <Badge label="Active" variant="active" />
        )}
        <Badge label={manufacturer.planStatus} variant={planVariant} />
        {manufacturer.verified && <Badge label="Verified" variant="verified" />}
        <Badge label={manufacturer.portfolioStatus} variant={manufacturer.portfolioStatus} />
      </div>

      <div style={{ marginTop: 8, fontSize: 13, color: 'var(--adm-text-med)' }}>
        {manufacturer.productCount} products &middot; {manufacturer.rating?.toFixed(1) || '0.0'} ★ ({manufacturer.reviewCount || 0})
      </div>
      <div style={{ fontSize: 13, color: 'var(--adm-text-light)', marginTop: 4 }}>{manufacturer.address}</div>

      {/* Issue #23: Staff Attribution Badge */}
      <div style={{ marginTop: 8 }}>
        {manufacturer.onboardedBy?.staffName ? (
          <span style={{
            display: 'inline-flex', alignItems: 'center', gap: 4,
            fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 10,
            background: '#EDE9FE', color: '#7C3AED',
          }}>
            👤 Onboarded by: {manufacturer.onboardedBy.staffName}
            {manufacturer.onboardedBy.employeeId && ` (${manufacturer.onboardedBy.employeeId})`}
          </span>
        ) : (
          <span style={{
            display: 'inline-flex', alignItems: 'center', gap: 4,
            fontSize: 11, fontWeight: 500, padding: '2px 8px', borderRadius: 10,
            background: '#F1F5F9', color: '#94A3B8',
          }}>
            🌐 Self-Registered
          </span>
        )}
      </div>
    </div>
  );
}
