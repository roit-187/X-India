'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Copy, Flag, Heart, MessageSquare, Share2, X } from 'lucide-react';
import { usePlayStoreUrl } from '@/lib/usePlayStoreUrl';
import { trackPortfolioEvent } from '@/lib/portfolioAnalytics';

const endpoint = '/api/portfolio/seller-actions';

async function sellerAction(action, payload) {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...payload }),
  });
  const result = await response.json();
  if (!response.ok || !result.success) {
    const error = new Error(result.message || 'Please try again.');
    error.status = response.status;
    throw error;
  }
  return result;
}

function CloseDialog({ dialog }) {
  return <button type="button" className="portfolio-action-close" aria-label="Close" onClick={() => dialog.current?.close()}>
    <X size={20} aria-hidden="true" />
  </button>;
}

export function PortfolioHeaderActions({ sellerId, sellerName, slug }) {
  const dialog = useRef(null);
  const appTimer = useRef(null);
  const playStoreUrl = usePlayStoreUrl();
  const [mode, setMode] = useState('app');
  const [account, setAccount] = useState({ signedIn: false, saved: false });
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [phone, setPhone] = useState('');
  const [showSms, setShowSms] = useState(false);
  const [storeFallback, setStoreFallback] = useState(false);
  const [shareUrl, setShareUrl] = useState('');

  useEffect(() => {
    if (!sellerId) return undefined;
    const controller = new AbortController();
    fetch(endpoint + '?sellerId=' + encodeURIComponent(sellerId), { signal: controller.signal })
      .then((response) => response.json())
      .then((result) => { if (!controller.signal.aborted && result.success) setAccount(result); })
      .catch(() => {});
    return () => controller.abort();
  }, [sellerId]);

  useEffect(() => {
    function cancelFallback() {
      if (document.hidden) window.clearTimeout(appTimer.current);
    }
    document.addEventListener('visibilitychange', cancelFallback);
    return () => {
      document.removeEventListener('visibilitychange', cancelFallback);
      window.clearTimeout(appTimer.current);
    };
  }, []);

  function openMode(nextMode) {
    setMode(nextMode);
    setStatus('');
    setShowSms(false);
    setStoreFallback(false);
    if (!dialog.current?.open) dialog.current?.showModal();
  }

  async function save(wanted) {
    const result = await sellerAction('save', { sellerId, saved: wanted });
    setAccount({ signedIn: true, saved: result.saved });
    if (result.saved) {
      setMode('saved');
      setStatus('');
    }
  }

  async function handleHeart() {
    if (!account.signedIn) {
      openMode('app');
      return;
    }
    setBusy(true);
    setStatus('');
    try {
      await save(!account.saved);
      if (!account.saved) {
        if (!dialog.current?.open) dialog.current?.showModal();
      }
    } catch (error) {
      openMode(error.status === 401 ? 'app' : 'save-error');
      if (error.status === 401) setAccount({ signedIn: false, saved: false });
      else setStatus(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function sendCode(sms) {
    setBusy(true);
    setStatus('');
    try {
      const result = await sellerAction('request-code', { phone, sms });
      setShowSms(result.channel === 'FIREBASE');
      if (result.channel === 'FIREBASE') setStatus('Choose SMS here or continue in the XINDIA app.');
      else {
        setMode('code');
        setStatus(result.message || 'Verification code sent.');
      }
    } catch (error) {
      setStatus(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function completeSignIn(action, payload) {
    setBusy(true);
    setStatus('');
    try {
      const result = await sellerAction(action, { phone, ...payload });
      if (result.registrationRequired) {
        setMode('register');
        return;
      }
      setAccount({ signedIn: true, saved: false });
      setMode('save-error');
      await save(true);
    } catch (error) {
      setStatus(error.message);
    } finally {
      setBusy(false);
    }
  }

  function launchApp() {
    trackPortfolioEvent(slug, 'app_open');
    window.clearTimeout(appTimer.current);
    appTimer.current = window.setTimeout(() => {
      if (!document.hidden) setStoreFallback(true);
    }, 1400);
  }

  function share() {
    const url = new URL('/p/' + encodeURIComponent(slug), window.location.origin);
    if (new URLSearchParams(window.location.search).get('standard') === '1') url.searchParams.set('standard', '1');
    setShareUrl(url.toString());
    openMode('share');
  }

  const appParams = new URLSearchParams({ portfolioSlug: slug, portfolioSource: 'direct_share', contactIntent: '0' });
  const appUrl = 'xindia://seller/' + encodeURIComponent(sellerId) + '?' + appParams;
  const titles = {
    app: 'Get the XINDIA app', phone: 'Continue with phone', code: 'Enter your verification code',
    register: 'Create your XINDIA account', share: 'Share this portfolio', saved: 'Supplier saved', 'save-error': 'Save this supplier',
  };

  return (
    <div className="portfolio-seller-actions">
      {sellerId && <button type="button" aria-label={account.saved ? 'Remove saved supplier' : 'Save supplier'}
        aria-pressed={account.saved} onClick={handleHeart} disabled={busy}>
        <Heart size={22} aria-hidden="true" fill={account.saved ? 'currentColor' : 'none'} />
      </button>}
      <button type="button" aria-label="Share portfolio" onClick={share}><Share2 size={20} aria-hidden="true" /></button>
      <dialog ref={dialog} className="portfolio-action-dialog" aria-labelledby="portfolio-action-title"
        onClose={() => { window.clearTimeout(appTimer.current); }}
        onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
        <CloseDialog dialog={dialog} />
        <h2 id="portfolio-action-title">{titles[mode]}</h2>
        {mode === 'app' && <>
          <p>Open {sellerName} in the app to save this business and browse its catalogue.</p>
          <a className="portfolio-custom-requirement" href={appUrl} onClick={launchApp}>Open in XINDIA <ArrowUpRight size={16} aria-hidden="true" /></a>
          <button className="portfolio-action-secondary" type="button" onClick={() => openMode('phone')}>No thanks</button>
          {storeFallback && <p><a href={playStoreUrl} target="_blank" rel="noopener noreferrer">Get XINDIA on Google Play</a></p>}
        </>}
        {mode === 'phone' && <>
          <p>Save this supplier now and find it in the XINDIA app when you sign in with the same number.</p>
          <form onSubmit={(event) => { event.preventDefault(); void sendCode(false); }}>
            <label>Mobile number (+91)<input value={phone} onChange={(event) => { setPhone(event.target.value); setShowSms(false); }}
              type="tel" autoComplete="tel-national" inputMode="numeric" pattern="[6-9][0-9]{9}" maxLength={10} required /></label>
            {showSms
              ? <button className="portfolio-custom-requirement" type="button" disabled={busy} onClick={() => sendCode(true)}>Send via SMS</button>
              : <button className="portfolio-custom-requirement" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send code'}</button>}
          </form>
        </>}
        {mode === 'code' && <form onSubmit={(event) => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          void completeSignIn('verify-code', { code: fields.get('code') });
        }}>
          <label>Verification code<input name="code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required /></label>
          <button className="portfolio-custom-requirement" type="submit" disabled={busy}>{busy ? 'Verifying…' : 'Verify and save'}</button>
          <button type="button" className="portfolio-action-secondary" disabled={busy} onClick={() => openMode('phone')}>Change number or resend</button>
        </form>}
        {mode === 'register' && <form onSubmit={(event) => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          void completeSignIn('register', { name: fields.get('name'), email: fields.get('email'), accepted: fields.has('accept') });
        }}>
          <label>Your name<input name="name" autoComplete="name" maxLength={100} required /></label>
          <label>Email<input type="email" name="email" autoComplete="email" maxLength={254} required /></label>
          <label className="portfolio-action-consent"><input name="accept" type="checkbox" required />
            <span>I agree to the <a href="/terms" target="_blank" rel="noopener noreferrer">Terms</a> and <a href="/privacy-policy" target="_blank" rel="noopener noreferrer">Privacy Policy</a>.</span>
          </label>
          <button className="portfolio-custom-requirement" type="submit" disabled={busy}>{busy ? 'Creating account…' : 'Create account and save'}</button>
        </form>}
        {mode === 'share' && <>
          <button className="portfolio-action-secondary" type="button" onClick={async () => {
            try {
              await navigator.clipboard.writeText(shareUrl);
              setStatus('Portfolio link copied.');
            } catch {
              setStatus('Could not copy the link. You can still share on WhatsApp.');
            }
          }}><Copy size={16} aria-hidden="true" /> Copy link</button>
          <a className="portfolio-action-secondary" href={'https://wa.me/?text=' + encodeURIComponent(sellerName + ' ' + shareUrl)}
            target="_blank" rel="noopener noreferrer"><MessageSquare size={16} aria-hidden="true" /> Share on WhatsApp</a>
        </>}
        {mode === 'saved' && <p>You can find this business in Saved Suppliers when you sign in to the XINDIA app.</p>}
        {mode === 'save-error' && <button className="portfolio-custom-requirement" type="button" disabled={busy} onClick={handleHeart}>Try again</button>}
        {status && mode !== 'saved' && <p role="status">{status}</p>}
      </dialog>
    </div>
  );
}

export function PortfolioReportButton({ sellerId, sellerName }) {
  const dialog = useRef(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  if (!sellerId) return null;

  async function submit(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      await sellerAction('report', { sellerId, reason: fields.get('reason'), description: fields.get('description') });
      setSent(true);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button className="portfolio-report-button" type="button" onClick={() => dialog.current?.showModal()}>
        <Flag size={15} aria-hidden="true" /> Report this seller
      </button>
      <dialog ref={dialog} className="portfolio-action-dialog" aria-labelledby="portfolio-report-title"
        onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
        <CloseDialog dialog={dialog} />
        <h2 id="portfolio-report-title">Report this seller</h2>
        {sent ? <p role="status">Report sent to XINDIA for review.</p> : <form onSubmit={submit}>
          <p>Tell XINDIA what’s wrong with {sellerName}’s portfolio.</p>
          <label>Reason<select name="reason" defaultValue="" required>
            <option value="" disabled>Select a reason</option>
            <option value="spam">Spam or fraud</option>
            <option value="fake_details">False business details</option>
            <option value="harassment">Harassment or abusive content</option>
            <option value="copyright_issue">Copyright issue</option>
            <option value="other">Other</option>
          </select></label>
          <label>What happened?<textarea name="description" rows={3} maxLength={1500} /></label>
          <button className="portfolio-custom-requirement" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Submit report'}</button>
          {error && <p role="alert">{error}</p>}
        </form>}
      </dialog>
    </>
  );
}
