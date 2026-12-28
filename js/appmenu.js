// 帯の右端の ⋮ メニュー(見た目の切り替えと、このアプリについて)
// app.js の最後で AppMenu.init() を呼ぶ
'use strict';

const AppMenu = (() => {
  const g = (id) => document.getElementById(id);

  function renderTheme() {
    const now = Theme.load();
    for (const mode of Theme.MODES) {
      const b = g(`theme-${mode}`);
      b.setAttribute('aria-pressed', String(mode === now));
    }
  }

  function renderPicMode() {
    const now = typeof PicStore !== 'undefined' ? PicStore.mode() : 'icon';
    const bi = g('pic-icon'), bc = g('pic-crop');
    if (bi) bi.setAttribute('aria-pressed', String(now === 'icon'));
    if (bc) bc.setAttribute('aria-pressed', String(now === 'crop'));
  }

  function close() {
    g('app-menu').hidden = true;
    g('app-menu-btn').setAttribute('aria-expanded', 'false');
  }

  // 版は、保存している Service Worker のキャッシュ名(iv-importer-30 など)から読む。オフラインでも出せる
  async function version() {
    try {
      const names = (await caches.keys()).filter((n) => /^iv-importer-\d+$/.test(n)).map((n) => Number(n.split('-').pop()));
      if (names.length) return String(Math.max(...names));
    } catch (e) { /* 次へ */ }
    try {
      const m = /VERSION = '(\d+)'/.exec(await (await fetch('sw.js', { cache: 'no-cache' })).text());
      if (m) return m[1];
    } catch (e) { /* 次へ */ }
    return '不明';
  }

  // この4つ(sw.js の VERSION・index.html の meta・style.css の --css-version・この定数)は、公開のたびにそろえる(tests で確かめる)
  const FILE_VERSION = '75';
  async function versionDetail() {
    const sw = await version();
    const html = document.querySelector('meta[name="app-version"]')?.content ?? '?';
    const css = getComputedStyle(document.documentElement).getPropertyValue('--css-version').replace(/['"\s]/g, '') || '?';
    const mixed = new Set([html, css, FILE_VERSION]).size > 1 || (sw !== '不明' && sw !== FILE_VERSION);
    return `${sw}(画面 ${html}・CSS ${css}・JS ${FILE_VERSION})${mixed ? ' ※版が混ざっています。アプリを完全に終了して、開き直してください' : ''}`;
  }

  async function openAbout() {
    close();
    g('about-version').textContent = '…';
    document.documentElement.classList.add('modal-open');
    const d = g('about-dialog');
    if (typeof d.showModal === 'function') d.showModal(); else d.setAttribute('open', '');
    g('about-title').focus({ preventScroll: true });
    g('about-version').textContent = await versionDetail();
  }

  function closeAbout() {
    const d = g('about-dialog');
    if (typeof d.close === 'function' && d.open) d.close(); else d.removeAttribute('open');
    document.documentElement.classList.remove('modal-open');
  }

  function init() {
    renderTheme();
    renderPicMode();
    g('app-menu-btn').addEventListener('click', (ev) => {
      ev.stopPropagation();
      const open = g('app-menu').hidden;
      g('app-menu').hidden = !open;
      g('app-menu-btn').setAttribute('aria-expanded', String(open));
    });
    for (const mode of Theme.MODES) {
      g(`theme-${mode}`).addEventListener('click', () => { Theme.set(mode); renderTheme(); });
    }
    for (const m of ['icon', 'crop']) {
      const b = g(`pic-${m}`);
      if (b) b.addEventListener('click', () => {
        if (typeof PicStore === 'undefined') return;
        PicStore.setMode(m);
        renderPicMode();
        document.dispatchEvent(new CustomEvent('picmode-change'));
      });
    }
    const clearBtn = g('pic-clear');
    if (clearBtn) clearBtn.addEventListener('click', () => {
      close();
      if (typeof BoxUi !== 'undefined' && BoxUi.confirmClearPics) BoxUi.confirmClearPics();
    });
    // ホーム画面のアプリで開いているときは出さない。「もう表示しない」を押した人も、ここからは使える
    g('install-open').hidden = Install.standalone();
    const addApp = () => {
      close();
      if (!Install.addNow()) Install.guide(); // 追加の画面を取ってあればそのまま出し、なければ手順の案内
    };
    g('install-open').addEventListener('click', addApp);
    // 帯の右上のボタン。ブラウザで開いているときだけ出す(ホーム画面のアプリでは出さない)
    g('install-btn').hidden = Install.standalone();
    g('install-btn').addEventListener('click', addApp);
    g('about-open').addEventListener('click', openAbout);
    g('about-close').addEventListener('click', closeAbout);
    g('about-dialog').addEventListener('click', (ev) => { if (ev.target === g('about-dialog')) closeAbout(); });
    g('about-dialog').addEventListener('close', () => document.documentElement.classList.remove('modal-open'));
    g('about-dialog').addEventListener('cancel', () => document.documentElement.classList.remove('modal-open'));
    document.addEventListener('click', (ev) => { if (!ev.target.closest('#app-menu, #app-menu-btn')) close(); });
    document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') close(); });
    document.addEventListener('boxtab-press', close); // BOXのタブは click を止めるので、別に知らせてもらう
  }

  return { init, version };
})();
