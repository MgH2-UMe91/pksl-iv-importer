// 画面と状態
'use strict';

const LEVELS = [30, 50, 60, 70, 80];
const SKILL_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8];
const $ = (id) => document.getElementById(id);

const state = { rows: [], bulkLevel: null, bulkSkill: null, bulkSeed: false, bulkEvolve: false, bulkRibbon: null, bulkSpecies: '', nextId: 1 }; // bulkLevel と bulkSkill が null なら読み取った値を使う

// 3の一覧に入っていない行(BOX の編集欄で開いている1匹)。rowOf で見つけられるようにここに登録する
const extraRows = new Map();
let importModalId = null; // 取込み画面の編集モーダルで開いている行の id
const rowEl = (row) => document.querySelector(`.row[data-id="${row.id}"]`);

function newRow(image = null) {
  return {
    id: state.nextId++, image,
    nickname: '', species: '', level: NaN, readLevel: null, manualLevel: null, skillLevel: '', readSkill: '', manualSkill: null, skillFixed: false, // skillFixed: 一括のスキルLvを選んだあとに手で直した(一括より優先する)
    ing: ['', '', ''], origIng: ['', '', ''], ingCrops: [null, null, null], pokeCrop: null,
    nature: '', sub: ['', '', '', '', ''], shiny: false, mint: false, ribbon: 0, seed: false, base: null, picked: false,
    versatile: '',    // ミュウの選んだメインスキル(Match.VERSATILE の12種)。スクショからは読めないので手で選ぶ。'' は未選択
    low: new Set(), candidates: [], clues: null, icon: '', notes: [],
    skillRead: '',    // スクショから読んだメインスキル名(種族から引いた名前との食い違いを調べる)
    shown: '',        // スクショに写っている種族。進化を選んでも変わらない(見本の保存と「進化する」の基準)
    evoFrom: '',      // shown がない行(名前の読みがあやふやな行など)の、進化させる前の種族。外したときに戻す先と、段数の数え始め
    evoOff: false,    // この行だけ「進化する」を外した(「全員進化させる」より優先する。一括を押し直すと消える)
    pending: false,   // 「進化する」を入れたが、分岐があって進化先が決まっていない
  };
}

// 読み取り結果を辞書に照合して行に入れる
function applyReading(row, read) {
  const sp = Match.species(read.name);
  row.species = sp.species;
  row.shown = sp.confidence === 'high' ? sp.species : '';
  row.nickname = sp.nickname;
  row.candidates = sp.candidates;
  if (sp.confidence === 'low') row.low.add('species');
  if (!sp.species && !sp.nickname) row.low.add('nickname'); // 名前を読めなかった。どの個体か見分けられるよう確認を促す
  if (read.nameRetried && sp.nickname) row.low.add('nickname'); // 読み直して読めた名前は誤読があり得る(「時雨」が「時十」など)

  const take = (key, m) => { if (m.confidence === 'low') row.low.add(key); return m.value; };
  row.nature = take('nature', Match.nature(read.nature));
  if (!row.nature) row.low.add('nature'); // 読めなかったときも印を付ける(空のままでは出力できない)
  row.sub = read.sub.map((t, i) => take(`sub${i}`, Match.subskill(t, read.subColor[i])));
  row.readLevel = read.level ?? null;
  if (read.level === null) row.low.add('level'); // 読めない、または範囲外のときは空欄にして印を付ける
  row.skillRead = read.skillName ?? '';
  row.skillLevel = row.readSkill = read.skillLevel ?? '';
  row.manualSkill = null;
  if (read.skillLevel === null) row.low.add('skillLevel'); // 読めないときは黄色にして確認を促す
  row.clues = read.clues;
  row.icon = read.icon;
  row.pokeCrop = read.pokeCrop ?? null;
  row.ingCrops = read.ingCrops ?? [null, null, null];
  row.notes = [...read.warnings];
  pickForm(row, sp.confidence === 'high');
  guessSpecies(row, read);
  applyIngredients(row);
  row.origIng = [...row.ing];
}

