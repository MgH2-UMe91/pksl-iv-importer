// 見た目の設定(自動・ライト・ダーク)を、画面が描かれる前に当てる(ちらつき防止)。js/theme.js と同じキー
'use strict';
try {
  const t = localStorage.getItem('iv-importer-theme');
  if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t);
} catch (e) {}
