'use client';

import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { loadDraft, removeDraft, saveDraft } from './localDraft';
import styles from './mobile.module.css';

const emptyDraft = {
  name: '', description: '', category: '', subCategory: '', customCategoryLabel: '', customSubCategory: '',
  brandName: '', modelNumber: '', sku: '', price: '', moq: '', unit: '', deliveryTime: '',
  specifications: [], tags: [], crop: '',
};
const sendNative = (message) => window.ReactNativeWebView?.postMessage(JSON.stringify(message));
const api = (path, options) => request('/api/admin/mobile' + path, options);
const json = (method, body) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

async function request(path, options) {
  const response = await fetch(path, { ...options, cache: 'no-store' });
  const data = await response.json();
  if (!response.ok || !data.success) {
    throw Object.assign(new Error(data.message || 'This request could not be completed.'), { status: response.status });
  }
  return data;
}

async function readCrop(file) {
  if (!file || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
    throw new Error('Choose a JPEG, PNG, or WebP product crop under 5 MB.');
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('The crop could not be opened.'));
    reader.readAsDataURL(file);
  });
}

async function productDraft(staff, active, id) {
  if (!id) return { product: null, draft: { ...emptyDraft, ...await loadDraft(staff, active.seller.id) } };
  const { product } = await api(`/assist/products/${id}`);
  const existing = { ...emptyDraft };
  for (const key of Object.keys(existing)) {
    if (key !== 'crop' && product[key] != null) existing[key] = Array.isArray(existing[key])
      ? product[key] : String(product[key]);
  }
  existing.category = product.categoryId?.slug || '';
  const category = active.categories.find((entry) => entry.slug === existing.category);
  if (existing.subCategory && !category?.children.some((child) => child.slug === existing.subCategory)) {
    existing.customSubCategory = existing.subCategory;
    existing.subCategory = 'other';
  }
  return {
    product,
    draft: { ...existing, ...await loadDraft(staff, `${active.seller.id}:product:${id}`) },
  };
}

async function lastProductDraft(staff, active) {
  const workspaceKey = `${active.seller.id}:workspace`;
  const workspace = await loadDraft(staff, workspaceKey);
  try { return await productDraft(staff, active, workspace?.productId); }
  catch (err) {
    if (!workspace?.productId || err.status !== 404) throw err;
    await removeDraft(staff, workspaceKey);
    return productDraft(staff, active, null);
  }
}

function Input({ label, ...props }) {
  return <label>{label}<input {...props} /></label>;
}