// 名前が同じで姿だけ違う種族(ガーディ / ガーディ(ヒスイ) など)は、名前だけでは決まらない。
// 読み取った名前で決めた種族のメインスキルが、読み取ったスキル名と食い違うとき、同じ名前の姿のうち、スキルが合うものがちょうど1つならそれにする(印を付けて確認を促す)
function pickForm(row, sure) {
  if (!row.species || !row.skillRead || Match.skillInfo(row.species, row.skillRead).state !== 'mismatch') return;
  const base = (n) => n.replace(/\(.*$/, '');
  const hit = POKEMON.filter((p) => base(p.name) === base(row.species) && p.name !== row.species && Match.skillInfo(p.name, row.skillRead).state === 'ok');
  if (hit.length !== 1) return;
  const from = row.species;
  row.species = hit[0].name;
  if (sure && row.shown === from) row.shown = row.species;
  row.low.add('species');
  row.notes = [...row.notes, `メインスキルから「${row.species}」の姿と判断しました(名前は「${from}」と読めました)。違うときはポケモンの欄で選び直してください`];
}

// 種族名が画面に出ない個体(ニックネームなど)の種族を、メインスキルと食材の手がかりから推定する。
// 系統が1つなら最終進化形を入れる(印を付けて確認を促す)。ほかの系統も残るときは、候補を食材の絵が合う順に出して選んでもらう
function guessSpecies(row, read) {
  if (row.species || row.candidates.length) return;
  const g = Match.guessSpecies(read.skillName, read.clues, { shiny: row.shiny });
  if (g.kind === 'single') {
    row.species = g.species;
    row.low.add('species');
    row.notes.push(`ニックネームの個体なので、メインスキルと食材から「${g.species}」と推定しました。違うときはポケモンの欄で選び直してください`);
  } else if (g.kind === 'choose') {
    row.candidates = g.options;
    row.notes.push(`メインスキルと食材から、ポケモンの候補を${g.options.length}種に絞りました。ポケモンの欄を押して選んでください`);
  }
}

// 種族が決まったら、読み取った手がかりからその種族の食材を判定する
function applyIngredients(row) {
  const { ing, low } = Match.ingredients(row.species, row.clues);
  row.ing = ing;
  row.low.delete('ing');
  if (low.length) row.low.add('ing');
}

// long: 名前が長い選択欄。狭い画面では1列に広げて、名前の全体を読めるようにする
function selectField(label, key, value, options, long = false) {
  const list = value && !options.includes(value) ? [value, ...options] : options;
  const opts = ['', ...list].map((o) => `<option value="${esc(o)}"${o === value ? ' selected' : ''}>${esc(o) || '(なし)'}</option>`).join('');
  return `<label class="field${long ? ' long' : ''}" data-key="${key}"><span>${label}</span><select data-edit="${key}">${opts}</select></label>`;
}

// 一緒に眠った時間のリボン(時間)。0 はなし
const RIBBONS = [0, 200, 500, 1000, 2000];
const RIBBON_LABELS = { 0: '200時間未満', 200: '200〜500時間', 500: '500〜1000時間', 1000: '1000〜2000時間', 2000: '2000時間以上' }; // CSV には各段階の下限の時間(0/200/500/1000/2000)を入れる

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function comboHtml(ing, amt) {
  return ing.map((g, i) => (g
    ? `<span class="slot"><span class="pic"><span class="ico">${typeof PicStore !== 'undefined' ? PicStore.ingHtml(g) : INGREDIENT_ICONS[g]}</span><b>×${amt?.[i] ?? '?'}</b></span><small>${esc(g)}</small></span>`
    : '<span class="slot"><span class="pic">−</span><small>未選択</small></span>')).join('');
}

function ingredientField(row, own) {
  const p = Match.find(row.species);
  if (!p) return '<div class="field wide"><span>食材</span><p class="hint">ポケモンを選ぶと選べます</p></div>';
  // 幻のポケモンは組み合わせが多いので枠ごとに選ぶ
  if (p.myth) return [0, 1, 2].map((i) => selectField(`食材${i + 1}`, `ing${i}`, row.ing[i], own, true)).join('');
  const combos = Match.combos(row.species);
  const now = combos.find((c) => c.ing.join() === row.ing.join());
  return `<div class="field wide" data-key="ing"><span>食材</span>
    <button class="combo" type="button" data-combo-open aria-haspopup="listbox">${comboHtml(row.ing, now?.amt ?? combos[0].amt.slice(0, 1))}</button>
  </div>`;
}

function showCombos(button, row) {
  closeChoices();
  const ul = document.createElement('ul');
  ul.className = 'choices combo-list';
  ul.setAttribute('role', 'listbox');
  Match.combos(row.species).forEach((c) => {
    const li = document.createElement('li');
    li.setAttribute('role', 'option');
    li.setAttribute('aria-selected', String(c.ing.join() === row.ing.join()));
    li.innerHTML = comboHtml(c.ing, c.amt);
    li.addEventListener('click', () => {
      row.ing = c.ing;
      row.origIng = [...c.ing];
      row.low.delete('ing');
      closeChoices();
      renderRow(row);
    });
    ul.append(li);
  });
  button.parentElement.append(ul);
}

// メインスキルの名前。種族から引いた名前を出す。引けないときや読んだ名前と食い違うときは、確定のようには出さない
function skillNameHtml(row) {
  // ミュウ(オールマイティー)は、ゲームで選んだスキルを12種から選ぶ。スクショからは読めない。未選択なら CSV のメインスキルは空欄
  if (Match.isVersatile(row.species)) {
    const v = Match.versatileOf(row.versatile);
    const opts = ['', ...Match.VERSATILE].map((o) => `<option value="${esc(o)}"${o === v ? ' selected' : ''}>${esc(o) || '未選択'}</option>`).join('');
    return `<select class="sk-select" data-edit="versatile" aria-label="ミュウが選んだメインスキル">${opts}</select><small class="sk-note">スクショからは読めないので、ゲームで選んだスキルを選んでください(未選択なら空欄で出力)</small>`;
  }
  const i = Match.skillInfo(row.species, row.skillRead);
  // 種族が決まっていなくても、スクショから読めた名前があればそれを出す(種族を選ぶと、種族のスキルと突き合わせる)
  if (i.state === 'none' && Match.skillOf(row.skillRead)) {
    const read = String(row.skillRead).replace(/[$¥].*$/, '').trim();
    return `<output class="sk-val">${esc(read)}</output><small class="sk-note">スクショから読み取った名前です</small>`;
  }
  const note = { none: 'ポケモンを選ぶと出ます', unknown: 'この種族のスキルはデータにありません', mismatch: `スクショでは「${i.read}」でした。ポケモンを見直してください` }[i.state];
  return `<output class="sk-val${i.state === 'ok' ? '' : ' sk-none'}">${esc(i.state === 'ok' || i.state === 'mismatch' ? i.name : '—')}</output>${note ? `<small class="sk-note${i.state === 'mismatch' ? ' sk-warn' : ''}">${esc(note)}</small>` : ''}`;
}

// 進化の選択。系統に複数の種族があるときだけ出す。「進化する」は、スクショの種族から最終進化形へ切り替える
function evolutionField(row) {
  const names = Match.line(row.species);
  if (names.length < 2) return '';
  const opts = names.map((n) => `<option value="${esc(n)}"${n === row.species ? ' selected' : ''}>${esc(n)}</option>`).join('');
  const from = evoBase(row);
  const canEvolve = Match.descendants(from).length > 0;
  const on = Match.descendants(from).includes(row.species) || row.pending;
  return `<div class="field evo${row.pending ? ' missing' : ''}" data-key="evolution">
      <select data-evo aria-label="進化の系統から選ぶ">${opts}</select>
      <label class="check"><input type="checkbox" data-evolve${on ? ' checked' : ''}${canEvolve ? '' : ' disabled'}>進化する</label>
    </div>`;
}

// サマリーカード用のサブスキル略称(全17種)
const SUB_SHORT = {
  'きのみの数S': 'きのみS', 'ゆめのかけらボーナス': 'ゆめボ', 'げんき回復ボーナス': 'げんボ',
  'おてつだいボーナス': 'おてボ', 'リサーチEXPボーナス': 'リサボ', '睡眠EXPボーナス': '睡眠EXP',
  'スキルレベルアップS': 'スキレベS', 'スキルレベルアップM': 'スキレベM',
  'スキル確率アップS': 'スキ確S', 'スキル確率アップM': 'スキ確M',
  'おてつだいスピードS': 'おてスピS', 'おてつだいスピードM': 'おてスピM',
  '食材確率アップS': '食S', '食材確率アップM': '食M',
  '最大所持数アップS': '所持S', '最大所持数アップM': '所持M', '最大所持数アップL': '所持L',
};
const shortSub = (s) => SUB_SHORT[s] || s;

// サマリーカード用の性格補正1文字略称
const NATURE_STAT_SHORT = {
  'おてつだいスピード': '速',
  '食材おてつだい確率': '食',
  'メインスキル発生確率': 'ス',
  'EXP獲得量': 'E',
  'げんき回復量': '元',
};
function natureFxShort(nature) {
  const fx = typeof Box !== 'undefined' ? Box.natureEffect(nature) : null;
  if (!fx) return null;
  return { up: NATURE_STAT_SHORT[fx.up] || fx.up, down: NATURE_STAT_SHORT[fx.down] || fx.down };
}
function natureFxShortHtml(nature) {
  const fx = natureFxShort(nature);
  if (!fx) return '';
  return `<span class="rc-fx"><span class="fx-up">${esc(fx.up)}↑</span><span class="fx-down">${esc(fx.down)}↓</span></span>`;
}

function subColorClass(s) {
  if (SUBSKILL_COLORS.gold.includes(s)) return 'gold';
  if (SUBSKILL_COLORS.blue.includes(s)) return 'blue';
  return '';
}

function rowNeedsAttention(row, errors) {
  if (errors.length > 0 || row.pending || row.evoBranch) return true;
  if (Match.skillInfo(row.species, row.skillRead).state === 'mismatch') return true;
  for (const k of row.low) {
    if (k === 'level' && state.bulkLevel !== null) continue;
    return true;
  }
  return false;
}

// スクショから読んだ行は名札の絵。手入力の行は BOX と同じ絵(スクショ表示で覚えた絵があればそれ、なければ色のアイコン。色違いも)
function cardThumbHtml(row) {
  if (row.icon || row.image) return `<img src="${esc(row.icon || row.image)}" alt="">`;
  if (!row.species) return '<span class="noimg">画像なし</span>';
  const src = typeof PicStore !== 'undefined' ? PicStore.pokeSrc(row.species, row.shiny) : null;
  if (src) return `<img src="${esc(src)}" alt="" decoding="async">`;
  return typeof BoxUi !== 'undefined' ? BoxUi.iconSvg(row.species, row.shiny) : '<span class="noimg">画像なし</span>';
}

// 3の一覧に出すコンパクトなサマリーカード(タップで編集モーダルを開く)
function rowCardHtml(row, errors) {
  const ingHtml = (g) => (typeof PicStore !== 'undefined' ? PicStore.ingHtml(g) : INGREDIENT_ICONS[g] ?? '');
  const lvLow = row.low.has('level') && state.bulkLevel === null;
  const lvTxt = Number.isNaN(row.level) ? 'Lv.?' : `Lv.${row.level}`;
  const skInfo = Match.skillInfo(row.species, row.skillRead);
  const skName = Match.isVersatile(row.species)
    ? (Match.versatileOf(row.versatile) || 'メインスキル未選択')
    : (skInfo.state === 'ok' || skInfo.state === 'mismatch' ? skInfo.name : '');
  const skTxt = skName ? `${skName}${row.skillLevel !== '' ? ` Lv.${row.skillLevel}` : ''}` : (row.skillLevel !== '' ? `スキルLv.${row.skillLevel}` : '');
  const badges = [
    row.shiny ? '✨色違い' : '',
    row.mint ? 'ミント' : '',
    row.seed ? '銀種' : '',
    row.ribbon ? RIBBON_LABELS[row.ribbon] : '',
  ].filter(Boolean);
  const need = rowNeedsAttention(row, errors);
  const tags = row.sub.map((s, i) => {
    if (!s) return '';
    const cls = `rc-tag ${subColorClass(s)}${row.low.has(`sub${i}`) ? ' low' : ''}`;
    return `<span class="${cls}">${esc(shortSub(s))}</span>`;
  }).filter(Boolean).join('');
  const natChip = `<span class="rc-nat-chip${row.low.has('nature') || !row.nature ? ' low' : ''}">${row.nature ? esc(row.nature) : '(性格なし)'}</span>`;
  const natFx = natureFxShortHtml(row.nature);
  return `
    <div class="rc-top">
      <div class="rc-thumb">${cardThumbHtml(row)}</div>
      <div class="rc-main">
        <div class="rc-l1">
          <b class="${row.species ? '' : 'rc-miss'}">${row.species ? esc(row.species) : '(種族未選択)'}</b>
          ${row.nickname ? `<span class="rc-nick">${esc(row.nickname)}</span>` : ''}
          <span class="rc-lv${lvLow || Number.isNaN(row.level) ? ' low' : ''}">${lvTxt}</span>
          ${need ? '<span class="rc-pill">要確認</span>' : ''}
          <span class="rc-chev" aria-hidden="true">›</span>
        </div>
        <div class="rc-l2">
          <span class="rc-ings${row.low.has('ing') ? ' low' : ''}">${row.ing.map((g) => (g ? `<span class="ico xs">${ingHtml(g)}</span>` : '<span class="ico xs none">−</span>')).join('')}</span>
          ${skTxt ? `<span class="rc-sk${skInfo.state === 'mismatch' ? ' low' : ''}">${esc(skTxt)}</span>` : ''}
          ${badges.length ? `<span class="rc-badges">${esc(badges.join('・'))}</span>` : ''}
        </div>
        <div class="rc-nat-row">${natChip}${natFx}</div>
      </div>
    </div>
    ${tags ? `<div class="rc-tags">${tags}</div>` : ''}
    ${errors.length ? `<p class="rc-err">${esc(errors[0])}</p>` : ''}`;
}

// 取込み画面の編集モーダルの中身(BOX編集モーダルと同じコンパクト配置)
function rowHtml(row) {
  const own = Match.ingredientsOf(row.species) ?? INGREDIENTS;
  const lv = Number.isNaN(row.level) ? '' : row.level;
  const branchNote = row.evoBranch
    ? '<div class="evo-branch-note"><span>進化先が2つ以上あるため、そのままにしています。上の欄から選んでください。</span></div>'
    : '';
  return `
    <div class="sheet-pair">
      <div class="field" data-key="species"><span>ポケモン</span>
        <input type="text" data-species value="${esc(row.species)}" placeholder="名前で検索" autocomplete="off">
      </div>
      <label class="field" data-key="nickname"><span>ニックネーム</span>
        <input type="text" data-edit="nickname" value="${esc(row.nickname)}" placeholder="なし" autocomplete="off">
      </label>
    </div>
    ${evolutionField(row)}${branchNote}
    <div class="import-lv-nat">
      <label class="field" data-key="level"><span>Lv</span><input type="number" data-edit="level" min="1" max="100" value="${lv}" inputmode="numeric"></label>
      ${selectField('性格', 'nature', row.nature, NATURES)}
    </div>
    <div class="sheet-ing">${ingredientField(row, own)}</div>
    <div class="sheet-sec">
      <div class="skill-row">
        <div class="field skill-name" data-key="skillName"><span>メインスキル</span><div class="sk-body" data-skill-name>${skillNameHtml(row)}</div></div>
        <label class="field" data-key="skillLevel"><span>スキルLv</span><input type="number" data-edit="skillLevel" min="1" max="8" value="${row.skillLevel}" inputmode="numeric"></label>
      </div>
      <div class="sub-grid">
        ${row.sub.map((s, i) => selectField(`Lv${[10, 25, 50, 75, 100][i]}`, `sub${i}`, s, SUBSKILLS)).join('')}
        <div class="import-seed-slot"><label class="check"><input type="checkbox" data-edit="seed"${row.seed ? ' checked' : ''}>銀種を使う</label></div>
      </div>
      <p class="seed-note note" hidden></p>
    </div>
    <div class="sheet-sec">
      <div class="sheet-tail-row">
        <label class="field" data-key="ribbon"><span>眠った時間</span><select data-edit="ribbon">${RIBBONS.map((h) => `<option value="${h}"${h === row.ribbon ? ' selected' : ''}>${RIBBON_LABELS[h]}</option>`).join('')}</select></label>
        <div class="checks"><label class="check"><input type="checkbox" data-edit="shiny"${row.shiny ? ' checked' : ''}>色違い</label><label class="check"><input type="checkbox" data-edit="mint"${row.mint ? ' checked' : ''}>ミント</label></div>
      </div>
    </div>
    <ul class="messages"></ul>`;
}

function syncImportModalHeader(row) {
  const idx = state.rows.indexOf(row);
  $('import-sheet-title').textContent = row.species
    ? `${row.species}${row.nickname ? ` (${row.nickname})` : ''}`
    : (row.nickname || '(種族未選択)');
  $('import-sheet-pos').textContent = idx >= 0 ? `${idx + 1} / ${state.rows.length}` : '';
  const thumb = row.image
    ? `<a href="${row.image}" target="_blank" rel="noopener" title="元のスクショを開く"><img src="${row.icon || row.image}" alt="元のスクショを開く"></a>`
    : cardThumbHtml(row);
  $('import-sheet-thumb').innerHTML = thumb;
  $('import-sheet-prev').disabled = idx <= 0;
  $('import-sheet-next').disabled = idx < 0 || idx >= state.rows.length - 1;
}

function loadImportModalRow(row) {
  importModalId = row.id;
  const host = $('import-sheet-row');
  host.dataset.id = row.id;
  host.innerHTML = rowHtml(row);
  refreshRow(row, host);
  syncImportModalHeader(row);
  $('import-sheet').querySelector('.sheet-scroll').scrollTop = 0;
}

function openImportModal(id) {
  const row = state.rows.find((r) => r.id === id);
  if (!row) return;
  loadImportModalRow(row);
  document.documentElement.classList.add('modal-open');
  const d = $('import-sheet');
  if (!d.open) {
    if (typeof d.showModal === 'function') d.showModal();
    else d.setAttribute('open', '');
  }
  $('import-sheet-close').focus({ preventScroll: true });
}

function finishImportModal() {
  if (importModalId === null) return;
  const lastId = importModalId;
  importModalId = null;
  closeChoices();
  const host = $('import-sheet-row');
  host.removeAttribute('data-id');
  host.innerHTML = '';
  document.documentElement.classList.remove('modal-open');
  refresh();
  // 最後に開いていた個体のカードへフォーカスを戻す(‹ › で移ったときも、その個体のカード)
  const card = $('rows').querySelector(`[data-card="${lastId}"]`);
  if (card) card.focus({ preventScroll: true });
}

function closeImportModal() {
  const d = $('import-sheet');
  if (typeof d.close === 'function' && d.open) d.close();
  else d.removeAttribute('open');
  finishImportModal();
}

function moveImportModal(delta) {
  const idx = state.rows.findIndex((r) => r.id === importModalId);
  const next = state.rows[idx + delta];
  if (next) loadImportModalRow(next);
}

function removeImportRow(row) {
  const idx = state.rows.indexOf(row);
  if (idx < 0) return;
  if (row.image) URL.revokeObjectURL(row.image);
  state.rows.splice(idx, 1);
  const card = $('rows').querySelector(`[data-card="${row.id}"]`);
  if (card) card.remove();
  if (importModalId === row.id) {
    const next = state.rows[idx] ?? state.rows[idx - 1];
    if (next) loadImportModalRow(next);
    else closeImportModal();
  }
  refresh();
}

function addRow(row) {
  Install.dismiss();
  row.level = levelOf(row);
  row.skillLevel = skillLevelOf(row);
  if (state.bulkEvolve) applyBulkEvolve(row, true);
  if (state.bulkSeed) Match.setSeed(row, true);
  if (state.bulkRibbon !== null) row.ribbon = state.bulkRibbon;
  state.rows.push(row);
  const el = document.createElement('div');
  el.className = 'row-card';
  el.dataset.card = row.id;
  el.setAttribute('role', 'button');
  el.tabIndex = 0;
  $('rows').append(el);
  refresh();
}

function renderRow(row) {
  if (extraRows.has(row.id) && typeof BoxUi !== 'undefined') {
    const el = rowEl(row);
    if (el) el.innerHTML = BoxUi.sheetHtml(row);
  } else if (importModalId === row.id) {
    $('import-sheet-row').innerHTML = rowHtml(row);
    syncImportModalHeader(row);
  }
  touch(row);
}

// 1行を直したあとの更新。3の行なら全体、BOX の編集欄の行ならその行だけ
function touch(row) {
  if (extraRows.has(row.id)) {
    refreshRow(row, rowEl(row));
    if (typeof BoxUi !== 'undefined') BoxUi.afterEdit(row);
  } else refresh();
}

// ---------- 種族が決まっていない個体の一括選択 ----------
const unresolvedRows = () => state.rows.filter((r) => !r.species);

// 選んだ個体すべてに同じ種族を入れる。1匹ずつ選んだときと同じ状態になる(食材などはそのあと選べる)
function applySpecies(rows, name) {
  for (const row of rows) {
    row.picked = false;
    setSpecies(row, name);
  }
}

function updateBulkApply() {
  const n = unresolvedRows().filter((r) => r.picked).length;
  const name = state.bulkSpecies;
  $('unresolved-apply').disabled = !(n > 0 && Match.find(name));
  $('unresolved-apply').textContent = n > 0 ? `${n}匹に適用` : '適用';
  $('unresolved-pick-count').textContent = `${n} / ${unresolvedRows().length}匹`;
}

let unresolvedSignature = '';
function renderUnresolved() {
  const list = unresolvedRows();
  $('unresolved').hidden = list.length === 0;
  if (!list.length) { unresolvedSignature = ''; return; }
  // 他の欄を編集するたびに作り直さない(検索欄の入力やスクロールを保つ)
  const signature = list.map((r) => `${r.id}:${r.picked}:${r.nickname}`).join('|');
  if (signature !== unresolvedSignature) {
    unresolvedSignature = signature;
    $('unresolved-list').innerHTML = list.map((r) => `
      <li><label>
        <input type="checkbox" data-pick="${r.id}"${r.picked ? ' checked' : ''}>
        ${r.icon ? `<img src="${r.icon}" alt="">` : '<span class="noimg">画像なし</span>'}
        <span class="nick">${r.nickname ? esc(r.nickname) : '(ニックネームなし)'}</span>
      </label></li>`).join('');
  }
  updateBulkApply();
}

function showBulkChoices(input) {
  closeChoices();
  const names = Match.search(input.value);
  if (!names.length) return;
  const ul = document.createElement('ul');
  ul.className = 'choices';
  for (const n of names) {
    const li = document.createElement('li');
    li.textContent = n;
    li.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      closeChoices();
      input.value = n;
      state.bulkSpecies = n;
      updateBulkApply();
    });
    ul.append(li);
  }
  input.parentElement.append(ul);
}

