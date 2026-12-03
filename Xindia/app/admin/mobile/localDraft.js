const databaseName = 'xindia-admin-private-drafts-v1';

function database() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('records');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run(mode, operation) {
  const db = await database();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction('records', mode);
      const request = operation(transaction.objectStore('records'));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error || new Error('Draft storage was interrupted.'));
    });
  } finally {
    db.close();
  }
}

async function encryptionKey() {
  const existing = await run('readonly', (store) => store.get('encryption-key'));
  if (existing) return existing;
  const candidate = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  try {
    await run('readwrite', (store) => store.add(candidate, 'encryption-key'));
    return candidate;
  } catch (err) {
    if (err?.name !== 'ConstraintError') throw err;
    return run('readonly', (store) => store.get('encryption-key'));
  }
}

const draftKey = (staff, seller) => `draft:${staff}:${seller}`;
const bytes = (value) => new TextEncoder().encode(value);

const savedCrops = new Map();

async function decode(record, id) {
  const data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: record.iv, additionalData: bytes(id) }, await encryptionKey(), record.encrypted);
  return JSON.parse(new TextDecoder().decode(data));
}

async function encrypt(value, id) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: bytes(id) }, await encryptionKey(), bytes(JSON.stringify(value)));
  return { iv, encrypted };
}

export async function loadDraft(staff, seller) {
  const id = draftKey(staff, seller);
  const record = await run('readonly', (store) => store.get(id));
  if (!record) return null;
  const draft = await decode(record, id);
  const cropId = id + ':crop';
  const cropRecord = await run('readonly', (store) => store.get(cropId));
  const crop = cropRecord ? await decode(cropRecord, cropId) : draft.crop || '';
  if (cropRecord) savedCrops.set(id, crop);
  return { ...draft, crop };
}

export async function saveDraft(staff, seller, value) {
  const id = draftKey(staff, seller);
  const cropId = id + ':crop';
  const { crop = '', ...fields } = value;
  const record = await encrypt(fields, id);
  const cropChanged = savedCrops.get(id) !== crop;
  const cropRecord = cropChanged && crop ? await encrypt(crop, cropId) : null;
  await run('readwrite', (store) => {
    if (cropRecord) store.put(cropRecord, cropId);
    else if (cropChanged) store.delete(cropId);
    return store.put(record, id);
  });
  if (cropChanged) savedCrops.set(id, crop);
}

export async function removeDraft(staff, seller) {
  const id = draftKey(staff, seller);
  await run('readwrite', (store) => {
    store.delete(id + ':crop');
    return store.delete(id);
  });
  savedCrops.delete(id);
}
