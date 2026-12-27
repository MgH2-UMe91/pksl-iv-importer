// ポケモンと食材の切り抜き絵の保存先(IndexedDB)と表示切り替え(イラスト / スクショ)
// 端末の外へは送らない。IndexedDB が使えない環境でもエラーを出さず、BOX はそのまま動く
'use strict';

const PicStore = (() => {
  const DB_NAME = 'iv-importer-pics';
  const STORE = 'pics';
  const MODE_KEY = 'iv-importer-pic-mode';
  const DATA_IMG_RE = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
  const isSafeImg = (v) => typeof v === 'string' && DATA_IMG_RE.test(v);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cache = new Map();
  let dbPromise = null;

  function mode() {
    try { return localStorage.getItem(MODE_KEY) === 'crop' ? 'crop' : 'icon'; } catch (e) { return 'icon'; }
  }

  function setMode(m) {
    const val = m === 'crop' ? 'crop' : 'icon';
    try { localStorage.setItem(MODE_KEY, val); } catch (e) { /* 覚えられなくても動く */ }
    return val;
  }

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve) => {
      let done = false;
      const fin = (v) => {
        if (done) return;
        done = true;
        if (!v) dbPromise = null; // 開けなかった・時間切れのときは覚えておかず、次に使うときにもう一度開く
        resolve(v);
      };
      setTimeout(() => fin(null), 1500);
      try {
        if (typeof indexedDB === 'undefined') { fin(null); return; }
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
        };
        req.onsuccess = () => fin(req.result);
        req.onerror = () => fin(null);
        req.onblocked = () => fin(null);
      } catch (e) {
        fin(null);
      }
    });
    return dbPromise;
  }

  async function init() {
    const db = await openDb();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE, 'readonly');
        const st = tx.objectStore(STORE);
        const req = st.openCursor();
        req.onsuccess = () => {
          const cur = req.result;
          if (cur) {
            if (typeof cur.key === 'string' && isSafeImg(cur.value)) cache.set(cur.key, cur.value);
            cur.continue();
          } else {
            resolve(true);
          }
        };
        req.onerror = () => resolve(false);
      } catch (e) {
        resolve(false);
      }
    });
  }

  const get = (key) => {
    const v = cache.get(key);
    return isSafeImg(v) ? v : null;
  };

  async function putMany(entries) {
    if (!entries || !entries.length) return true;
    const safe = entries.filter(([k, v]) => typeof k === 'string' && k && isSafeImg(v));
    if (!safe.length) return true;
    for (const [k, v] of safe) cache.set(k, v);
    const db = await openDb();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE, 'readwrite');
        const st = tx.objectStore(STORE);
        for (const [k, v] of safe) st.put(v, k);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
        tx.onabort = () => resolve(false);
      } catch (e) {
        resolve(false);
      }
    });
  }

  async function removeMany(keys) {
    if (!keys || !keys.length) return true;
    for (const k of keys) cache.delete(k);
    const db = await openDb();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE, 'readwrite');
        const st = tx.objectStore(STORE);
        for (const k of keys) st.delete(k);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
        tx.onabort = () => resolve(false);
      } catch (e) {
        resolve(false);
      }
    });
  }

  async function clear() {
    cache.clear();
    const db = await openDb();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).clear();
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
        tx.onabort = () => resolve(false);
      } catch (e) {
        resolve(false);
      }
    });
  }

  const pokeSrc = (species, shiny) => (mode() === 'crop' && species ? get(`poke:${species}:${shiny ? 1 : 0}`) : null);

  function ingHtml(name) {
    if (!name) return '';
    if (mode() === 'crop') {
      const src = get(`ing:${name}`);
      if (src) return `<img class="ico-img" src="${esc(src)}" alt="" loading="lazy" decoding="async">`;
    }
    return typeof INGREDIENT_ICONS !== 'undefined' && Object.hasOwn(INGREDIENT_ICONS, name) ? INGREDIENT_ICONS[name] : '';
  }

  return { MODE_KEY, mode, setMode, init, get, putMany, removeMany, clear, pokeSrc, ingHtml, _all: () => [...cache] };
})();