// 1行の表示を整える(印・色・銀種の説明・注意とエラー)。エラーの一覧を返す
function refreshRow(row, el) {
  const { errors, warnings } = Match.checkRow(row);
  for (const f of el.querySelectorAll('[data-key]')) {
    // レベルの印は「読取」のときだけ。一括の値を選んだら、その値が入っている
    f.classList.toggle('low', row.low.has(f.dataset.key) && !(f.dataset.key === 'level' && state.bulkLevel !== null && !extraRows.has(row.id)));
    const sub = /^sub(\d)$/.exec(f.dataset.key); // 青・金のサブスキルは選択欄の値に合わせて色を付ける
    if (sub) for (const c of ['blue', 'gold']) f.classList.toggle(c, SUBSKILL_COLORS[c].includes(row.sub[sub[1]]));
  }
  const changed = row.seed ? row.sub.map((s, k) => (s !== row.base[k] ? `${row.base[k]}→${s.slice(-1)}` : '')).filter(Boolean) : [];
  const seedNote = el.querySelector('.seed-note');
  seedNote.hidden = !row.seed;
  seedNote.textContent = changed.length ? `銀種で変わる: ${changed.join('、')}` : '銀種を使っても変わりません。';
  el.querySelector('[data-key="species"]').classList.toggle('missing', !row.species);
  const skillBox = el.querySelector('[data-skill-name]');
  if (skillBox) {
    skillBox.innerHTML = skillNameHtml(row);
    skillBox.closest('.skill-name').classList.toggle('low', Match.skillInfo(row.species, row.skillRead).state === 'mismatch');
  }
  const notes = [...row.notes.map((t) => ['warning', t]), ...warnings.map((t) => ['warning', t]), ...errors.map((t) => ['error', t])];
  el.querySelector('.messages').innerHTML = notes.map(([c, t]) => `<li class="${c}">${esc(t)}</li>`).join('');
  return errors;
}