export default function AdminMobilePage() {
  const [profile, setProfile] = useState(null);
  const [assist, setAssist] = useState(null);
  const [target, setTarget] = useState('');
  const [draft, setDraft] = useState(null);
  const [stage, setStage] = useState('password');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [emailCode, setEmailCode] = useState('');
  const [code, setCode] = useState('');
  const [setupKey, setSetupKey] = useState('');
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [preview, setPreview] = useState(false);
  const [products, setProducts] = useState(null);
  const [product, setProduct] = useState(null);
  const writes = useRef(Promise.resolve());
  const clientReady = useRef(false);

  const initialize = useCallback(async (sellerTarget) => {
    let state;
    try { state = await api('/session'); }
    catch (err) {
      if (err.status !== 401) throw err;
      await request('/api/auth/admin-resume', { method: 'POST' });
      state = await api('/session');
    }
    setProfile(state.profile);
    localStorage.setItem('admin_profile', JSON.stringify(state.profile));
    if (state.assisting && !sellerTarget) {
      try {
        const active = await api('/assist');
        setAssist(active);
        const restored = await lastProductDraft(state.profile.id, active);
        setProduct(restored.product);
        setDraft(restored.draft);
      } catch (err) {
        setError(err.message);
      }
    }
    sendNative({ type: 'admin-session', profile: state.profile, assisting: Boolean(sellerTarget || state.assisting) });
  }, []);

  useEffect(() => {
    if (clientReady.current) return;
    clientReady.current = true;
    const selected = new URLSearchParams(window.location.search).get('seller') || '';
    setTarget(selected);
    initialize(selected).catch((err) => {
      if (err.status !== 401) setError(err.message);
      else sendNative({ type: 'admin-auth-required' });
    }).finally(() => setBusy(false));
  }, [initialize]);

  useEffect(() => {
    const subscribe = (event) => {
      if (typeof event.detail === 'string' && profile) {
        api('/push', json('PUT', { token: event.detail })).catch(() => {});
      }
    };
    window.addEventListener('xindia-admin-push', subscribe);
    return () => window.removeEventListener('xindia-admin-push', subscribe);
  }, [profile]);

  async function perform(action) {
    setBusy(true);
    setError('');
    setMessage('');
    try { await action(); } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  function store(next) {
    setDraft(next);
    const key = product ? `${assist.seller.id}:product:${product._id}` : assist.seller.id;
    writes.current = writes.current.catch(() => {}).then(() => saveDraft(profile.id, key, next));
    writes.current.catch(() => setError('This draft could not be saved on this device.'));
  }

  function login(event) {
    event.preventDefault();
    perform(async () => {
      const result = await request('/api/auth/admin-login', json('POST', {
        mobile: true, username, password, emailCode: stage === 'email' ? emailCode : undefined,
        authenticatorCode: ['authenticator', 'enroll'].includes(stage) ? code : undefined,
      }));
      if (result.next) {
        setStage(result.next);
        if (result.setupKey) setSetupKey(result.setupKey);
        return;
      }
      setPassword('');
      setEmailCode('');
      setCode('');
      setSetupKey('');
      await initialize(target);
    });
  }

  function startAssist(event) {
    event.preventDefault();
    perform(async () => {
      await api('/assist', json('POST', { manufacturerId: target, code }));
      const active = await api('/assist');
      setAssist(active);
      const restored = await lastProductDraft(profile.id, active);
      setProduct(restored.product);
      setDraft(restored.draft);
      setTarget('');
      setCode('');
      history.replaceState(null, '', '/admin/mobile');
      sendNative({ type: 'admin-session', profile, assisting: true });
    });
  }

  function exitAssist() {
    perform(async () => {
      await writes.current.catch(() => {});
      await api('/assist', { method: 'DELETE' });
      setAssist(null);
      setDraft(null);
      setProduct(null);
      setProducts(null);
      sendNative({ type: 'assist-closed' });
      if (!window.ReactNativeWebView) location.assign('/admin/manufacturers');
    });
  }

  function submit(errorLabel, options) {
    return api(errorLabel, {
      ...options, headers: { 'X-Assist-Session': assist.assistId },
    });
  }

  function importCrop() {
    perform(async () => {
      const form = new FormData();
      form.append('crop', await (await fetch(draft.crop)).blob(), 'catalogue-crop');
      const { draft: extracted } = await submit('/assist/import', { method: 'POST', body: form });
      const next = { ...draft };
      for (const key of ['name', 'description', 'brandName', 'modelNumber', 'sku', 'tags', 'specifications']) {
        if (!next[key]?.length && extracted[key]?.length) next[key] = extracted[key];
      }
      const parent = assist.categories.find((category) => category.name === extracted.category);
      if (!next.category && parent) next.category = parent.slug;
      if (!next.subCategory && parent?.slug === next.category) {
        next.subCategory = parent.children.find((child) => child.name === extracted.subCategory)?.slug || '';
      }
      store(next);
      setMessage('Catalogue draft filled. Review the imported details.');
    });
  }

  function loadProducts(page = 1) {
    perform(async () => setProducts(await api(`/assist/products?page=${page}`)));
  }

  function selectProduct(id) {
    perform(async () => {
      await writes.current;
      setPreview(false);
      const next = await productDraft(profile.id, assist, id);
      await saveDraft(profile.id, `${assist.seller.id}:workspace`, { productId: id || null });
      setDraft(next.draft);
      setProduct(next.product);
    });
  }

  function publish() {
    perform(async () => {
      await writes.current;
      const form = new FormData();
      const categoryId = draft.category;
      const subCategory = draft.subCategory === 'other' ? draft.customSubCategory.trim() : draft.subCategory;
      for (const key of ['name', 'description', 'brandName', 'modelNumber', 'sku', 'price', 'moq', 'unit', 'deliveryTime', 'customCategoryLabel']) {
        const value = draft[key].trim();
        if (product ? value !== String(product[key] ?? '') : value) form.append(key, value);
      }
      form.append('categoryId', categoryId);
      form.append('subCategory', subCategory);
      if (draft.subCategory === 'other') form.append('customSubCategory', subCategory);
      if (!product) form.append('location', assist.seller.location);
      if (draft.deliveryTime.trim() && (!product || draft.deliveryTime !== product.deliveryTime)) form.append('deliveryTimeConfirmed', 'true');
      form.append('tags', JSON.stringify(draft.tags));
      form.append('specifications', JSON.stringify(draft.specifications.filter((item) => item.name.trim() && item.value.trim())));
      if (draft.crop) form.append('images', await (await fetch(draft.crop)).blob(), 'catalogue-crop');
      const result = await submit(product ? `/assist/products/${product._id}` : '/assist/products', {
        method: product ? 'PATCH' : 'POST', body: form,
      });
      setDraft(product ? { ...draft, crop: '' } : { ...emptyDraft });
      if (product) setProduct(result.product);
      setPreview(false);
      setMessage(result.message || 'Product submitted successfully.');
      try { await removeDraft(profile.id, product ? `${assist.seller.id}:product:${product._id}` : assist.seller.id); }
      catch { setError('The product was submitted, but the saved draft could not be cleared.'); }
    });
  }

  const galleryPreview = draft?.crop || product?.imageUrl;
  const parent = assist?.categories.find((category) => category.slug === draft?.category);
  const update = (key, value) => store({ ...draft, [key]: value });
  const valid = Boolean(
    draft?.name.trim().length >= 3 && draft?.description.trim().length >= 10 && (draft.crop || product?.imageUrl)
    && draft.category && draft.unit && Number(draft.price) > 0 && Number.isInteger(Number(draft.moq)) && Number(draft.moq) > 0
    && (parent?.name !== 'Other' || draft.customCategoryLabel.trim())
    && (draft.subCategory !== 'other' || draft.customSubCategory.trim())
  );

  return <section className={styles.page}>
    <h1>{assist ? `Assist · ${assist.seller.name}` : target && profile ? 'Start Seller Assist' : 'Xindia Admin'}</h1>
    {error && <p role="alert" className={styles.error}>{error}</p>}
    {message && <p role="status" className={styles.status}>{message}</p>}
    {!profile && <form className={styles.card} onSubmit={login}>
      <Input label="Username or email" value={username} autoComplete="username" required onChange={(event) => setUsername(event.target.value)} />
      <Input label="Password" value={password} autoComplete="current-password" type="password" required onChange={(event) => setPassword(event.target.value)} />
      {stage === 'email' && <Input label="Email verification code" value={emailCode} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required onChange={(event) => setEmailCode(event.target.value)} />}
      {stage === 'enroll' && <p>Add this setup key to your authenticator app: <code>{setupKey}</code></p>}
      {['enroll', 'authenticator'].includes(stage) && <Input label="Authenticator code" value={code} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required onChange={(event) => setCode(event.target.value)} />}
      <button disabled={busy}>{busy ? 'Checking…' : 'Continue'}</button>
    </form>}
    {profile && target && !assist && <form className={styles.card} onSubmit={startAssist}>
      <Input label="Fresh authenticator code" value={code} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required onChange={(event) => setCode(event.target.value)} />
      <button disabled={busy}>Start Assist</button>
      <a href="/admin/manufacturers">Back to manufacturers</a>
    </form>}
    {profile && !target && !assist && <p><a href="/admin/manufacturers">Open manufacturers</a></p>}
    {assist && <button className={styles.secondary} onClick={exitAssist} disabled={busy}>Exit Assist</button>}
    {assist && !preview && <div className={styles.card}>
      <button disabled={busy} onClick={() => products ? setProducts(null) : loadProducts()} className={styles.secondary}>
        {products ? 'Hide product list' : 'Edit an existing product'}
      </button>
      {product && <button disabled={busy} onClick={() => selectProduct(null)} className={styles.secondary}>Resume new-product draft</button>}
      {products && <>
        {products.data.map((item) => <button key={item._id} disabled={busy} onClick={() => selectProduct(item._id)} className={styles.secondary}>{item.name}</button>)}
        {products.data.length === 0 && <p>No products found.</p>}
        {products.page > 1 && <button disabled={busy} onClick={() => loadProducts(products.page - 1)}>Previous products</button>}
        {products.page < products.totalPages && <button disabled={busy} onClick={() => loadProducts(products.page + 1)}>More products</button>}
      </>}
    </div>}
    {draft && !preview && <fieldset disabled={busy} className={styles.card}>
      <label>Product crop<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => {
        const file = event.target.files[0];
        if (file) perform(async () => update('crop', await readCrop(file)));
      }} /></label>
      {galleryPreview && <Image className={styles.crop} unoptimized width={640} height={250} src={galleryPreview} alt="Product gallery image" />}
      <button onClick={importCrop} disabled={!draft.crop}>Fill from catalogue with Gemini</button>
      <button type="button" className={styles.secondary} onClick={() => setMessage('Photo enhancement is coming later.')}>Enhance photo</button>
      <Input label="Product name" value={draft.name} maxLength={140} onChange={(event) => update('name', event.target.value)} />
      <label>Description<textarea value={draft.description} maxLength={500} onChange={(event) => update('description', event.target.value)} /></label>
      <label>Category<select value={draft.category} onChange={(event) => store({ ...draft, category: event.target.value, subCategory: '' })}>
        <option value="">Choose a category</option>
        {assist.categories.map((category) => <option key={category.slug} value={category.slug}>{category.name}</option>)}
      </select></label>
      {parent?.name === 'Other' && <Input label="Custom category" value={draft.customCategoryLabel} onChange={(event) => update('customCategoryLabel', event.target.value)} />}
      <label>Subcategory<select value={draft.subCategory} disabled={!parent} onChange={(event) => update('subCategory', event.target.value)}>
        <option value="">Choose a subcategory</option>
        {(parent?.children || []).filter((category) => category.slug !== 'other').map((category) => <option key={category.slug} value={category.slug}>{category.name}</option>)}
        <option value="other">Other</option>
      </select></label>
      {draft.subCategory === 'other' && <Input label="Custom subcategory" value={draft.customSubCategory} onChange={(event) => update('customSubCategory', event.target.value)} />}
      {[
        ['brandName', 'Brand'], ['modelNumber', 'Model number'], ['sku', 'SKU'],
        ['price', 'Seller-confirmed price'], ['moq', 'Seller-confirmed MOQ'], ['deliveryTime', 'Seller-confirmed delivery time'],
      ].map(([key, label]) => <Input key={key} label={label} value={draft[key]} onChange={(event) => update(key, event.target.value)} />)}
      <label>Selling unit<select value={draft.unit} onChange={(event) => update('unit', event.target.value)}>
        <option value="">Confirm with seller</option>
        {['Piece', 'Pair', 'Kg', 'Ton', 'Meter', 'Litre', 'Box', 'Carton', 'Roll', 'Sq.Ft', 'Set'].map((unit) => <option key={unit}>{unit}</option>)}
      </select></label>
      <Input label="Tags, separated by commas" value={draft.tags.join(', ')} onChange={(event) => update('tags', event.target.value.split(/,\s*/))} />
      <h2>Specifications</h2>
      {draft.specifications.map((spec, index) => <div key={index} className={styles.spec}>
        <Input label="Name" value={spec.name} onChange={(event) => update('specifications', draft.specifications.map((item, i) => i === index ? { ...item, name: event.target.value } : item))} />
        <Input label="Value" value={spec.value} onChange={(event) => update('specifications', draft.specifications.map((item, i) => i === index ? { ...item, value: event.target.value } : item))} />
        <button className={styles.secondary} onClick={() => update('specifications', draft.specifications.filter((_, i) => i !== index))}>Remove</button>
      </div>)}
      <button className={styles.secondary} onClick={() => update('specifications', [...draft.specifications, { name: '', value: '' }])}>Add specification</button>
      <button disabled={!valid} onClick={() => setPreview(true)}>Preview</button>
      {!valid && <small>Add a crop, name, description, category, and seller-confirmed unit, price, and MOQ to preview.</small>}
    </fieldset>}
    {draft && preview && <div className={styles.card}>
      <Image className={styles.crop} unoptimized width={640} height={250} src={galleryPreview} alt="Product gallery preview" />
      <h2>{draft.name}</h2><p>{draft.description}</p>
      <p>{parent?.name} · ₹{draft.price} / {draft.unit} · MOQ {draft.moq}</p>
      <dl>{draft.specifications.filter((item) => item.name.trim() && item.value.trim()).map((item, index) => <div key={index}><dt>{item.name}</dt><dd>{item.value}</dd></div>)}</dl>
      <button disabled={busy} onClick={publish}>{product ? 'Save product changes' : 'Publish product'}</button>
      <button disabled={busy} className={styles.secondary} onClick={() => setPreview(false)}>Back to editing</button>
    </div>}
  </section>;
}
