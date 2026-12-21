// 詳細画面の読み取り。画面の目印から位置を割り出し、文字はTesseract.jsで読む。
// 画像は端末の外へ出さない。位置は画面の横幅(W)を基準にした割合で持つ
'use strict';

const Reader = (() => {
  const base = new URL('../', document.currentScript.src);

  const luma = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;

  function getPixels(img, crop = null) {
    const c = document.createElement('canvas');
    c.width = crop ? crop.w : img.naturalWidth; c.height = img.naturalHeight;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (crop) ctx.drawImage(img, crop.x, 0, crop.w, c.height, 0, 0, crop.w, c.height); else ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, c.width, c.height).data;
    const W = c.width, H = c.height;
    const px = (x, y) => { const i = (Math.round(y) * W + Math.round(x)) * 4; return [data[i], data[i + 1], data[i + 2]]; };
    return { c, W, H, px };
  }

  // ---------- 画面の目印を探す ----------
  const isBandGreen = ([r, g, b]) => r < 90 && g > 180 && b < 150;     // 見出しの濃い緑
  const isCardRed = ([r, g, b]) => r > 225 && g > 80 && g < 150 && b > 50 && b < 130; // 上の名札の左端
  const isFrameOrange = ([r, g, b]) => r > 215 && g > 150 && b < 150;  // メインスキルの枠
  const isTextGreen = ([r, g, b]) => g > r + 30 && g > b + 30;         // 「Lv.」の文字

  // 緑の見出し帯(メインスキル・サブスキル、詳細ステータス)
  function greenBands(P) {
    const { W, H } = P, bands = [];
    for (let y = 0; y < H; y++) {
      let n = 0, total = 0;
      for (let x = W * 0.12; x < W * 0.85; x += 6) { total++; if (isBandGreen(P.px(x, y))) n++; }
      if (n > total * 0.55) {
        const last = bands[bands.length - 1];
        if (last && y - last.b <= 2) last.b = y; else bands.push({ a: y, b: y });
      }
    }
    return bands.filter((b) => b.b - b.a >= W * 0.03);
  }

  // iPad など横に広い画面は、内容が中央の細い帯になり、左右に余白がある(スマホ用の位置の割り出しが合わない)。
  // 緑の見出し帯の左右端から、内容の帯(幅と左端)を割り出す。帯の左端は幅の 0.0485、帯の長さは幅の 0.895(スマホの実測)
  function contentColumn(P) {
    const { W, H } = P;
    for (let y = 0; y < H * 0.9; y++) {
      if (![0.45, 0.5, 0.55].every((f) => isBandGreen(P.px(W * f, y)))) continue;
      let a = null, b = null;
      for (let x = 0; x < W; x++) if (isBandGreen(P.px(x, y))) { if (a === null) a = x; b = x; }
      if (b - a < W * 0.3) continue;
      const w = Math.round((b - a) / 0.895), x = Math.round(a - 0.0485 * w);
      if (w >= W * 0.97 || x < 0 || x + w > W) return null; // 横いっぱいなら、切り出しても同じ
      return { x, w };
    }
    return null;
  }

  function locate(P) {
    const { W, H } = P;
    const bands = greenBands(P);
    // 上に「おてつだい能力」の帯が写ることがある。メインスキルの枠が下に続く帯を探す
    const frameAt = (y) => [0.25, 0.5, 0.75].every((f) => isFrameOrange(P.px(W * f, y)));
    const first = bands.findIndex((band, i) => {
      const next = bands[i + 1];
      if (!next) return false;
      for (let y = band.b; y < next.a; y++) if (frameAt(y)) return true;
      return false;
    });
    if (first < 0) return null;
    const [skill, status] = bands.slice(first);

    let card = null;
    for (let y = 0; y < H * 0.3; y++) {
      if (isCardRed(P.px(W * 0.015, y))) { if (card) card.b = y; else card = { a: y, b: y }; }
    }
    if (!card) return null;

    // メインスキルの枠の下端。サブスキルの枠と違い、画面の中央まで続く
    let frameBottom = null;
    for (let y = skill.b; y < status.a; y++) if (isFrameOrange(P.px(W * 0.5, y))) frameBottom = y;
    if (frameBottom === null) return null;

    return { skill, status, card, frameBottom };
  }

  // ---------- 切り出し ----------
  // 背景との差を濃さにして、黒い文字と白い背景の画像にする。薄く表示された解放前の文字も読めるようにする
  function cropText(P, x0, y0, x1, y1, targetH = 72) {
    x0 = Math.max(0, Math.round(x0)); y0 = Math.max(0, Math.round(y0));
    x1 = Math.min(P.W, Math.round(x1)); y1 = Math.min(P.H, Math.round(y1));
    const w = x1 - x0, h = y1 - y0, scale = targetH / h;
    const c = document.createElement('canvas');
    c.width = Math.round(w * scale); c.height = targetH;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(P.c, x0, y0, w, h, 0, 0, c.width, c.height);
    const im = ctx.getImageData(0, 0, c.width, c.height), d = im.data;
    const lum = new Float32Array(d.length / 4);
    for (let i = 0; i < lum.length; i++) lum[i] = luma(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
    const sorted = Array.from(lum).sort((a, b) => a - b);
    const bg = sorted[Math.floor(sorted.length * 0.7)];
    const ink = sorted[Math.floor(sorted.length * 0.01)];
    const range = Math.max(20, bg - ink);
    for (let i = 0; i < lum.length; i++) {
      const v = Math.max(0, Math.min(255, 255 * (1 - (bg - lum[i]) / range * 1.3)));
      d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v;
    }
    ctx.putImageData(im, 0, 0);
    // 余白があるほうが認識が安定する
    const out = document.createElement('canvas');
    out.width = c.width + 40; out.height = c.height + 24;
    const o = out.getContext('2d');
    o.fillStyle = '#fff'; o.fillRect(0, 0, out.width, out.height);
    o.drawImage(c, 20, 12);
    return out;
  }

  // サブスキルの背景色(白=銀、青、黄=金)。解放前は薄いが色味は残る
  function buttonColor(P, x, y) {
    const [r, , b] = P.px(x, y);
    if (r - b > 12) return 'gold';
    if (b - r > 6) return 'blue';
    return 'white';
  }

  // 食材枠の絵の比較。背景からの差の向きを比べるので、解放前の薄い絵と通常の絵でも比べられる。
  // 枠の位置は画面によって1〜2画素ずれ、瓶のように輪郭のはっきりした絵はそれだけで値が下がる。
  // 2つ目の絵を上下左右に少しずらして比べ、いちばん合う位置の値を使う
  function similarity(P, cx1, cx2, y0, y1) {
    const W = P.W, bgOf = (cx) => P.px(cx - W * 0.062, y0 + (y1 - y0) / 2);
    const b1 = bgOf(cx1), b2 = bgOf(cx2);
    const reach = Math.max(1, Math.round(W * 0.002));
    let best = null;
    for (let sy = -reach; sy <= reach; sy++) {
      for (let sx = -reach; sx <= reach; sx++) {
        let dot = 0, n1 = 0, n2 = 0;
        for (let y = y0; y < y1; y += 2) {
          for (let dx = -W * 0.05; dx < W * 0.03; dx += 2) {
            const p = P.px(cx1 + dx, y), q = P.px(cx2 + dx + sx, y + sy);
            for (let k = 0; k < 3; k++) {
              const u = p[k] - b1[k], v = q[k] - b2[k];
              dot += u * v; n1 += u * u; n2 += v * v;
            }
          }
        }
        if (n1 && n2) best = Math.max(best ?? -1, dot / Math.sqrt(n1 * n2));
      }
    }
    return best;
  }

  // ---------- 文字認識 ----------
  const LOAD_WAIT_MS = 180000;
  const LOAD_FAILED = '読み取り用データを読み込めませんでした。通信のよい場所で、もう一度画像を選んでください';
  let workers = null;
  let prepared = false;

  // Tesseract.js は言語データの読み込みに失敗すると、createWorker の Promise が終わらない。
  // errorHandler で失敗を受け取り、時間切れも設けて、読み取り中のまま止まらないようにする
  function startWorker(create, lang, opt, wait = LOAD_WAIT_MS) {
    return new Promise((ok, ng) => {
      setTimeout(() => ng(new Error('時間切れ')), wait);
      create(lang, { ...opt, errorHandler: ng }).then(ok, ng);
    });
  }

  function loadScript(src) {
    return new Promise((ok, ng) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => ng(new Error('読み込み失敗')); document.head.append(s); });
  }
  function getWorkers() {
    workers ??= (async () => {
      if (!window.Tesseract) await loadScript(new URL('vendor/tesseract.min.js', base).href);
      const at = (p) => new URL(p, base).href;
      const opt = { workerPath: at('vendor/worker.min.js'), corePath: at('vendor/core'), langPath: at('vendor/lang'), workerBlobURL: false };
      const create = (lang, o) => Tesseract.createWorker(lang, 1, o);
      const digits = await startWorker(create, 'eng', opt);
      try {
        await digits.setParameters({ tessedit_char_whitelist: 'x0123456789', tessedit_pageseg_mode: '7' });
        const jpn = await startWorker(create, 'jpn', opt);
        await jpn.setParameters({ tessedit_pageseg_mode: '7' });
        prepared = true;
        return { digits, jpn };
      } catch (e) {
        digits.terminate();
        throw e;
      }
    })().catch(() => { throw new Error(LOAD_FAILED); });
    workers.catch(() => { workers = null; }); // 次に画像を選んだときに、もう一度読み込む
    return workers;
  }
  const ocr = async (worker, canvas) => (await worker.recognize(canvas)).data.text.replace(/\s/g, '');

  // 名前を読む。太い字の短い名前(「時雨」など)は、Tesseract が二値化のあと行ごと捨てて空を返すことがある。
  // 拡大のときの補間のわずかな違い(ブラウザで違う)で読めたり空になったりし、iPhone の Safari でだけ空になった。
  // 空のときだけ、二値化を Sauvola(場所ごとにしきい値を決め、太い字が細めに残る)に変えて読み直す。読めたときの結果は変えない
  const SAUVOLA = '2', OTSU = '0';
  // 読み直した結果は誤読があり得る(「時雨」が「時十」など)ので retried で知らせる
  async function readName(jpn, canvas) {
    const text = await ocr(jpn, canvas);
    if (text) return { text, retried: false };
    await jpn.setParameters({ thresholding_method: SAUVOLA });
    try {
      return { text: await ocr(jpn, canvas), retried: true };
    } finally {
      await jpn.setParameters({ thresholding_method: OTSU });
    }
  }

  // 枠の右下の「x7」の数字を読む。細い「1」は大きさを変えると読めることがある
  async function readAmount(P, digits, x, y, halfH = 0.013) {
    const W = P.W;
    for (const [dx, h] of [[0.026, 60], [0.022, 96], [0.03, 44]]) {
      const t = await ocr(digits, cropText(P, x - W * dx, y - W * halfH, x + W * dx, y + W * halfH, h));
      const m = t.match(/(\d{1,2})$/);
      if (m) return Number(m[1]);
    }
    return null;
  }

  // 「Lv.1」の数字だけを読む。スキルレベルは1桁(1〜8)。
  // 切り抜きの幅で読み取りが揺れる。狭いと細い「1」が「5」になり、広いと「Lv.」の「v」が「7」になって「71」になる。
  // 幅を変えて5回読み、最後の1桁の多数決で決める。2回以上そろわなければ読めなかったことにする
  async function readSkillLevel(P, digits, x, y) {
    const W = P.W, votes = new Map();
    for (const [dx, h] of [[0.014, 60], [0.012, 96], [0.018, 44], [0.026, 60], [0.03, 44]]) {
      const n = Match.skillLevelFrom(await ocr(digits, cropText(P, x - W * dx, y - W * 0.018, x + W * dx, y + W * 0.018, h)));
      if (n !== null) votes.set(n, (votes.get(n) ?? 0) + 1);
    }
    const ranked = [...votes].sort((p, q) => q[1] - p[1]);
    return ranked.length && ranked[0][1] >= 2 && (ranked.length === 1 || ranked[0][1] > ranked[1][1]) ? ranked[0][0] : null;
  }

  // 「Lv. 23」の緑の文字の列(true/false の並び)から、数字の範囲と桁数 [始め, 終わり, 桁数] を返す。
  // 「.」と数字の間がいちばん広いすき間なので、それより右を数字とする。「v」を数字に含めない(「71」の誤読を防ぐ)。
  // 数字は離れていることが多いので、かたまりの数を桁数の下限に使う
  function levelDigitSpan(cols) {
    const runs = [];
    cols.forEach((on, i) => {
      if (!on) return;
      const last = runs[runs.length - 1];
      if (last && i - last[1] <= 1) last[1] = i; else runs.push([i, i]);
    });
    if (runs.length < 2) return null;
    let k = 1;
    for (let i = 2; i < runs.length; i++) if (runs[i][0] - runs[i - 1][1] > runs[k][0] - runs[k - 1][1]) k = i;
    return [runs[k][0], runs[runs.length - 1][1], runs.length - k];
  }

  // 数字の範囲を余白と大きさを変えて5回読み、2回以上そろって他より多い値にする。
  // 細い「1」を落として「19」を「9」と読むことがあるので、かたまりの数より桁の少ない読みは数えない
  // (数字どうしが接して1かたまりになることはあるので、かたまりの数は桁数の下限として使う)
  async function readLevel(P, digits, x0, x1, y0, y1, count) {
    const W = P.W, votes = new Map();
    for (const [pad, h] of [[0.006, 60], [0.01, 96], [0.004, 44], [0.014, 60], [0.008, 72]]) {
      const n = Match.levelFrom(await ocr(digits, cropText(P, x0 - W * pad, y0, x1 + W * pad, y1, h)));
      if (n !== null && String(n).length >= count) votes.set(n, (votes.get(n) ?? 0) + 1);
    }
    const ranked = [...votes].sort((p, q) => q[1] - p[1]);
    return ranked.length && ranked[0][1] >= 2 && (ranked.length === 1 || ranked[0][1] > ranked[1][1]) ? ranked[0][0] : null;
  }

  function iconOf(P, card, size = 120) {
    const { W } = P, h = card.b - card.a;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(P.c, W * 0.055, card.a + h * 0.08, W * 0.14, W * 0.14, 0, 0, size, size);
    return c.toDataURL('image/png');
  }

  // 食材の枠を切り抜けるか、位置とレベルで判定する。
  // 鍵がかかって薄く表示されている枠(Lv不足・Lv不明)・名札に隠れた枠・画面の端で切れている枠は覚えない。
  // cardA は名札の上端。それより上には、端末の時計や電池の表示が重なることがある
  const ING_HALF = 0.062; // 切り抜く範囲の半分(画面の幅に対する割合)。瓶のふたから底までが入り、円(半径 0.068)からははみ出さない
  function canCropIng(W, H, cardB, cx, cy, idx, level, cardA = 0) {
    if (idx === 1 && !(level >= 30)) return false;
    if (idx === 2 && !(level >= 60)) return false;
    const r = W * ING_HALF;
    if (cx - r < 0 || cx + r > W || cy - r < cardA || cy + r > H) return false;
    // 名札は画面の左半分(おおよそ 0.57W まで)にかかる。1枠目など名札と重なる位置で、上端が名札の下端より上なら隠れている
    if (cx - r < W * 0.57 && cy - r < cardB) return false;
    return true;
  }

  // 薄く表示された枠か(レベルを読み違えたときの備え)。絵の縁取りの濃さで見る。
  // 見本の実測では、暗いほうから 3% の明るさが、開いている枠は 87〜99、鍵の枠は 179〜185
  const FADED_LUMA = 140;
  function isFadedIng(P, cx, cy) {
    const h = Math.round(P.W * 0.045), x0 = Math.max(0, Math.round(cx - h)), y0 = Math.max(0, Math.round(cy - h));
    const d = P.c.getContext('2d', { willReadFrequently: true }).getImageData(x0, y0, 2 * h, 2 * h).data;
    const l = [];
    for (let k = 0; k < d.length; k += 4) l.push(luma(d[k], d[k + 1], d[k + 2]));
    l.sort((a, b) => a - b);
    return l[Math.floor(l.length * 0.03)] > FADED_LUMA;
  }

  // 食材の円を 96x96 で切り抜く。右下の「x2」などの個数の札は、札の形に合わせて、円の地のクリーム色で塗って消す。
  // 地の色は、絵がかからない円の縁の近く(左側)の何点かの中央の値
  function ingCropOf(P, cx, cy) {
    const W = P.W, half = W * ING_HALF, S = 96;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(P.c, cx - half, cy - half, 2 * half, 2 * half, 0, 0, S, S);
    const rim = [130, 150, 165, 180, 195, 210, 230].map((deg) => {
      const t = deg * Math.PI / 180;
      return P.px(cx + W * 0.064 * Math.cos(t), cy + W * 0.064 * Math.sin(t));
    });
    const bg = [0, 1, 2].map((k) => rim.map((p) => p[k]).sort((a, b) => a - b)[3]);
    ctx.fillStyle = `rgb(${bg.join(', ')})`;
    // 札は左上が丸い横長の形。右と下は切り抜きの外まで続く
    const x = S * 0.63, y = S * 0.785, r = S * 0.15;
    ctx.beginPath();
    ctx.moveTo(S, y);
    ctx.lineTo(x + r, y);
    ctx.quadraticCurveTo(x, y, x, y + r);
    ctx.lineTo(x, S);
    ctx.lineTo(S, S);
    ctx.fill();
    return c.toDataURL('image/png');
  }

  // メインスキルの名前。枠の左上の文字で、「Lv.1」と同じ高さ
  const readSkillName = (P, jpn, skill) => ocr(jpn, cropText(P, P.W * 0.25, skill.b + P.W * 0.1277 - P.W * 0.03, P.W * 0.8, skill.b + P.W * 0.1277 + P.W * 0.03));

  // 食材アイコンの色の特徴。背景からの差の向き(薄く表示された解放前の絵でも比べられる)を、絵の上下2か所について6つの数にする。
  // 名札や個数の札、鍵の札にかかる部分は除く。絵は復元できない粗さ。cx, cy は円の中心、R は円の半径(画素)
  function iconFeature(P, cx, cy, R) {
    const ctx = P.c.getContext('2d', { willReadFrequently: true });
    const x0 = Math.max(0, Math.round(cx - R)), y0 = Math.max(0, Math.round(cy - R));
    const size = Math.round(2 * R);
    const d = ctx.getImageData(x0, y0, Math.min(size, P.W - x0), Math.min(size, P.H - y0));
    const bg = P.px(cx - R * 0.8, cy + R * 0.1);
    const acc = [[0, 0, 0, 0], [0, 0, 0, 0]];
    for (let j = 0; j < d.height; j++) {
      for (let i = 0; i < d.width; i++) {
        const dx = x0 + i - cx, dy = y0 + j - cy;
        if (dx * dx + dy * dy > R * R * 0.78 || dy < -0.15 * R || (dx > 0.3 * R && dy > 0.4 * R)) continue;
        const a = acc[dy < 0.35 * R ? 0 : 1], k = (j * d.width + i) * 4;
        a[0] += d.data[k] - bg[0]; a[1] += d.data[k + 1] - bg[1]; a[2] += d.data[k + 2] - bg[2]; a[3]++;
      }
    }
    const v = acc.flatMap((a) => (a[3] ? [a[0] / a[3], a[1] / a[3], a[2] / a[3]] : [0, 0, 0]));
    const n = Math.hypot(...v) || 1;
    return v.map((t) => Math.round((t / n) * 100));
  }

  // ---------- 食材の絵の「上と下の主な色」 ----------
  // 円の中心で上下に分け、背景(円の地のクリーム色)を除いた画素を色の名前で数える。名前と割合を返す。
  // 解放前(鍵の付いた枠)の絵は「白に50%で重ねた色」になっているので、元の色に戻してから数える。
  // 境目は、手元のスクショの画素を見て決めた(measure/report-color.md)
  const CREAM = [[255, 250, 224], [252, 255, 240]]; // 円の地の色(中心寄りと縁寄り)
  function nearCream([r, g, b]) {
    const [a, c] = CREAM, v = c.map((t, i) => t - a[i]), w = [r - a[0], g - a[1], b - a[2]];
    const t = Math.max(0, Math.min(1, (w[0] * v[0] + w[1] * v[1] + w[2] * v[2]) / (v[0] ** 2 + v[1] ** 2 + v[2] ** 2)));
    return Math.hypot(...w.map((x, i) => x - t * v[i]));
  }
  function hsv([r, g, b]) {
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    let h = 0;
    if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [(h * 60 + 360) % 360, mx ? d / mx : 0, mx / 255];
  }
  function colorName(p) {
    const [h, s, v] = hsv(p);
    if (v < 0.32) return '黒っぽい';
    if (s < 0.16) return v > 0.78 ? '白' : '灰';
    if (s < 0.30 && v > 0.80 && h >= 12 && h < 60) return '白'; // ごく薄いベージュ(卵の殻、ミルクの影、つや)は白
    if (h < 12 || h >= 340) return s < 0.45 && v > 0.8 ? 'ピンク' : '赤';
    if (h >= 300) return 'ピンク';
    if (h < 42) return v < 0.82 ? '茶' : s > 0.62 ? 'オレンジ' : 'うす茶'; // うす茶 = ポテトのような明るいベージュ茶
    if (h < 68) return '黄';
    if (h < 170) return '緑';
    if (h < 260) return '青';
    return '紫';
  }
  // cx, cy: 円の中心(画素)。half: 切り出す正方形の半分の幅(画素。詳細画面では 0.075W)。
  // locked: 鍵の付いた枠か。cardB: 名札の下端(画素)。1枠目で名札に隠れる部分を除くときだけ渡す
  function iconColors(P, cx, cy, half, { locked = false, cardB = null } = {}) {
    const S = 64, C = 31.5, R = 23.5;
    const c = document.createElement('canvas'); c.width = c.height = S;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(P.c, cx - half, cy - half, 2 * half, 2 * half, 0, 0, S, S);
    const d = ctx.getImageData(0, 0, S, S).data;
    const cardY = cardB === null ? -1 : (cardB - (cy - half)) / (2 * half) * S + 2;
    const cnt = [{}, {}], sums = [0, 0];
    for (let y = 0; y < S; y++) {
      if (y < cardY) continue;
      for (let x = 0; x < S; x++) {
        const dx = x - C, dy = y - C;
        if (dx * dx + dy * dy > R * R * 0.78 || (dx > 0.3 * R && dy > 0.4 * R) || y < 9) continue; // y<9 は鍵の札、右下は個数の札
        const k = (y * S + x) * 4;
        let p = [d[k], d[k + 1], d[k + 2]];
        if (locked) p = p.map((t) => Math.max(0, Math.min(255, (t - 127.5) / 0.5)));
        if (nearCream(p) < 12) continue; // 背景に近い画素は数えない
        const part = dy < 0 ? 0 : 1, n = colorName(p);
        cnt[part][n] = (cnt[part][n] ?? 0) + 1; sums[part]++;
      }
    }
    const top = (i) => {
      const r = Object.entries(cnt[i]).sort((a, b) => b[1] - a[1])[0];
      return r ? { name: r[0], pct: Math.round((r[1] / sums[i]) * 100) } : { name: 'なし', pct: 0 };
    };
    return { up: top(0), down: top(1) };
  }

  // 名札のポケモンの姿の画素を、Lab の色(明るさ・赤み・黄み)の並びにして返す(3つずつ並べた配列)。
  // 名札の白と円の地の色、下の20%(地面の影)は除く。2画素おきに数える
  function spriteLab(P, card) {
    const S = 96, W = P.W, h = card.b - card.a;
    const c = document.createElement('canvas'); c.width = c.height = S;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(P.c, W * 0.055, card.a + h * 0.08, W * 0.14, W * 0.14, 0, 0, S, S);
    const d = ctx.getImageData(0, 0, S, S).data;
    const at = (x, y) => { const k = (y * S + x) * 4; return [d[k], d[k + 1], d[k + 2]]; };
    const tally = {};
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const r = Math.hypot(x - 47.5, y - 47.5);
      if (r > 40 && r < 46) { const key = at(x, y).map((v) => v >> 3).join(); tally[key] = (tally[key] ?? 0) + 1; }
    }
    const top = Object.entries(tally).sort((a, b) => b[1] - a[1])[0];
    const circle = top ? top[0].split(',').map((v) => v * 8 + 4) : [255, 250, 224];
    const q = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const out = [];
    for (let y = 0; y < S * 0.8; y += 2) for (let x = 0; x < S; x += 2) {
      const p = at(x, y);
      if (q(p, [255, 255, 255]) < 22 || q(p, circle) < 22) continue;
      out.push(...Match.lab(p));
    }
    return out;
  }

  // きのみの絵の色の特徴(平均色の3つの数)。詳細画面では絵の下半分が名札に隠れるので、見えている上の部分だけを使う。
  // cx, cy は円の中心、R は円の半径(画素)。取れないときは null
  function berryFeatureAt(P, cx, cy, R) {
    const ctx = P.c.getContext('2d', { willReadFrequently: true });
    const x0 = Math.max(0, Math.round(cx - R)), y0 = Math.max(0, Math.round(cy - R));
    const d = ctx.getImageData(x0, y0, Math.min(Math.round(2 * R), P.W - x0), Math.min(Math.round(R * 0.8), P.H - y0));
    const bg = P.px(cx - R * 0.8, cy - R * 0.45);
    let n = 0;
    const sum = [0, 0, 0];
    for (let j = 0; j < d.height; j++) {
      for (let i = 0; i < d.width; i++) {
        const dx = x0 + i - cx, dy = y0 + j - cy;
        if (dx * dx + dy * dy > R * R) continue;
        const k = (j * d.width + i) * 4;
        if (Math.abs(d.data[k] - bg[0]) + Math.abs(d.data[k + 1] - bg[1]) + Math.abs(d.data[k + 2] - bg[2]) > 45) {
          n++; sum[0] += d.data[k]; sum[1] += d.data[k + 1]; sum[2] += d.data[k + 2];
        }
      }
    }
    return n > 30 ? sum.map((t) => Math.round(t / n)) : null;
  }

  // 詳細画面のきのみ(1枠目の食材の真上)。位置は食材の絵からの距離で決まる
  const berryFeature = (P, iy) => berryFeatureAt(P, 0.4946 * P.W, iy - P.W * 0.2074, P.W * 0.052);

  async function analyze(img) {
    let P = getPixels(img), loc = locate(P);
    if (!loc) { // 目印が見つからないとき、内容が中央の帯になっている画面(iPad など)は、その帯だけに切り出して探し直す
      const col = contentColumn(P);
      if (col) { P = getPixels(img, col); loc = locate(P); }
    }
    if (!loc) throw new Error('詳細画面の目印が見つかりません');
    const { W } = P;
    const { digits, jpn } = await getWorkers();
    const { card, skill, status, frameBottom } = loc;
    const res = { sub: [], subColor: [], clues: {}, warnings: [], icon: iconOf(P, card), pokeCrop: iconOf(P, card, 96), ingCrops: [null, null, null] };

    // 名前: 名札の下段で、緑の「Lv.xx」より右
    const h = card.b - card.a;
    const ny0 = card.a + h * 0.56, ny1 = card.a + h * 0.86;
    let nx = W * 0.2;
    for (let x = W * 0.2; x < W * 0.36; x++) {
      for (let y = ny0; y < ny1; y += 2) if (isTextGreen(P.px(x, y))) { nx = x; break; }
    }
    const name = await readName(jpn, cropText(P, nx + W * 0.008, ny0, W * 0.56, ny1));
    res.name = name.text;
    res.nameRetried = name.retried;

    // ポケモンのレベル: 名札の緑の「Lv. 23」の数字だけを読む
    const x0 = Math.round(W * 0.2), cols = [];
    for (let x = x0; x <= nx; x++) {
      let on = false;
      for (let y = ny0; y < ny1 && !on; y++) on = isTextGreen(P.px(x, y));
      cols.push(on);
    }
    const span = levelDigitSpan(cols);
    res.level = span ? await readLevel(P, digits, x0 + span[0], x0 + span[1], ny0, ny1, span[2]) : null;
    if (res.level === null) res.warnings.push('レベルを読めませんでした(入れてください)');

    // メインスキルのレベル: 枠の右上の「Lv.1」の数字だけを読む。見出しの下端からの距離は一定
    res.skillLevel = await readSkillLevel(P, digits, W * 0.893, skill.b + W * 0.1277);
    if (res.skillLevel === null) res.warnings.push('スキルレベルを読めませんでした(1〜8で入れてください)');

    // メインスキルの名前: 枠の左上の文字(「Lv.1」と同じ高さ)。種族を絞る手がかりに使う
    res.skillName = await readSkillName(P, jpn, skill);

    // サブスキル: 2列3段。メインスキルの枠の下端からの距離は説明文の行数によらない
    for (let i = 0; i < 5; i++) {
      const top = frameBottom + W * 0.0714 + Math.floor(i / 2) * W * 0.1575;
      const left = i % 2 === 0 ? W * 0.085 : W * 0.54;
      const cy = top + W * 0.045;
      res.subColor.push(buttonColor(P, left + W * 0.012, cy));
      res.sub.push(await ocr(jpn, cropText(P, left, cy - W * 0.024, left + W * 0.375, cy + W * 0.024)));
    }

    // 性格: 詳細ステータスの見出しからの距離が一定
    const ny = status.a + W * 0.187;
    res.nature = await ocr(jpn, cropText(P, W * 0.1, ny - W * 0.025, W * 0.46, ny + W * 0.025));

    // 食材: 文字がないので、個数と隣の枠との比較を手がかりとして返す(種族が決まってから判定する)
    const badgeY = skill.a - W * 0.3725;
    const badge = [0.541, 0.709, 0.873].map((f) => f * W);
    const icon = [0.4946, 0.660, 0.825].map((f) => f * W);
    const amount = [];
    for (const x of badge.slice(1)) {
      amount.push(await readAmount(P, digits, x, badgeY));
    }
    const iy = badgeY - W * 0.056;
    const stripTop = Math.max(card.b + W * 0.008, iy - W * 0.04);
    const stripBottom = iy + W * 0.05;
    const visible = stripBottom - stripTop > W * 0.012;
    res.clues = {
      amount,
      s21: visible ? similarity(P, icon[0], icon[1], stripTop, stripBottom) : null,
      s31: visible ? similarity(P, icon[0], icon[2], stripTop, stripBottom) : null,
      s32: similarity(P, icon[1], icon[2], iy - W * 0.04, stripBottom),
      // 2枠目・3枠目の食材の絵の、上下の主な色(1枠目は名札にかかることがあり、種族で決まるので使わない)。
      // 鍵の付いた枠(2枠目はLv30未満、3枠目はLv60未満)は、薄く表示されているので戻して数える。レベルが読めなければ鍵なしとみなす
      color: [1, 2].map((i) => iconColors(P, icon[i], iy + W * 0.005, W * 0.075, { locked: res.level !== null && res.level < (i === 1 ? 30 : 60) })),
      // ポケモンの姿の色(種族の候補を並べ替えるのに使う)
      sprite: spriteLab(P, card),
      // きのみの絵の色(確かなときだけ、タイプで絞るのに使う)
      berry: berryFeature(P, iy),
    };
    const ingCy = iy + W * 0.003;
    res.ingCrops = icon.map((cx, i) => (canCropIng(W, P.H, card.b, cx, ingCy, i, res.level, card.a) && !isFadedIng(P, cx, ingCy) ? ingCropOf(P, cx, ingCy) : null));
    return res;
  }

  // メインスキルの名前だけを読む(見本での確認用)
  async function readSkillNameOnly(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((ok, ng) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ng(new Error('画像を開けませんでした')); im.src = url; });
      let P = getPixels(img), loc = locate(P);
      if (!loc) { const col = contentColumn(P); if (col) { P = getPixels(img, col); loc = locate(P); } }
      if (!loc) return null;
      return await readSkillName(P, (await getWorkers()).jpn, loc.skill);
    } finally { URL.revokeObjectURL(url); }
  }

  async function read(file) {
    const url = URL.createObjectURL(file);
    try {
      // img.decode() はタブが裏にあると止まることがあるので onload で待つ
      const img = await new Promise((ok, ng) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ng(new Error('画像を開けませんでした')); im.src = url; });
      return await analyze(img);
    } finally { URL.revokeObjectURL(url); }
  }

  return { read, readName, readSkillNameOnly, contentColumn, iconFeature, iconColors, spriteLab, berryFeatureAt, berryFeature, analyze, locate, getPixels, startWorker, levelDigitSpan, canCropIng, isFadedIng, ingCropOf, isPrepared: () => prepared };
})();