function refresh() {
  renderUnresolved();
  const has = state.rows.length > 0;
  for (const id of ['level-section', 'list-section', 'export-section']) $(id).hidden = !has;

  const problems = [];
  state.rows.forEach((row, i) => {
    const { errors } = Match.checkRow(row);
    for (const e of errors) problems.push(`${i + 1}匹目: ${e}`);
    const card = $('rows').querySelector(`[data-card="${row.id}"]`);
    if (card) {
      // 変わったカードだけ描き直す(入力のたびに全カードの絵を作り直すと、300匹で1文字ごとに0.5秒以上止まった)
      const html = rowCardHtml(row, errors);
      if (card._html !== html) { card.innerHTML = html; card._html = html; }
      card.classList.toggle('has-low', rowNeedsAttention(row, errors));
      card.classList.toggle('has-err', errors.length > 0);
    }
    if (importModalId === row.id) {
      refreshRow(row, $('import-sheet-row'));
      syncImportModalHeader(row);
    }
  });

  const bulk = $('seed-all');
  bulk.checked = has && state.rows.every((r) => r.seed);
  bulk.indeterminate = state.rows.some((r) => r.seed) && !bulk.checked;

  const common = has && state.rows.every((r) => r.ribbon === state.rows[0].ribbon) ? state.rows[0].ribbon : null;
  $('ribbon-all').value = common === null ? '' : String(common); // 行ごとに違うときは「1匹ずつ指定」を出す

  const ok = has && problems.length === 0;
  $('summary').textContent = ok ? `${state.rows.length}匹を出力できます。` : `${state.rows.length}匹のうち、直す項目が${problems.length}件あります。`;
  $('problems').innerHTML = problems.map((p) => `<li>${esc(p)}</li>`).join('');
  $('copy').disabled = $('save').disabled = !ok;
  // 直す項目が残っている間は中身も出さない
  $('preview').value = ok ? Csv.build(state.rows) : '';
  if (typeof BoxUi !== 'undefined') BoxUi.renderSave(ok);
}

// 行に入れるレベル。一括の値を選んでいればそれ、「読取」なら手で直した値、なければ読み取った値。どれもなければ空欄
const levelOf = (row) => state.bulkLevel ?? row.manualLevel ?? row.readLevel ?? NaN;

function setLevel(level) {
  state.bulkLevel = level;
  for (const row of state.rows) row.level = levelOf(row);
  for (const b of $('levels').children) b.classList.toggle('selected', b.dataset.level === String(level));
  if (importModalId !== null) {
    const r = state.rows.find((x) => x.id === importModalId);
    if (r) $('import-sheet-row').innerHTML = rowHtml(r);
  }
  refresh();
}

function setSeedAll(on) {
  state.bulkSeed = on;
  for (const row of state.rows) Match.setSeed(row, on);
  if (importModalId !== null) {
    const r = state.rows.find((x) => x.id === importModalId);
    if (r) $('import-sheet-row').innerHTML = rowHtml(r);
  }
  refresh();
}

function setRibbonAll(hours) {
  state.bulkRibbon = hours;
  for (const row of state.rows) row.ribbon = hours;
  if (importModalId !== null) {
    const r = state.rows.find((x) => x.id === importModalId);
    if (r) $('import-sheet-row').innerHTML = rowHtml(r);
  }
  refresh();
}

// 進化させる前の種族(進化の段数を数え始める種族。「進化する」を外すとここに戻る)
const evoBase = (row) => [row.shown, row.evoFrom].find((n) => Match.find(n)) ?? row.species;

// 行に入れるスキルレベル。一括のあとで手で直した値 → 一括の値 → 手で直した値 → 読み取った値+進化した段数 の順
function skillLevelOf(row) {
  if (!extraRows.has(row.id) && state.bulkSkill !== null && !row.skillFixed) return state.bulkSkill;
  if (row.manualSkill !== null) return row.manualSkill;
  // 進化前に選び直したとき、段数の分を引くのは BOX の個体だけ。3の行の値はスクショに写っている値で、
  // 選び直しは種族の訂正(推定で入った最終進化形を直すなど)のことが多いので、引かない
  return Import.evolvedSkill(evoBase(row), row.species, row.readSkill, extraRows.has(row.id));
}

function setSkillLevel(level) {
  state.bulkSkill = level;
  for (const row of state.rows) {
    row.skillFixed = false;
    row.skillLevel = skillLevelOf(row);
  }
  $('skill-level-all').value = level === null ? '' : String(level);
  if (importModalId !== null) {
    const r = state.rows.find((x) => x.id === importModalId);
    if (r) $('import-sheet-row').innerHTML = rowHtml(r);
  }
  refresh();
}

function applyBulkEvolve(row, on) {
  const from = evoBase(row);
  if (!on) {
    row.pending = false;
    row.evoBranch = false;
    row.low.delete('evolution');
    if (Match.find(from)) evolveTo(row, from, false);
    else row.skillLevel = skillLevelOf(row);
    return;
  }
  if (!from || !Match.find(from)) return;
  const finals = Match.finals(from);
  if (finals.length === 1) {
    evolveTo(row, finals[0], false);
  } else if (finals.includes(row.species)) {
    row.skillLevel = skillLevelOf(row); // 分かれ道の進化先を手で選んである。選んだ種族のまま
  } else {
    row.species = from;
    row.pending = false;
    row.evoBranch = true;
    row.low.add('evolution');
    row.skillLevel = skillLevelOf(row);
  }
}

function setEvolveAll(on) {
  state.bulkEvolve = on;
  for (const row of state.rows) {
    row.evoOff = false;
    applyBulkEvolve(row, on);
  }
  if (importModalId !== null) {
    const r = state.rows.find((x) => x.id === importModalId);
    if (r) $('import-sheet-row').innerHTML = rowHtml(r);
  }
  refresh();
}

// 進化の系統から選ぶ。食材の名前は引き継ぎ、新しい種族に合わないものだけ空にする
function evolveTo(row, name, doRender = true) {
  if (!Match.find(row.shown) && !row.evoFrom) row.evoFrom = row.species;
  row.species = name;
  row.pending = false;
  row.evoBranch = false;
  row.low.delete('evolution');
  row.skillLevel = skillLevelOf(row);
  const p = Match.find(name);
  const own = p.myth ?? p.ing;
  row.ing = row.ing.map((g) => (own.includes(g) ? g : ''));
  if (!p.myth) row.ing[0] = p.ing[0];
  else row.ing = Match.fillMyth(name, row.ing);
  if (row.ing[1] && row.ing[1] === p.ing[2]) row.ing[1] = '';
  if (doRender) renderRow(row);
}

// 「進化する」。分岐がなければ最終進化形へ、あれば進化先を選ぶまで出力を止める。外すとスクショの種族に戻る
function setEvolve(row, on) {
  const from = evoBase(row);
  if (!on) { row.pending = false; evolveTo(row, from); return; }
  const finals = Match.finals(from);
  if (finals.length === 1) evolveTo(row, finals[0]);
  else { row.pending = true; row.species = from; row.skillLevel = skillLevelOf(row); renderRow(row); }
}

function setSpecies(row, name) {
  row.species = name;
  row.shown = name;
  row.evoFrom = '';
  row.skillLevel = skillLevelOf(row); // 種族の訂正では足さない。訂正の前に進化で足した分は、読み取った値に戻る
  row.pending = false;
  row.evoBranch = false;
  row.low.delete('species');
  row.low.delete('evolution');
  row.candidates = [];
  const p = Match.find(name);
  if (p) {
    if (row.clues) applyIngredients(row);
    else {
      const own = p.myth ?? p.ing;
      row.ing = row.ing.map((g) => (own.includes(g) ? g : ''));
      if (!p.myth) row.ing[0] = p.ing[0]; // 1つ目の食材は種族で決まる
      else row.ing = Match.fillMyth(name, row.ing); // ミュウなどは固定の食材を入れる
    }
  }
  row.origIng = [...row.ing];
  // 「全員進化させる」が入っている間は、あとから種族を選んだ行・直した行も進化させる
  if (state.bulkEvolve && !extraRows.has(row.id) && !row.evoOff) applyBulkEvolve(row, true);
  renderRow(row);
}

async function addFiles(files) {
  const list = [...files];
  Install.dismiss();
  let failed = 0;
  for (const [i, file] of list.entries()) {
    const first = Reader.isPrepared() ? '' : '(初回は準備に時間がかかります)';
    $('progress').textContent = `読み取り中 ${i + 1} / ${list.length}${first}`;
    const row = newRow(URL.createObjectURL(file));
    try {
      applyReading(row, await Reader.read(file));
    } catch (e) {
      failed++;
      row.notes = [`読み取れませんでした: ${e.message}`];
    }
    addRow(row);
  }
  $('progress').textContent = failed ? `${list.length}枚のうち${failed}枚を読み取れませんでした` : `${list.length}枚を読み込みました`;
}

// ---------- 検索付きの選択欄 ----------
function closeChoices() {
  for (const ul of document.querySelectorAll('.choices')) ul.remove();
}

function showChoices(input, row) {
  closeChoices();
  const names = row.candidates.length && !input.value ? row.candidates : Match.search(input.value);
  if (!names.length) return;
  const ul = document.createElement('ul');
  ul.className = 'choices';
  for (const n of names) {
    const li = document.createElement('li');
    li.textContent = n;
    // blur より先に確定させる
    li.addEventListener('pointerdown', (ev) => { ev.preventDefault(); closeChoices(); setSpecies(row, n); });
    ul.append(li);
  }
  input.parentElement.append(ul);
}

const rowOf = (el) => {
  const id = Number(el.closest('.row').dataset.id);
  return state.rows.find((r) => r.id === id) ?? extraRows.get(id);
};

function onEdit(ev) {
  const t = ev.target;
  const key = t.dataset.edit;
  if (!key) return;
  const row = rowOf(t);
  row.low.delete(key);
  if (key === 'level') {
    row.level = t.value === '' ? NaN : Number(t.value);
    row.manualLevel = t.value === '' ? null : row.level; // 一括の切り替えで「読取」に戻したときに使う
  }
  else if (key === 'skillLevel') {
    row.skillLevel = t.value === '' ? '' : Number(t.value);
    row.manualSkill = row.skillLevel;
    row.skillFixed = true;
  }
  else if (key === 'shiny') row.shiny = t.checked;
  else if (key === 'mint') row.mint = t.checked;
  else if (key === 'ribbon') row.ribbon = Number(t.value);
  else if (key === 'seed') { Match.setSeed(row, t.checked); renderRow(row); return; }
  else if (/^ing\d$/.test(key)) { row.ing[key[3]] = t.value; row.origIng[key[3]] = t.value; }
  else if (/^sub\d$/.test(key)) Match.editSub(row, Number(key[3]), t.value);
  else row[key] = t.value;
  touch(row);
}

// ホーム画面のアプリとして開いたとき。画面全体ではなく中身だけをスクロールさせる(css の .standalone)
function detectStandalone() {
  if (navigator.standalone || window.matchMedia('(display-mode: standalone)').matches) {
    document.documentElement.classList.add('standalone');
  }
}

// 行の編集欄の操作(入力・進化・種族の検索)。3の一覧と、BOX の編集欄の両方に付ける
function bindRowEvents(rows) {
  rows.addEventListener('input', onEdit);
  rows.addEventListener('change', onEdit);
  rows.addEventListener('change', (ev) => {
    const row = ev.target.matches('[data-evo], [data-evolve]') ? rowOf(ev.target) : null;
    if (!row) return;
    if (ev.target.matches('[data-evo]')) {
      row.evoOff = !Match.descendants(evoBase(row)).includes(ev.target.value); // 進化前を選ぶのは「進化する」を外すのと同じ
      evolveTo(row, ev.target.value);
    } else {
      row.evoOff = !ev.target.checked;
      setEvolve(row, ev.target.checked);
    }
  });
  rows.addEventListener('input', (ev) => {
    if (!ev.target.matches('[data-species]')) return;
    const row = rowOf(ev.target);
    const typed = Match.find(ev.target.value) ? ev.target.value : '';
    if (typed !== row.species) { row.shown = ''; row.evoFrom = ''; row.pending = false; } // 入力が変わったら、確定は離れたときに行う
    row.species = typed;
    showChoices(ev.target, row);
    touch(row);
  });
  rows.addEventListener('focusin', (ev) => { if (ev.target.matches('[data-species]')) showChoices(ev.target, rowOf(ev.target)); });
  rows.addEventListener('focusout', (ev) => {
    if (!ev.target.matches('[data-species]')) return;
    closeChoices();
    const row = rowOf(ev.target);
    const v = ev.target.value;
    if (!Match.find(v)) return;
    if (!row.shown && v === row.species && Match.find(row.evoFrom)) { // 推定・あやふやな名前から進化させた行を、そのまま確定した
      row.shown = row.evoFrom;
      row.evoFrom = '';
      row.low.delete('species');
      renderRow(row);
    } else if (!row.shown || (v !== row.species && v !== row.shown)) setSpecies(row, v); // v が shown と同じなのは、選んだ直後に進化させて欄を描き直したとき
  });
}

function init() {
  detectStandalone();
  for (const level of [null, ...LEVELS]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = level === null ? '読取' : String(level);
    b.dataset.level = String(level);
    if (level === null) b.setAttribute('aria-label', '読み取った値');
    b.classList.toggle('selected', level === state.bulkLevel);
    b.addEventListener('click', () => setLevel(level));
    $('levels').append(b);
  }

  $('skill-level-all').innerHTML = `<option value="">読取</option>` + SKILL_LEVELS.map((lv) => `<option value="${lv}">Lv${lv}</option>`).join('');
  $('skill-level-all').addEventListener('change', (ev) => setSkillLevel(ev.target.value === '' ? null : Number(ev.target.value)));

  $('seed-all').addEventListener('change', (ev) => setSeedAll(ev.target.checked));
  $('evolve-all').addEventListener('change', (ev) => setEvolveAll(ev.target.checked));
  $('ribbon-all').innerHTML = `<option value="" disabled hidden>(1匹ずつ指定)</option>` + RIBBONS.map((h) => `<option value="${h}">${RIBBON_LABELS[h]}</option>`).join('');
  $('ribbon-all').addEventListener('change', (ev) => setRibbonAll(Number(ev.target.value)));

  const bindTip = (btnId, tipId) => $(btnId).addEventListener('click', () => {
    const tip = $(tipId);
    const open = tip.hidden;
    tip.hidden = !open;
    $(btnId).setAttribute('aria-expanded', String(open));
  });
  bindTip('pick-tip-btn', 'pick-tip');
  bindTip('seed-tip-btn', 'seed-tip');
  bindTip('list-tip-btn', 'list-tip');

  // 種族が決まっていない個体の一括選択
  $('unresolved-list').addEventListener('change', (ev) => {
    const row = state.rows.find((r) => r.id === Number(ev.target.dataset.pick));
    if (!row) return;
    row.picked = ev.target.checked;
    unresolvedSignature = '';
    updateBulkApply();
  });
  $('unresolved-all').addEventListener('click', () => {
    for (const r of unresolvedRows()) r.picked = true;
    unresolvedSignature = '';
    renderUnresolved();
  });
  $('unresolved-none').addEventListener('click', () => {
    for (const r of unresolvedRows()) r.picked = false;
    unresolvedSignature = '';
    renderUnresolved();
  });
  const bulkInput = $('unresolved-species');
  bulkInput.addEventListener('input', () => {
    state.bulkSpecies = Match.find(bulkInput.value) ? bulkInput.value : '';
    showBulkChoices(bulkInput);
    updateBulkApply();
  });
  bulkInput.addEventListener('focus', () => showBulkChoices(bulkInput));
  $('unresolved-apply').addEventListener('click', () => {
    applySpecies(unresolvedRows().filter((r) => r.picked), state.bulkSpecies);
    bulkInput.value = '';
    state.bulkSpecies = '';
    refresh();
  });

  $('files').addEventListener('change', async (ev) => {
    await addFiles(ev.target.files);
    ev.target.value = '';
  });
  $('add').addEventListener('click', () => { const r = newRow(); addRow(r); openImportModal(r.id); });

  const rows = $('rows');
  rows.addEventListener('click', (ev) => {
    const card = ev.target.closest('[data-card]');
    if (card) openImportModal(Number(card.dataset.card));
  });
  rows.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    const card = ev.target.closest('[data-card]');
    if (!card) return;
    ev.preventDefault();
    openImportModal(Number(card.dataset.card));
  });

  const importSheet = $('import-sheet');
  bindRowEvents(importSheet);
  importSheet.addEventListener('click', (ev) => { if (ev.target === importSheet) closeImportModal(); });
  // 種族の候補が開いているときの Esc は、候補だけを閉じる(モーダルは閉じない)
  importSheet.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape' || !document.querySelector('.choices')) return;
    ev.preventDefault();
    ev.stopPropagation();
    closeChoices();
  }, true);
  importSheet.addEventListener('close', finishImportModal);
  importSheet.addEventListener('cancel', finishImportModal);
  $('import-sheet-prev').addEventListener('click', () => moveImportModal(-1));
  $('import-sheet-next').addEventListener('click', () => moveImportModal(1));
  $('import-sheet-close').addEventListener('click', closeImportModal);
  $('import-sheet-del').addEventListener('click', () => {
    const row = state.rows.find((r) => r.id === importModalId);
    if (row) removeImportRow(row);
  });

  document.addEventListener('click', (ev) => {
    const open = ev.target.closest('[data-combo-open]');
    if (open) {
      const shown = open.parentElement.querySelector('.combo-list');
      if (shown) closeChoices(); else showCombos(open, rowOf(open));
    } else if (!ev.target.closest('.choices') && !ev.target.matches('[data-species], #unresolved-species')) closeChoices();
  });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') closeChoices(); });

  $('copy').addEventListener('click', async () => {
    const text = Csv.build(state.rows);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // クリップボードが使えない環境では選択して手動コピーできる状態にする
      $('preview').closest('details').open = true;
      $('preview').select();
      document.execCommand('copy');
    }
    $('copy').textContent = 'コピーしました';
    setTimeout(() => { $('copy').textContent = 'CSVをコピー'; }, 1500);
  });

  $('save').addEventListener('click', () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([Csv.build(state.rows)], { type: 'text/csv' }));
    a.download = 'sleep-box.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  });
}

init();
BoxUi.init();
AppMenu.init();
Install.init(() => state.rows.length > 0 || !!$('progress').textContent.startsWith('読み取り中'));
function refreshAllPics() {
  if (importModalId !== null) {
    const r = state.rows.find((x) => x.id === importModalId);
    if (r) $('import-sheet-row').innerHTML = rowHtml(r);
  }
  if (state.rows.length) refresh();
  BoxUi.refreshPics();
}
document.addEventListener('picmode-change', refreshAllPics);
if (typeof PicStore !== 'undefined') {
  PicStore.init().then(() => { if (PicStore.mode() === 'crop') refreshAllPics(); });
}

// オフライン対応。使えない環境でもそのまま動く
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
}
// tests/test.js が CSP 下で eval を使わずに参照するための窓口
window._appTest = { state, extraRows, Box, Match, newRow, applyReading, addRow, setEvolveAll, setSkillLevel, setEvolve, evolveTo, setSpecies, openImportModal, closeImportModal, shortSub, natureFxShort, cardThumbHtml, PicStore };
