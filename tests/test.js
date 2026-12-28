// ブラウザで tests/index.html を開くと動く(ビルドなし)
'use strict';

const results = [];
function eq(name, actual, expected) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  results.push({ name, ok: a === e, detail: a === e ? '' : `\n    実際 ${a}\n    期待 ${e}` });
}
const row = (o) => ({ nickname: '', species: 'フシギダネ', level: 60, ing: ['あまいミツ', 'あんみんトマト', 'ほっこりポテト'], nature: 'ようき', sub: ['', '', '', '', ''], shiny: false, ...o });

// 辞書
eq('種族名に重複がない', new Set(POKEMON.map((p) => p.name)).size, POKEMON.length);
eq('性格は25種', NATURES.length, 25);
eq('食材は20種', INGREDIENTS.length, 20);
eq('食材はすべて辞書にある', POKEMON.flatMap((p) => p.myth ?? p.ing).filter((g) => !INGREDIENTS.includes(g)), []);
for (const [n, list] of Object.entries({ NATURES, SUBSKILLS, INGREDIENTS })) {
  eq(`${n} は文字をそろえても区別できる`, new Set(list.map(Match.fold)).size, list.length);
}
eq('種族名は文字をそろえても区別できる', new Set(POKEMON.map((p) => Match.fold(p.name))).size, POKEMON.length);

// 種族とニックネームの判定
eq('全種族が自分自身に一致する', POKEMON.filter((p) => { const r = Match.species(p.name); return r.species !== p.name || r.confidence !== 'high'; }).map((p) => p.name), []);
eq('完全一致', Match.species('ピカチュウ').species, 'ピカチュウ');
eq('へとヘの取り違え', Match.species('へラクロス').species, 'ヘラクロス');
eq('長音の誤読', Match.species('カイリュ一').species, 'カイリュー');
eq('力とカの取り違え', Match.species('力イリュー').species, 'カイリュー');
eq('1字の誤字は近似一致', Match.species('フシギバテ'), { species: 'フシギバナ', nickname: '', confidence: 'low', candidates: [] });
eq('ニックネームは名前欄に残る', Match.species('たろう'), { species: '', nickname: 'たろう', confidence: 'none', candidates: [] });
eq('短いニックネームは近似で拾わない', Match.species('ピカ').species, '');
eq('空', Match.species('  ').nickname, '');
eq('姿違いの種族名は候補を出す', Match.species('バケッチャ').candidates.length, 4);
eq('姿違いの種族名はニックネームにしない', Match.species('バケッチャ').nickname, '');
eq('姿のない名前がある種族はそのまま', Match.species('ピカチュウ').candidates, []);

// 性格・サブスキル・食材
eq('性格の完全一致', Match.nature('いじっぱり'), { value: 'いじっぱり', confidence: 'high' });
eq('性格の誤字', Match.nature('いじっぱリ').value, 'いじっぱり');
eq('性格の1字余り', Match.nature('さみしがリや').value, 'さみしがり');
eq('関係ない文字は性格にしない', Match.nature('ポケモン').value, '');
eq('性格: OCRが文字を足した', [Match.nature('おくびぴびょう').value, Match.nature('おくびぴょう').value], ['おくびょう', 'おくびょう']);
eq('性格: 足した文字が多すぎ・短い名前は拾わない', [Match.nature('ぴぴぴおくびょう').value, Match.nature('すあなおあ').value], ['', '']);
eq('性格: 頭3文字(小書き文字をそろえても)は25種で重ならない', new Set(NATURES.map((n) => [...Match.fold(n)].slice(0, 3).join(''))).size, NATURES.length);
eq('性格: 頭2文字でも重ならない', new Set(NATURES.map((n) => [...Match.fold(n)].slice(0, 2).join(''))).size, NATURES.length);
eq('性格: 頭3文字だけで決まる(確かさは低)', [Match.nature('おくびxxxxx'), Match.nature('うつかり')], [{ value: 'おくびょう', confidence: 'low' }, { value: 'うっかりや', confidence: 'low' }]);
eq('性格: 頭3文字の1字違い・2字だけは使わない', [Match.nature('おくぴxxxxx').value, Match.nature('おくxxx').value], ['', '']);
eq('サブスキルの完全一致', Match.subskill('おてつだいスピードM').value, 'おてつだいスピードM');
eq('全角の英字', Match.subskill('食材確率アップS').value, '食材確率アップS');
eq('末尾の欠けはS/Mを決めない', Match.subskill('食材確率アップ').value, '');
eq('末尾の欠けは色でS/Mを決める', Match.subskill('食材確率アップ', 'blue').value, '食材確率アップM');
eq('SとMの読み違いは色で直す', Match.subskill('おてつだいスピードS', 'blue').value, 'おてつだいスピードM');
eq('サブスキルの色分けは全種を含む', Object.values(SUBSKILL_COLORS).flat().sort(), [...SUBSKILLS].sort());

// 食材の判定(ムウマは a=ポテト b=コーヒー c=トマトで、個数は [2,2,4,3,4])
const clue = (amount, s21, s31, s32) => ({ amount, s21, s31, s32 });
eq('個数で決まる', Match.ingredients('タマゲタケ', clue([7, 11], 0, 0, 0)).ing, ['あじわいキノコ', 'とくせんエッグ', 'あんみんトマト']);
eq('2番目が同数なら絵で a', Match.ingredients('ムウマ', clue([2, 3], 0.97, 0.5, 0.5)).ing[1], 'ほっこりポテト');
eq('2番目が同数なら絵で b', Match.ingredients('ムウマ', clue([2, 3], 0.5, 0.5, 0.97)).ing[1], 'めざましコーヒー');
eq('3番目が同数で a と違う絵なら c', Match.ingredients('ムウマ', clue([2, 4], 0.97, 0.5, 0.5)).ing[2], 'あんみんトマト');
eq('3番目が同数で a と同じ絵なら a', Match.ingredients('ムウマ', clue([2, 4], 0.5, 0.97, 0.5)).ing[2], 'ほっこりポテト');
// カメックスは a=ミルク b=カカオ c=ミートで、個数は [5,3,7,5,7]。1つ目が名札に隠れて下の端だけ見える画面
eq('2番目と3番目が同じ絵なら、3番目も2番目と同じ(カメックス)', Match.ingredients('カメックス', clue([5, 7], 0.88, 0.99, 0.999)), { ing: ['モーモーミルク', 'モーモーミルク', 'モーモーミルク'], low: [] });
eq('絵の比較が食い違えば印を付ける(1つ目と同じ絵なのに別の食材)', Match.ingredients('カメックス', clue([5, 7], 0.88, 0.99, 0.90)), { ing: ['モーモーミルク', 'モーモーミルク', 'マメミート'], low: [2] });
eq('1つ目が隠れて比べられず、3番目がミルクかミートか決まらなければ印を付ける', Match.ingredients('カメックス', clue([3, 7], null, null, 0.5)).low, [2]);
eq('1つ目が隠れていても、2番目と違う絵なら残りの1つに決まる', Match.ingredients('カメックス', clue([5, 7], null, null, 0.5)), { ing: ['モーモーミルク', 'モーモーミルク', 'マメミート'], low: [] });
eq('ミュウは固定の食材(たまご・ハーブ)が入り、3つ目は空', Match.ingredients('ミュウ', clue([2, 4], 0, 0, 0)).ing, ['とくせんエッグ', 'げきからハーブ', '']);
eq('種族が未定なら空', Match.ingredients('', clue([2, 4], 0, 0, 0)).ing, ['', '', '']);

// 食材の組み合わせ
eq('3種の種族は6通り', Match.combos('タマゲタケ').length, 6);
eq('2種の種族は4通り', Match.combos('カラカラ').length, 4);
eq('幻のポケモンは枠ごとに選ぶ', Match.combos('ミュウ'), []);
eq('個数は画面と同じ', Match.combos('タマゲタケ')[5], { ing: ['あじわいキノコ', 'とくせんエッグ', 'あんみんトマト'], amt: [2, 7, 11] });
eq('食材以外が得意な種族は最初1個', Match.combos('ムウマ')[0].amt, [1, 2, 4]);
eq('全食材にアイコンがある', INGREDIENTS.filter((g) => !INGREDIENT_ICONS[g]), []);
eq('組み合わせはすべて検査を通る', POKEMON.filter((p) => !p.myth).flatMap((p) => Match.combos(p.name).flatMap((c) => Match.checkRow(row({ species: p.name, ing: c.ing })).errors)), []);

// 検索
eq('ひらがなで検索', Match.search('ぴかちゅう')[0], 'ピカチュウ');
eq('途中の文字で検索', Match.search('チュウ').includes('ライチュウ'), true);

// 行の検査
eq('正常な行', Match.checkRow(row()), { errors: [], warnings: [] });
eq('種族が未選択なら止める', Match.checkRow(row({ species: '', nickname: 'たろう' })).errors, ['ポケモンを選んでください']);
eq('種族に合わない食材は止める', Match.checkRow(row({ ing: ['あまいミツ', 'マメミート', ''] })).errors, ['食材2「マメミート」はフシギダネの食材ではありません']);
eq('食材2に3番目の食材は入らない', Match.checkRow(row({ ing: ['あまいミツ', 'ほっこりポテト', ''] })).errors.length, 1);
eq('辞書にない性格は止める', Match.checkRow(row({ nature: 'ふしぎ' })).errors.length, 1);
eq('辞書にないサブスキルは止める', Match.checkRow(row({ sub: ['ねむけ', '', '', '', ''] })).errors.length, 1);
eq('レベルなしは止める', Match.checkRow(row({ level: NaN })).errors.length, 1);
eq('空の食材は注意だけ', Match.checkRow(row({ ing: ['あまいミツ', '', ''] })), { errors: [], warnings: ['食材2が空です', '食材3が空です'] });

eq('スキルレベルは空でもよい', Match.checkRow(row({ skillLevel: '' })).errors, []);
eq('範囲外のスキルレベルは止める', Match.checkRow(row({ skillLevel: 9 })).errors.length, 1);
eq('スキルレベルはCSVに入る', Csv.build([row({ skillLevel: 6 })]).split(/\n/)[1].split(',')[3], '6');

// 性格が空・食材を自動で決めない種族の食材が空 → 確認が必要(出力させない)
eq('性格が空なら出力させない', Match.checkRow(row({ nature: '' })).errors.length, 1);
eq('性格が空の個体はBOXの「確認が必要」に数える', Box.needsCheck(Box.pack(row({ nature: '' }))), true);
eq('性格が空の個体は性格の枠にオレンジの印', Box.lowKeys(row({ nature: '' })), ['nature']);
eq('性格があれば印も止めもない', [Box.needsCheck(Box.pack(row({}))), Box.lowKeys(row({}))], [false, []]);
const mew = (o) => row({ species: 'ミュウ', ing: ['', '', ''], ...o });
eq('ミュウ・ダークライの食材が空(なし)でも止めない・注意も出さない', [mew({ level: 60 }), row({ species: 'ダークライ', level: 60, ing: ['', '', ''] })].map((r) => Match.checkRow(r)), [{ errors: [], warnings: [] }, { errors: [], warnings: [] }]);
eq('ミュウの食材が空の個体はBOXで「確認が必要」にせず、印も付けない', [Box.needsCheck(Box.pack(mew({ level: 60 }))), Box.lowKeys(mew({ level: 60 }))], [false, []]);
eq('ミュウで種族に合わない食材は止める', Match.checkRow(mew({ level: 60, ing: ['ふといながねぎ', 'ほっこりポテト', ''] })).errors.length, 1);
eq('ふつうの種族は食材が空でも注意だけ(止めない)', Match.checkRow(row({ ing: ['あまいミツ', '', ''] })).errors, []);
eq('ミュウの食材は固定の枠だけ入り、印は付かない', Match.ingredients('ミュウ', {}), { ing: ['とくせんエッグ', 'げきからハーブ', ''], low: [] });
eq('ダークライは食材1(マメミート)だけ入る', Match.ingredients('ダークライ', {}).ing, ['マメミート', '', '']);
eq('固定の枠が空なら入れる(ミュウ)', Match.fillMyth('ミュウ', ['', '', '']), ['とくせんエッグ', 'げきからハーブ', '']);
eq('別の値が入っていれば上書きしない', Match.fillMyth('ミュウ', ['ふといながねぎ', '', 'ピュアなオイル']), ['ふといながねぎ', 'げきからハーブ', 'ピュアなオイル']);
eq('食材3は空のまま(なし)', Match.fillMyth('ミュウ', ['', '', ''])[2], '');
eq('ふつうの種族には何もしない', Match.fillMyth('フシギダネ', ['', '', '']), ['', '', '']);
eq('BOXの既存の個体も、開くと固定の食材が入る', Box.unpack(Box.pack(mew({ level: 60 }))).ing, ['とくせんエッグ', 'げきからハーブ', '']);
eq('BOXの既存の個体で、選んだ別の値は残る', Box.unpack(Box.pack(mew({ level: 60, ing: ['ふといながねぎ', '', 'ピュアなオイル'] }))).ing, ['ふといながねぎ', 'げきからハーブ', 'ピュアなオイル']);
eq('CSV読み込みで空なら、ミュウの固定の食材が入る', Import.parse('ポケモン,レベル,せいかく\nミュウ,60,ようき').rows[0].ing, ['とくせんエッグ', 'げきからハーブ', '']);
eq('CSV読み込みで別の値があれば上書きしない', Import.parse('ポケモン,レベル,せいかく,食材1,食材3\nミュウ,60,ようき,ふといながねぎ,ピュアなオイル').rows[0].ing, ['ふといながねぎ', 'げきからハーブ', 'ピュアなオイル']);
eq('CSVを読むと、性格が空の行に印が付く', Import.parse('ポケモン,レベル,せいかく\nフシギダネ,60,').rows[0].low, ['nature']);
eq('CSVを読むと、ミュウの食材が空でも印は付かない', Import.parse('ポケモン,レベル,せいかく\nミュウ,60,ようき').rows[0].low, []);

// 食材名は個体値計算機(日本語表示)と同じ表記。ずれたら気づけるよう、20個を固定で持つ
const NITOYON_ING = ['ふといながねぎ', 'あじわいキノコ', 'とくせんエッグ', 'ほっこりポテト', 'とくせんリンゴ', 'げきからハーブ', 'マメミート', 'モーモーミルク', 'あまいミツ', 'ピュアなオイル', 'あったかジンジャー', 'あんみんトマト', 'リラックスカカオ', 'おいしいシッポ', 'ワカクサ大豆', 'ワカクサコーン', 'めざましコーヒー', 'ずっしりカボチャ', 'つやつやアボカド', 'ひとくちナッツ'];
eq('食材名の辞書は個体値計算機と同じ20個', [...INGREDIENTS].sort(), [...NITOYON_ING].sort());
eq('種族のデータの食材名はすべて辞書にある', POKEMON.flatMap((p) => [...(p.ing ?? []), ...(p.myth ?? [])]).filter((g) => !NITOYON_ING.includes(g)), []);
eq('食材の色の表のキーはすべて辞書にある', Object.keys(INGREDIENT_COLORS).filter((g) => !NITOYON_ING.includes(g)), []);
eq('ミュウ・ダークライの固定の食材は辞書にある', ['ミュウ', 'ダークライ'].flatMap((s) => Match.fillMyth(s, ['', '', ''])).filter((g) => g && !NITOYON_ING.includes(g)), []);
eq('出力するCSVの食材名は辞書のとおり', Csv.build([row({ ing: ['ワカクサ大豆', 'ひとくちナッツ', 'つやつやアボカド'], species: 'ミュウ' })]).split('\n')[1].split(',').slice(4, 7), ['ワカクサ大豆', 'ひとくちナッツ', 'つやつやアボカド']);
eq('食材名の照合用の形が20個で重ならない', new Set(NITOYON_ING.map(Import.ingKey)).size, 20);
eq('読み込み: ひらがな・長音・小さい文字・・の違いは同じ食材と読む', ['ワカクサだいず', 'わかくさ大豆', 'ワカクサ・大豆', 'あまいみつ', 'とくせんえっぐ', 'めざましこーひー', 'めざましコヒー', 'ひとくちなっつ'].map((s) => Import.parse(`ポケモン,レベル,食材2\nミュウ,60,${s}`).rows[0].ing[1]), ['ワカクサ大豆', 'ワカクサ大豆', 'ワカクサ大豆', 'あまいミツ', 'とくせんエッグ', 'めざましコーヒー', 'めざましコーヒー', 'ひとくちナッツ']);
eq('読み込み: 辞書にない食材は印を付けて残す', Import.parse('ポケモン,レベル,食材2\nミュウ,60,ソーセージ').rows[0].low.includes('ing'), true);

// ヒスイのガーディ・ウインディ(2026-12-07追加)とメインスキル「おてつだいカバーS」
eq('ヒスイの2匹が辞書にある', ['ガーディ(ヒスイ)', 'ウインディ(ヒスイ)'].map((n) => { const p = Match.find(n); return p && [p.no, p.type, p.ing, p.amt]; }), [[58, 'rock', ['げきからハーブ', 'あじわいキノコ', 'あったかジンジャー'], [2, 2, 4, 3, 4]], [59, 'rock', ['げきからハーブ', 'あじわいキノコ', 'あったかジンジャー'], [2, 2, 4, 3, 4]]]);
eq('ヒスイの2匹のメインスキルはおてつだいカバーS(ふつうのは変わらない)', ['ガーディ(ヒスイ)', 'ウインディ(ヒスイ)', 'ガーディ', 'ウインディ'].map((n) => MAIN_SKILLS[n]), ['おてつだいカバーS', 'おてつだいカバーS', 'おてつだいサポートS', 'おてつだいサポートS']);
eq('ヒスイのガーディはウインディ(ヒスイ)に進化する', [Match.finals('ガーディ(ヒスイ)'), Match.finals('ガーディ')], [['ウインディ(ヒスイ)'], ['ウインディ']]);
eq('ヒスイの系統はふつうの系統と別', [Match.line('ウインディ(ヒスイ)'), Match.line('ウインディ')], [['ガーディ(ヒスイ)', 'ウインディ(ヒスイ)'], ['ガーディ', 'ウインディ']]);
eq('名前の読み取り: ふつうのガーディ・ウインディはそのまま', ['ガーディ', 'ウインディ'].map((n) => Match.species(n).species), ['ガーディ', 'ウインディ']);
eq('名前の読み取り: ヒスイの表記は(ヒスイ)の個体になる', ['ガーディ(ヒスイ)', 'ガーディ (ヒスイ)', 'ウインディ(ヒスイ)'].map((n) => Match.species(n).species), ['ガーディ(ヒスイ)', 'ガーディ(ヒスイ)', 'ウインディ(ヒスイ)']);
eq('スキル名の読み取り: おてつだいカバーSと、似たおてつだいサポートSを取り違えない', ['おてつだいカバーS', 'おてつだいカバ-S', 'おてつだいサポートS'].map((s) => Match.skillOf(s)), [Match.skillOf('おてつだいカバーS'), Match.skillOf('おてつだいカバーS'), Match.skillOf('おてつだいサポートS')]);
eq('おてつだいカバーSは辞書のスキルとして読める', Match.skillOf('おてつだいカバーS') !== '' && Match.skillOf('おてつだいカバーS') !== Match.skillOf('おてつだいサポートS'), true);
eq('スキルの絞り込み: おてつだいカバーSならヒスイの2匹とリオル(ホリデー)だけ', Match.candidates('おてつだいカバーS', null).sort(), ['ウインディ(ヒスイ)', 'ガーディ(ヒスイ)', 'リオル(ホリデー)']);
eq('スキルの絞り込み: おてつだいサポートSにヒスイは入らない', Match.candidates('おてつだいサポートS', null).filter((n) => n.includes('ヒスイ')), []);
eq('スキルの照合: ヒスイにカバー・ふつうにサポートは合う、取り違えは食い違い', [Match.skillInfo('ガーディ(ヒスイ)', 'おてつだいカバーS').state, Match.skillInfo('ガーディ', 'おてつだいサポートS').state, Match.skillInfo('ガーディ', 'おてつだいカバーS').state, Match.skillInfo('ガーディ(ヒスイ)', 'おてつだいサポートS').state], ['ok', 'ok', 'mismatch', 'mismatch']);
eq('色の四角アイコンがある(上流のヒスイのデータ)', ['ガーディ(ヒスイ)', 'ウインディ(ヒスイ)'].map((n) => POKE_ICONS[n][0]), [['#cf7557', '#eeecea', '#626258'], ['#888982', '#cf7557', '#555559']]);
eq('ふつうのガーディ・ウインディの色は変わらない', ['ガーディ', 'ウインディ'].map((n) => POKE_ICONS[n][0][0]), ['#f8a94a', '#f8a94a']);
eq('ヒスイの2匹の食材の組み合わせが作れる(Lv60まで)', ['ガーディ(ヒスイ)', 'ウインディ(ヒスイ)'].map((n) => Match.combos(n).length), [Match.combos('ガーディ(ヒスイ)').length, Match.combos('ガーディ(ヒスイ)').length]);
eq('ヒスイの個体がCSVに「名前 (ヒスイ)」とおてつだいカバーSで出る', Csv.build([row({ species: 'ガーディ(ヒスイ)', ing: ['げきからハーブ', 'あじわいキノコ', 'あったかジンジャー'] })]).split('\n')[1].split(',').filter((c, i) => i === 1 || i === 7), ['ガーディ (ヒスイ)', 'おてつだいカバーS']);
eq('ヒスイの個体のCSVを読むと同じ個体に戻る', Import.parse(Csv.build([row({ species: 'ウインディ(ヒスイ)', ing: ['げきからハーブ', 'あじわいキノコ', 'あったかジンジャー'] })])).rows[0].species, 'ウインディ(ヒスイ)');
eq('ヒスイの個体は確認が必要にならない', Match.checkRow(row({ species: 'ガーディ(ヒスイ)', ing: ['げきからハーブ', 'あじわいキノコ', 'あったかジンジャー'] })), { errors: [], warnings: [] });
eq('姿違いは同じ辞書番号のものがほかにある(58・59)', [58, 59].map((n) => POKEMON.filter((p) => p.no === n).length), [2, 2]);

// 1枠目が名札に隠れて絵を比べられないとき(s21・s31 が null)は、2・3枠の絵の色で食材を決める(2026-12-11 ヒスイの実機スクショ)
const hid = (amount, c2, c3, s32 = null) => ({ amount, s21: null, s31: null, s32, color: [c2, c3] });
const col = (n, p = 60) => ({ up: { name: n, pct: p }, down: { name: n, pct: p } });
eq('食材: 名札に隠れた1枠目・個数が同じでも、色で決まる(ヒスイのガーディ Lv16 ハーブ/ジンジャー)', Match.ingredients('ガーディ(ヒスイ)', hid([2, 4], col('赤', 57), col('オレンジ', 76), 0.79)), { ing: ['げきからハーブ', 'げきからハーブ', 'あったかジンジャー'], low: [] });
eq('食材: ヒスイのウインディの実機(2枠目キノコ・3枠目キノコ)', Match.ingredients('ウインディ(ヒスイ)', hid([2, 3], col('茶', 71), col('茶', 75), 0.99)), { ing: ['げきからハーブ', 'あじわいキノコ', 'あじわいキノコ'], low: [] });
eq('食材: 色が表と合わないときは決めずに確認を促す', Match.ingredients('ガーディ(ヒスイ)', hid([2, 4], col('緑', 50), col('緑', 50), 0.5)).low.length > 0, true);
// iPad など横に広い画面: 緑の見出し帯の左右端から、内容の帯(幅と左端)を割り出す
const fakeBand = (W, H, a, b) => ({ W, H, px: (x, y) => (y >= 100 && y <= 140 && x >= a && x <= b ? [30, 210, 100] : [250, 250, 250]) });
eq('iPad の帯: 左右に余白があれば、内容の帯の幅と左端を返す', Reader.contentColumn(fakeBand(1423, 2048, 192, 1222)), { x: 136, w: 1151 });
eq('iPad の帯: 横いっぱい(スマホ)なら切り出さない', Reader.contentColumn(fakeBand(1170, 2532, 57, 1103)), null);
eq('iPad の帯: 緑の帯がなければ null', Reader.contentColumn(fakeBand(1423, 2048, 5000, 6000)), null);

// リオル(ホリデー)・ユキハミ・モスノウ(2026-12-21、上流 b5ef00fd の値)。リオル(ホリデー)は食材1がナッツ(通常のリオルはオイル)、スキルは通常のリオルと違う
eq('リオル(ホリデー): 辞書の値(上流 b5ef00fd)', POKEMON.find((p) => p.name === 'リオル(ホリデー)'), { no: 447, name: 'リオル(ホリデー)', ing: ['ひとくちナッツ', 'ほっこりポテト', 'とくせんエッグ'], amt: [2, 2, 4, 3, 4], type: 'fighting' });
eq('リオル(ホリデー): 通常のリオルと同じ辞書番号に2つ', POKEMON.filter((p) => p.no === 447).map((p) => p.name), ['リオル', 'リオル(ホリデー)']);
eq('リオル(ホリデー): 通常のリオルは食材1がオイルのまま', POKEMON.find((p) => p.name === 'リオル').ing[0], 'ピュアなオイル');
eq('リオル(ホリデー): 名前の完全一致は通常のリオルと取り違えない', [Match.species('リオル').species, Match.species('リオル(ホリデー)').species, Match.species('リオル (ホリデー)').species], ['リオル', 'リオル(ホリデー)', 'リオル(ホリデー)']);
eq('リオル(ホリデー): メインスキルは通常のリオルと違う(おてつだいカバーS と ゆめのかけらゲットS)', [Match.skillInfo('リオル(ホリデー)').name, Match.skillInfo('リオル').name], ['おてつだいカバーS', 'ゆめのかけらゲットS']);
eq('リオル(ホリデー): 読んだスキルで姿を見分けられる(おてつだいカバーS は通常のリオルと合わない)', [Match.skillInfo('リオル', 'おてつだいカバーS').state, Match.skillInfo('リオル(ホリデー)', 'おてつだいカバーS').state], ['mismatch', 'ok']);
eq('リオル(ホリデー): スキルから候補が決まる', Match.candidates('おてつだいカバーS', { amount: [null, null], s21: null, s31: null, s32: null }).filter((n) => n.startsWith('リオル')), ['リオル(ホリデー)']);
eq('リオル(ホリデー): 色の四角アイコンがある(通常のリオルとは別)', [POKE_ICONS['リオル(ホリデー)'][0].length > POKE_ICONS['リオル'][0].length, POKE_ICONS['リオル(ホリデー)'][1].length], [true, 4]);
eq('リオル(ホリデー): CSV は「名前 (ホリデー)」で出て、読むと戻る', Import.parse(Csv.build([row({ species: 'リオル(ホリデー)', ing: ['ひとくちナッツ', 'ほっこりポテト', 'とくせんエッグ'], level: 10, nature: 'ようき' })])).rows[0].species, 'リオル(ホリデー)');
eq('リオル(ホリデー): CSV に「リオル (ホリデー)」とおてつだいカバーSが出る', Csv.build([row({ species: 'リオル(ホリデー)', ing: ['ひとくちナッツ', 'ほっこりポテト', 'とくせんエッグ'], level: 10, nature: 'ようき' })]).includes('リオル (ホリデー),10,') && Csv.build([row({ species: 'リオル(ホリデー)', ing: ['ひとくちナッツ', 'ほっこりポテト', 'とくせんエッグ'], level: 10, nature: 'ようき' })]).includes('おてつだいカバーS'), true);
eq('ユキハミ・モスノウ: 辞書の値(上流 b5ef00fd)', ['ユキハミ', 'モスノウ'].map((n) => POKEMON.find((p) => p.name === n)), [872, 873].map((no) => ({ no, name: no === 872 ? 'ユキハミ' : 'モスノウ', ing: ['めざましコーヒー', 'ひとくちナッツ', 'あまいミツ'], amt: [2, 3, 4, 5, 5], type: 'ice' })));
eq('ユキハミ・モスノウ: メインスキルはげんきオールS', [Match.skillInfo('ユキハミ').name, Match.skillInfo('モスノウ').name], ['げんきオールS', 'げんきオールS']);
eq('ユキハミ・モスノウ: 進化は ユキハミ → モスノウ', [Match.line('ユキハミ'), Match.line('モスノウ')], [['ユキハミ', 'モスノウ'], ['ユキハミ', 'モスノウ']]);
eq('ユキハミ・モスノウ: 色の四角アイコンがある', [POKE_ICONS['ユキハミ'][0].length, POKE_ICONS['モスノウ'][0].length], [2, 2]);
eq('ユキハミ・モスノウ: 食材の組み合わせが作れる', [Match.combos('ユキハミ').length, Match.combos('モスノウ').length], [6, 6]);
eq('ユキハミ・モスノウ: CSV は名前のまま出て、読むと戻る', [Import.parse(Csv.build([row({ species: 'ユキハミ', ing: ['めざましコーヒー', 'ひとくちナッツ', 'あまいミツ'], level: 10, nature: 'ようき' }), row({ species: 'モスノウ', ing: ['めざましコーヒー', 'ひとくちナッツ', 'あまいミツ'], level: 10, nature: 'ようき' })])).rows.map((r) => r.species)], [['ユキハミ', 'モスノウ']]);
eq('ユキハミ・モスノウ: 確認が必要にならない', Match.checkRow(row({ species: 'モスノウ', ing: ['めざましコーヒー', 'ひとくちナッツ', 'あまいミツ'], level: 10, nature: 'ようき' })), { errors: [], warnings: [] });

// CSV
eq('ヘッダーと1行', Csv.build([row({ sub: ['おてつだいボーナス', '', '', '', ''], shiny: true })]),
  'ニックネーム,ポケモン,レベル,スキルレベル,食材1,食材2,食材3,メインスキル,せいかく,まっしろミント,Lv10,Lv25,Lv50,Lv70,Lv80,一緒に眠った時間,色違い,お気に入り\n,フシギダネ,60,,あまいミツ,あんみんトマト,ほっこりポテト,食材ゲットS,ようき,0,おてつだいボーナス,,,,,0,1,\n');
const csvCell = (r, h) => { const [hd, ln] = Csv.build([r]).split(/\n/); return ln.split(',')[hd.split(',').indexOf(h)]; };
eq('ミントと眠った時間は「まっしろミント」「一緒に眠った時間」に入る', [csvCell(row({ mint: true, ribbon: 1000 }), 'まっしろミント'), csvCell(row({ mint: true, ribbon: 1000 }), '一緒に眠った時間')], ['1', '1000']);
eq('指定がなければミント 0・眠った時間 0', [csvCell(row({}), 'まっしろミント'), csvCell(row({}), '一緒に眠った時間')], ['0', '0']);
eq('CSVの見出しは個体値計算機(日本語表示)と同じ18列の並び', Csv.HEADER.join(','), 'ニックネーム,ポケモン,レベル,スキルレベル,食材1,食材2,食材3,メインスキル,せいかく,まっしろミント,Lv10,Lv25,Lv50,Lv70,Lv80,一緒に眠った時間,色違い,お気に入り');
eq('どの行も18列', [row({}), row({ species: 'ミュウ' }), row({ nickname: 'ab' })].map((r) => Csv.build([r]).split(/\n/)[1].split(',').length), [18, 18, 18]);
eq('お気に入りは空欄', csvCell(row({}), 'お気に入り'), '');
eq('メインスキルは種族から日本語名で入る', [csvCell(row({ species: 'ピカチュウ' }), 'メインスキル'), csvCell(row({ species: 'カメックス' }), 'メインスキル')], [MAIN_SKILLS['ピカチュウ'], MAIN_SKILLS['カメックス']]);
eq('ミュウのメインスキルは、未選択なら空欄(個体ごとに選ぶ形のため)', csvCell(row({ species: 'ミュウ' }), 'メインスキル'), '');
// ミュウの選んだメインスキル(個体値計算機の VersatileCandidates の12種と、その日本語名)
eq('ミュウが選べるスキルは12種', Match.VERSATILE.length, 12);
eq('ミュウの選んだスキルは CSV のメインスキルに入る', [csvCell(row({ species: 'ミュウ', versatile: 'エナジーチャージM' }), 'メインスキル'), csvCell(row({ species: 'ミュウ', versatile: 'ゆびをふる' }), 'メインスキル')], ['エナジーチャージM', 'ゆびをふる']);
eq('12種にない名前・「オールマイティー」は書かない(個体値計算機が取り込めないため)', [csvCell(row({ species: 'ミュウ', versatile: 'オールマイティー' }), 'メインスキル'), csvCell(row({ species: 'ミュウ', versatile: '食材セレクトS' }), 'メインスキル')], ['', '']);
eq('ミュウ以外は選んだスキルがあっても種族のスキル', csvCell(row({ species: 'カメックス', versatile: 'ゆびをふる' }), 'メインスキル'), MAIN_SKILLS['カメックス']);
eq('空白の有無が違っても12種の名前にそろう', Match.versatileOf('エナジーチャージS(ランダム)'), 'エナジーチャージS (ランダム)');
eq('BOXに保存して戻すと、ミュウの選んだスキルが残る', Box.unpack(Box.pack(mew({ level: 60, versatile: '料理チャンスS' }))).versatile, '料理チャンスS');
eq('前の版のBOX(10項目)は未選択として読む', Box.unpack(Box.pack(mew({ level: 60 })).slice(0, 10)).versatile, '');
eq('ミュウ以外は選んだスキルを保存しない', Box.pack(row({ versatile: 'ゆびをふる' }))[10], '');
eq('CSV読み込み:ミュウのメインスキル列の12種を読む', Import.parse('ポケモン,レベル,せいかく,メインスキル\nミュウ,60,ようき,げんきエールS\nミュウ,60,ようき,オールマイティー\nカメックス,60,ようき,ゆびをふる').rows.map((r) => r.versatile), ['げんきエールS', '', '']);
eq('姿違いの種族名は個体値計算機と同じ「名前 (姿)」', csvCell(row({ species: 'ピカチュウ(キャプテン)' }), 'ポケモン'), 'ピカチュウ (キャプテン)');
eq('色違いは1、そうでなければ0', [csvCell(row({ shiny: true }), '色違い'), csvCell(row({}), '色違い')], ['1', '0']);
eq('カンマ入りの名前', Csv.escape('a,b'), '"a,b"');
eq('引用符入りの名前', Csv.escape('a"b'), '"a""b"');
eq('改行は空白に', Csv.escape('a\nb'), 'a b');
eq('普通の名前はそのまま', Csv.escape('たろう'), 'たろう');

// 銀種
const C = '最大所持数アップ';
const seed = (...s) => Match.applySeed([...s, '', '', '', '', ''].slice(0, 5)).filter(Boolean);
eq('〇〇S のみ → 〇〇M', seed('スキル確率アップS'), ['スキル確率アップM']);
eq('〇〇S と 〇〇M → 変化なし', seed('スキル確率アップS', 'スキル確率アップM'), ['スキル確率アップS', 'スキル確率アップM']);
eq('最大所持数S のみ → M', seed(C + 'S'), [C + 'M']);
eq('最大所持数M のみ → L', seed(C + 'M'), [C + 'L']);
eq('最大所持数S と M → S と L', seed(C + 'S', C + 'M'), [C + 'S', C + 'L']);
eq('最大所持数L のみ → 変化なし', seed(C + 'L'), [C + 'L']);
eq('最大所持数S と L → 変化なし', seed(C + 'S', C + 'L'), [C + 'S', C + 'L']);
eq('最大所持数M と L → 変化なし', seed(C + 'M', C + 'L'), [C + 'M', C + 'L']);
eq('最大所持数S と M と L → 変化なし', seed(C + 'S', C + 'M', C + 'L'), [C + 'S', C + 'M', C + 'L']);
eq('Mのない〇〇S は変化なし', seed('きのみの数S'), ['きのみの数S']);
eq('金のサブスキル(M なし)は変化なし', seed('おてつだいボーナス', 'ゆめのかけらボーナス'), ['おてつだいボーナス', 'ゆめのかけらボーナス']);
eq('空の枠は空のまま', Match.applySeed(['', '', '', '', '']), ['', '', '', '', '']);
eq('位置は変わらない', Match.applySeed(['スキル確率アップS', '', 'おてつだいスピードS', '', C + 'M']), ['スキル確率アップM', '', 'おてつだいスピードM', '', C + 'L']);
eq('実際の並び', Match.applySeed(['スキル確率アップS', 'おてつだいスピードM', C + 'M', '食材確率アップS', 'おてつだいボーナス']),
  ['スキル確率アップM', 'おてつだいスピードM', C + 'L', '食材確率アップM', 'おてつだいボーナス']);
eq('金のサブスキルは7つ', [...SUBSKILL_COLORS.gold].sort(), ['きのみの数S', 'ゆめのかけらボーナス', 'げんき回復ボーナス', 'おてつだいボーナス', 'リサーチEXPボーナス', '睡眠EXPボーナス', 'スキルレベルアップM'].sort());
eq('青のサブスキルは6つ', [...SUBSKILL_COLORS.blue].sort(), ['スキルレベルアップS', 'スキル確率アップM', 'おてつだいスピードM', '食材確率アップM', '最大所持数アップM', '最大所持数アップL'].sort());
eq('銀種で青になる(最大所持数アップS→M)', SUBSKILL_COLORS.blue.includes(Match.applySeed(['最大所持数アップS', '', '', '', ''])[0]), true);
eq('青と金は重ならない', SUBSKILL_COLORS.blue.filter((x) => SUBSKILL_COLORS.gold.includes(x)), []);
eq('銀種で金になる(スキルレベルアップS→M)', SUBSKILL_COLORS.gold.includes(Match.applySeed(['スキルレベルアップS', '', '', '', ''])[0]), true);
eq('サブスキルは完全一致なら自信が高い', Match.subskill('おてつだいスピードS', 'white'), { value: 'おてつだいスピードS', confidence: 'high' });
eq('余計な文字が付いても、色の中で1つに絞れれば自信は高い', Match.subskill('おてつだいスピードS$S', 'white'), { value: 'おてつだいスピードS', confidence: 'high' });
eq('金の「ボーナス」の誤読も、色の中で1つに絞れれば自信は高い', Match.subskill('おてつだいボポーナス', 'gold'), { value: 'おてつだいボーナス', confidence: 'high' });
eq('色が決まらないときは誤読に印を付ける', Match.subskill('おてつだいボポーナス', undefined).confidence, 'low');
eq('色の中の候補と色を問わない候補が食い違うときは印を付ける(色の誤検出に備える)', Match.subskill('スキルレベルアップS', 'white').confidence, 'low');
eq('色の中の近い候補は、取り違えやすい S と M でも色で決まる', Match.subskill('おてつだいスピードM', 'white').value, 'おてつだいスピードS');
eq('読めなければ空', Match.subskill('', 'white').value, '');
const csvSub = (r) => Csv.build([r]).split(/\r?\n/)[1].split(',').slice(10, 15);
const S5 = ['スキル確率アップS', 'おてつだいスピードS', C + 'S', '', ''];
const S5on = ['スキル確率アップM', 'おてつだいスピードM', C + 'M', '', ''];
const mk = () => row({ seed: false, base: null, sub: [...S5] });
let r1 = mk();
eq('銀種を使わなければ CSV はそのまま', csvSub(r1), S5);
Match.setSeed(r1, true);
eq('銀種を入れると選択欄の値が変化後になる', r1.sub, S5on);
eq('銀種を入れた CSV は選択欄と同じ(二重に変換しない)', csvSub(r1), S5on);
Match.setSeed(r1, true);
eq('もう一度入れても変わらない', r1.sub, S5on);
Match.setSeed(r1, false);
eq('銀種を外すと元の値に戻る', r1.sub, S5);
eq('外したあとの CSV も元の値', csvSub(r1), S5);
Match.setSeed(r1, false);
eq('外した状態で外しても変わらない', r1.sub, S5);
r1 = mk(); Match.setSeed(r1, true); Match.setSeed(r1, false); Match.setSeed(r1, true);
eq('入れて外してまた入れても、二重に変換しない', r1.sub, S5on);
r1 = mk(); Match.setSeed(r1, true); Match.editSub(r1, 0, 'スキル確率アップS');
eq('銀種中に手で選び直すと、その値が表示と CSV になる', csvSub(r1), ['スキル確率アップS', 'おてつだいスピードM', C + 'M', '', '']);
Match.setSeed(r1, false);
eq('手で選んだ値は銀種を外しても残り、ほかは元に戻る', r1.sub, S5);
r1 = mk(); Match.setSeed(r1, true); Match.editSub(r1, 1, '食材確率アップM');
Match.setSeed(r1, false);
eq('手で別の値にしたものは、銀種を外してもその値のまま', r1.sub, ['スキル確率アップS', '食材確率アップM', C + 'S', '', '']);
r1 = mk(); Match.editSub(r1, 0, '食材確率アップS');
eq('銀種を使わない手の選び直しは元の値になる', r1.sub[0], '食材確率アップS');
const noChange = row({ seed: false, base: null, sub: ['きのみの数S', 'おてつだいボーナス', '', '', ''] });
Match.setSeed(noChange, true);
eq('変化しないサブスキルはそのまま', noChange.sub, ['きのみの数S', 'おてつだいボーナス', '', '', '']);

// BOX
eq('名前は全角10文字まで', Box.cleanName('あいうえおかきくけこさし'), 'あいうえおかきくけこ');
eq('名前の前後の空白は消す', Box.cleanName('  ぼっくす  '), 'ぼっくす');
eq('名前が空なら既定の名前に戻る', Box.nameOf({ name: Box.cleanName('   ') }, 2), 'BOX2');
eq('付けた名前を使う', Box.nameOf({ name: '本命' }, 1), '本命');
eq('ファイル名に使えない記号は _ にする', Box.fileName('a/b:c*d?e"f<g>h|i' + String.fromCharCode(92) + 'j'), 'a_b_c_d_e_f_g_h_i_j.csv');
eq('普通の名前はそのままファイル名にする', Box.fileName('本命BOX'), '本命BOX.csv');
const mvRows = ['a', 'b', 'c', 'd'].map((n) => ({ n }));
eq('移動の取り消し: 元の位置(2番目)に戻り、移した先から消える', (() => { const r = Box.undoMove([mvRows[0], mvRows[2], mvRows[3]], [{ x: 1 }, mvRows[1]], 1, mvRows[1]); return [r.ok, r.src.map((x) => x.n), r.dst]; })(), [true, ['a', 'b', 'c', 'd'], [{ x: 1 }]]);
eq('移動の取り消し: 元のBOXが短くなっていても最後に戻る', (() => { const r = Box.undoMove([mvRows[0]], [mvRows[3]], 5, mvRows[3]); return r.src.map((x) => x.n); })(), ['a', 'd']);
eq('移動の取り消し: 先頭に戻せる', (() => { const r = Box.undoMove([mvRows[1]], [mvRows[0]], 0, mvRows[0]); return r.src.map((x) => x.n); })(), ['a', 'b']);
eq('移動の取り消し: 同じ内容が2つあるときは、あとのほうを戻す', (() => { const r = Box.undoMove([], [mvRows[0], { n: 'z' }, mvRows[0]], 0, mvRows[0]); return [r.ok, r.dst.map((x) => x.n)]; })(), [true, ['a', 'z']]);
eq('移動の取り消し: 元のBOXが満杯なら戻さない', Box.undoMove(Array.from({ length: Box.MAX }, () => ({})), [mvRows[0]], 0, mvRows[0]), { ok: false, reason: 'full' });
eq('移動の取り消し: 移した先から無くなっていたら戻さない', Box.undoMove([], [mvRows[1]], 0, mvRows[0]), { ok: false, reason: 'gone' });
eq('250匹入っているBOXに70匹は入らない', Box.plan(70, [250, 0]), [{ fits: false, room: 50 }, { fits: true, room: 300 }]);
eq('ちょうど300匹になるなら入る', Box.plan(50, [250, 300]), [{ fits: true, room: 50 }, { fits: false, room: 0 }]);
eq('両方に入らないこともある', Box.plan(100, [250, 280]).map((x) => x.fits), [false, false]);
{
  const r = row({ nickname: 'たろう', skillLevel: 6, shiny: true, mint: true, ribbon: 500, sub: ['おてつだいボーナス', 'きのみの数S', '', '', ''] });
  const back = Box.unpack(JSON.parse(JSON.stringify(Box.pack(r))));
  eq('保存して戻しても同じ内容', back, { nickname: 'たろう', species: r.species, level: r.level, skillLevel: 6, ing: r.ing, nature: r.nature, sub: r.sub, shiny: true, mint: true, ribbon: 500, versatile: '', seed: false, base: null });
  const seeded = Box.unpack(JSON.parse(JSON.stringify(Box.pack(row({ seed: true, base: ['スキルレベルアップS', '', '', '', ''], sub: ['スキルレベルアップM', '', '', '', ''] })))));
  eq('銀種を使った後のサブスキルをそのまま保存し、銀種の印は残さない', [seeded.seed, seeded.base, seeded.sub[0]], [false, null, 'スキルレベルアップM']);
  eq('保存する中身に銀種の欄はない(11項目目はミュウの選んだスキル)', Box.pack(row({ seed: true, base: ['スキルレベルアップS', '', '', '', ''] })).length, 11);
  eq('戻したあとに銀種を使うと、保存したサブスキルがさらに一段上がる(最大所持数アップM→L)', Match.applySeed(['最大所持数アップM', '', '', '', ''])[0], '最大所持数アップL');
  const three = [Box.pack(row({ nickname: 'a' })), Box.pack(row({ nickname: 'b' })), Box.pack(row({ nickname: 'c' }))];
  const edited = Box.replaceAt(three, 1, Box.pack(row({ nickname: 'B', level: 70 })));
  eq('1匹の書き換えで件数は変わらない', edited.length, 3);
  eq('書き換えるのは指定した1匹だけ(並び順も同じ)', edited.map((x) => x[0]), ['a', 'B', 'c']);
  eq('ほかの個体は同じ内容のまま', [edited[0], edited[2]], [three[0], three[2]]);
  eq('元の配列は書き換えない', three.map((x) => x[0]), ['a', 'b', 'c']);
  eq('範囲外の番号なら何も変えない', [Box.replaceAt(three, 3, three[0]), Box.replaceAt(three, -1, three[0])].map((x) => x.map((y) => y[0]).join('')), ['abc', 'abc']);
  eq('BOXのCSVは3のCSVと同じ', Box.csv([Box.pack(r)]), Csv.build([r]));
  eq('レベルとスキルレベルが空でも戻せる', Box.unpack(JSON.parse(JSON.stringify(Box.pack(row({ level: NaN, skillLevel: '' }))))).level, NaN);
  const n = 9; // 試験用の番号(実際の BOX 1・2 には触らない)
  eq('保存して読み出せる', Box.save(n, { name: 'てすと', rows: [Box.pack(r), Box.pack(r)] }) && Box.load(n).rows.length, 2);
  eq('名前も一緒に保存される', Box.load(n).name, 'てすと');
  localStorage.setItem(Box.key(n), '{こわれた');
  eq('壊れた保存は空として読む', Box.load(n), { name: '', rows: [], broken: true });
  localStorage.setItem(Box.key(n), JSON.stringify({ v: 1, name: '', rows: [['a', 'ピカチュウ', '30"><img src=x>', 1, ['', '', ''], 'ようき', ['', '', '', '', ''], 0, 0, 0]] }));
  eq('レベルが数値でない壊れた行は弾く', Box.load(n), { name: '', rows: [], broken: true });
  localStorage.removeItem(Box.key(n));
  eq('何もなければ空', Box.load(n), { name: '', rows: [], broken: false });
}

// BOX への CSV の読み込み(個体は3を通さず、BOX へ直接足す)
{
  const sheet = [
    'ニックネーム,ポケモン,レベル,食材1,食材2,食材3,せいかく,Lv10',
    'しぐれ,カメックス,61,モーモーミルク,モーモーミルク,モーモーミルク,ひかえめ,おてつだいスピードM',
    'もち,Bulbasaur,30,Honey,,,Jolly,ねむけ',
    'こわれ,フシギダネ,,あまいミツ,,,ようき,',
  ].join('\n');
  const r = Import.parse(sheet);
  const packed = r.rows.map(Box.pack);
  eq('読み込んだ個体は BOX に入る形にできる(3匹)', packed.length, 3);
  eq('正しい個体は要確認にならない', Box.needsCheck(packed[0]), false);
  eq('辞書にない名前・性格・サブスキルの個体は要確認', Box.needsCheck(packed[1]), true);
  eq('レベルがない個体も要確認', Box.needsCheck(packed[2]), true);
  eq('オレンジ枠にする項目(辞書にない名前・性格・サブ)', Box.lowKeys(Box.unpack(packed[1])), ['species', 'nature', 'sub0']);
  eq('オレンジ枠にする項目(レベルなし)', Box.lowKeys(Box.unpack(packed[2])), ['level']);
  eq('正しい個体には枠を付けない', Box.lowKeys(Box.unpack(packed[0])), []);
  eq('要確認の個体も保存して読み出せる', (() => { const n = 8; Box.save(n, { name: '', rows: packed }); const b = Box.load(n); localStorage.removeItem(Box.key(n)); return b.rows.map(Box.needsCheck); })(), [false, true, true]);
  eq('要確認の個体を直すと(レベルを入れると)要確認でなくなる', Box.needsCheck(Box.pack({ ...Box.unpack(packed[2]), level: 40 })), false);
  eq('250匹いるBOXに70匹の読み込みは入りきらない', Box.plan(70, [250, 0])[0], { fits: false, room: 50 });
  eq('もう一方のBOXなら入る', Box.plan(70, [250, 0])[1].fits, true);
  eq('ちょうど300匹になる読み込みは入る', Box.plan(50, [250, 0])[0].fits, true);
}

// BOX のリスト(ページ分け・絞り込み)
{
  const mkRow = (i, o = {}) => Box.pack(row({ nickname: `n${i}`, level: 20 + (i % 50), ...o }));
  const rows = Array.from({ length: 90 }, (_, i) => mkRow(i));
  const v0 = Box.view(rows, {});
  eq('1ページ40匹(4列×10行。90匹なら3ページ)', [v0.items.length, v0.pages, v0.page, v0.count, Box.PAGE_SIZE], [40, 3, 0, 90, 40]);
  eq('最後のページは残りの10匹', Box.view(rows, { page: 2 }).items.length, 10);
  eq('ページ送りで続きが出る(41番目から)', Box.view(rows, { page: 1 }).items[0].i, 40);
  eq('範囲外のページは最後のページにそろえる', Box.view(rows, { page: 99 }).page, 2);
  eq('負のページは1ページ目', Box.view(rows, { page: -3 }).page, 0);
  eq('空のBOXは1ページ', [Box.view([], {}).pages, Box.view([], {}).items.length], [1, 0]);
  eq('40匹ちょうどは1ページ(ページ送りは出ない)', Box.view(rows.slice(0, 40), {}).pages, 1);
  eq('41匹は2ページ', Box.view(rows.slice(0, 41), {}).pages, 2);
  eq('新しい順は後ろから', Box.view(rows, { sort: 'newest' }).items[0].i, 89);
  eq('レベルの高い順', Box.view(rows, { sort: 'level' }).items[0].a[2], 69);
  eq('名前の絞り込み(ニックネーム)', Box.view(rows, { query: 'n77' }).items.map((x) => x.i), [77]);
  eq('絞り込み後の件数とページ数', (() => { const v = Box.view(rows, { query: 'n1' }); return [v.count, v.pages]; })(), [11, 1]);

  const ing = rows.map((r, i) => (i % 5 === 0 ? Box.pack(row({ nickname: `n${i}`, ing: ['あまいミツ', 'あんみんトマト', 'ほっこりポテト'] })) : Box.pack(row({ nickname: `n${i}`, ing: ['あまいミツ', 'あんみんトマト', ''] }))));
  eq('食材で絞り込む(その食材を持つ個体だけ)', Box.view(ing, { ingredient: 'ほっこりポテト' }).count, 18);
  eq('食材の絞り込みと名前の絞り込みは両方かかる', Box.view(ing, { ingredient: 'ほっこりポテト', query: 'n10' }).items.map((x) => x.i), [10]);
  eq('どの個体も持たない食材なら0匹で1ページ', (() => { const v = Box.view(ing, { ingredient: 'ピュアなオイル' }); return [v.count, v.pages]; })(), [0, 1]);
  eq('絞り込みの結果がページに収まらなければ分ける', Box.view(rows.concat(rows), { ingredient: 'あまいミツ' }).pages, 5);

  const mixed = rows.map((r, i) => (i === 3 || i === 40 ? Box.pack(row({ nickname: `n${i}`, species: 'ふしぎ' })) : r));
  eq('要確認の数はBOX全体で数える', Box.view(mixed, { query: 'n4' }).flagged, 2);
  eq('要確認だけに絞り込める', Box.view(mixed, { onlyFlag: true }).items.map((x) => x.i), [3, 40]);
  eq('要確認だけでも名前で重ねて絞り込める', Box.view(mixed, { onlyFlag: true, query: 'n40' }).items.map((x) => x.i), [40]);
  eq('クリップボードを読めなかったときは、理由つきで貼り付けの案内を出す', Box.clipboardNotice(null, 'NotAllowedError'), 'クリップボードを読めませんでした(NotAllowedError)。上の欄に長押しで貼り付けて「インポート」を押してください。');
  eq('理由が分からなくても案内する', /^クリップボードを読めませんでした。/.test(Box.clipboardNotice(null)), true);
  eq('クリップボードが空でも案内する', /空でした/.test(Box.clipboardNotice('  \n')), true);
  eq('クリップボードに中身があれば案内はない', Box.clipboardNotice('a,b'), '');
  eq('要確認の印は各個体に付く', Box.view(mixed, {}).items.filter((x) => x.flag).map((x) => x.i), [3]);
}

// 画面の作り直し: タブ・箱のメニュー・編集画面の前後の移動
{
  // ユーザーが出した性格の表(行が上がる項目、列が下がる項目。対角が補正なしの5つ)
  const STATS = ['おてつだいスピード', 'げんき回復量', '食材おてつだい確率', 'メインスキル発生確率', 'EXP獲得量'];
  const CHART = [
    ['がんばりや', 'さみしがり', 'いじっぱり', 'やんちゃ', 'ゆうかん'],
    ['ずぶとい', 'すなお', 'わんぱく', 'のうてんき', 'のんき'],
    ['ひかえめ', 'おっとり', 'てれや', 'うっかりや', 'れいせい'],
    ['おだやか', 'おとなしい', 'しんちょう', 'きまぐれ', 'なまいき'],
    ['おくびょう', 'せっかち', 'ようき', 'むじゃき', 'まじめ'],
  ];
  const mismatches = [];
  CHART.forEach((line, up) => line.forEach((name, down) => {
    const got = Box.natureEffect(name);
    const want = up === down ? null : { up: STATS[up], down: STATS[down] };
    if (JSON.stringify(got) !== JSON.stringify(want)) mismatches.push(`${name}: ${JSON.stringify(got)}`);
  }));
  eq('性格の補正が、ユーザーの表の25件すべてと一致する', mismatches, []);
  eq('表の25の性格は、辞書の25の性格と同じ', CHART.flat().sort(), [...NATURES].sort());
  eq('補正のない性格は5つ(がんばりや・すなお・てれや・きまぐれ・まじめ)', CHART.flat().filter((n) => !Box.natureEffect(n)).sort(), ['がんばりや', 'きまぐれ', 'すなお', 'てれや', 'まじめ']);
  eq('補正のある性格は20(上がる・下がるが別の項目)', Object.values(Box.NATURE_FX).filter(([u, d]) => u !== d).length, 20);
  eq('空の性格・辞書にない性格は補正なし', [Box.natureEffect(''), Box.natureEffect('へんな')], [null, null]);

  const order = [5, 2, 9, 7];
  eq('次の個体へ移る(並びの順)', Box.neighbor(order, 5, 1), 2);
  eq('前の個体へ移る', Box.neighbor(order, 9, -1), 2);
  eq('先頭より前へは移れない', Box.neighbor(order, 5, -1), null);
  eq('末尾より後ろへは移れない', Box.neighbor(order, 7, 1), null);
  eq('並びにない個体からは移れない', Box.neighbor(order, 3, 1), null);
  const rows = Array.from({ length: 90 }, (_, i) => Box.pack(row({ nickname: `n${i}` })));
  const v = Box.view(rows, { sort: 'newest' });
  eq('絞り込み・並べ替え後の全ページ分の並びを返す', [v.order.length, v.order[0], v.order[89]], [90, 89, 0]);
  eq('並びの端から次のページの個体へも移れる(40番目の次は41番目)', Box.neighbor(v.order, v.order[39], 1), v.order[40]);
  eq('個体のページを求める', [Box.pageOf(v.order, v.order[0]), Box.pageOf(v.order, v.order[39]), Box.pageOf(v.order, v.order[40]), Box.pageOf(v.order, 12345)], [0, 0, 1, 0]);
  const edit = Box.replaceAt(rows, 41, Box.pack(row({ nickname: 'その場で保存', level: 70 })));
  eq('その場の保存で件数と他の個体は変わらない', [edit.length, edit[40][0], edit[41][0], edit[42][0], edit[41][2]], [90, 'n40', 'その場で保存', 'n42', 70]);
  eq('箱を1つ消すと、その個体だけが減る', (() => { const r = Box.removeAt(rows, 3); return [r.length, r[3][0], rows.length]; })(), [89, 'n4', 90]);
  eq('範囲外の削除は何も消さない', Box.removeAt(rows, 999).length, 90);

  const prevTab = localStorage.getItem(Box.TAB_KEY);
  try {
    localStorage.removeItem(Box.TAB_KEY);
    eq('タブを覚えていなければ取込み', Box.loadTab(), 'import');
    Box.saveTab('box');
    eq('選んだタブを覚える(BOX)', Box.loadTab(), 'box');
    Box.saveTab('import');
    eq('選んだタブを覚える(取込み)', Box.loadTab(), 'import');
    localStorage.setItem(Box.TAB_KEY, 'へんな値');
    eq('覚えている値が壊れていれば取込み', Box.loadTab(), 'import');
  } finally {
    if (prevTab === null) localStorage.removeItem(Box.TAB_KEY); else localStorage.setItem(Box.TAB_KEY, prevTab);
  }
}

// 見た目(自動・ライト・ダーク)
{
  const prevTheme = localStorage.getItem(Theme.KEY);
  try {
    localStorage.removeItem(Theme.KEY);
    eq('覚えていなければ自動', Theme.load(), 'auto');
    eq('ライトを覚える', (Theme.save('light'), Theme.load()), 'light');
    eq('ダークを覚える', (Theme.save('dark'), Theme.load()), 'dark');
    eq('自動に戻すと覚えている値を消す', (Theme.save('auto'), [Theme.load(), localStorage.getItem(Theme.KEY)]), ['auto', null]);
    localStorage.setItem(Theme.KEY, 'へんな値');
    eq('覚えている値が壊れていれば自動', Theme.load(), 'auto');
    const root = document.createElement('html');
    Theme.apply('light', root); eq('ライトは data-theme に付く', root.dataset.theme, 'light');
    Theme.apply('dark', root); eq('ダークは data-theme に付く', root.dataset.theme, 'dark');
    Theme.apply('auto', root); eq('自動は data-theme を外す(端末の設定に合わせる)', root.dataset.theme, undefined);
    eq('3つの選択肢', [Theme.MODES, Theme.MODES.map((m) => Theme.LABELS[m])], [['auto', 'light', 'dark'], ['自動', 'ライト', 'ダーク']]);
  } finally {
    if (prevTheme === null) localStorage.removeItem(Theme.KEY); else localStorage.setItem(Theme.KEY, prevTheme);
  }
}

// 箱の表示・複数選択・移動・一括編集・まとめて削除
{
  eq('種族名: 6文字以内は1行目だけ', [Box.splitName('サーナイト'), Box.splitName('ウェーニバル')], [{ first: 'サーナイト', rest: '' }, { first: 'ウェーニバル', rest: '' }]);
  eq('種族名: 7文字目以降は2行目', Box.splitName('ピカチュウ(キャプテン)'), { first: 'ピカチュウ(', rest: 'キャプテン)' });
  eq('種族名: 7文字目からが2行目', Box.splitName('バケッチャ(ちゅうだましゅ)'), { first: 'バケッチャ(', rest: 'ちゅうだましゅ)' });
  eq('種族名: 空・未設定でも壊れない', [Box.splitName(''), Box.splitName(undefined)], [{ first: '', rest: '' }, { first: '', rest: '' }]);

  const rows = Array.from({ length: 10 }, (_, i) => Box.pack(row({ nickname: `n${i}`, level: 20 + i })));
  let sel = new Set();
  sel = Box.toggleSelection(sel, 3); sel = Box.toggleSelection(sel, 7);
  eq('選択: 箱を押すと選ぶ(2匹)', [...sel].sort(), [3, 7]);
  eq('選択: もう一度押すと外れる', [...Box.toggleSelection(sel, 3)], [7]);
  eq('選択: 切り替えは元の選択を変えない', sel.size, 2);
  eq('選択: 全部選ぶ(並びのすべて)', Box.selectAll([4, 2, 9]).size, 3);
  eq('選択: 選択を外すと空', new Set().size, 0);

  const picked = Box.pick(rows, [7, 3, 99, -1]);
  eq('選んだ個体だけを BOX の並びの順に取り出す(範囲外は除く)', picked.map((r) => r[0]), ['n3', 'n7']);
  eq('選んだ個体だけの CSV(ヘッダーと2行)', Box.csv(picked).trim().split('\n').length, 3);
  eq('選んだ個体だけの CSV の中身', Box.csv(picked).trim().split('\n').slice(1).map((l) => l.split(',')[0]), ['n3', 'n7']);
  const withBad = rows.map((r, i) => (i === 3 ? Box.pack(row({ nickname: 'n3', species: 'ふしぎ' })) : r));
  eq('選んだ中に確認が必要な個体があれば分かる(コピーを止める)', Box.pick(withBad, [3, 7]).filter(Box.needsCheck).length, 1);
  eq('選んでいない個体が要確認でも、コピーは止めない', Box.pick(withBad, [7, 8]).filter(Box.needsCheck).length, 0);

  eq('BOX移動: 入る(300匹ちょうど)', Box.canMove(50, 250), { fits: true, room: 50 });
  eq('BOX移動: 入りきらなければ移さず、入る数を返す', Box.canMove(70, 250), { fits: false, room: 50 });
  const left = Box.removeMany(rows, [3, 7]);
  eq('BOX移動: 元の BOX から選んだ個体が消え、残りの順番は同じ', [left.length, left.map((r) => r[0])], [8, ['n0', 'n1', 'n2', 'n4', 'n5', 'n6', 'n8', 'n9']]);
  eq('まとめて削除: 範囲外の番号は何も消さない', Box.removeMany(rows, [99]).length, 10);
  eq('まとめて削除は元の配列を変えない', rows.length, 10);

  const base = Box.pack(row({ nickname: 'a', level: 40, skillLevel: 3, ribbon: 500, mint: true, shiny: true }));
  const one = Box.bulkApply([base], [0], {});
  eq('一括編集: 何も指定しなければ全項目が変わらない', one[0], base);
  const lv = Box.unpack(Box.bulkApply([base], [0], { level: 70 })[0]);
  eq('一括編集: レベルだけ変える(ほかは変えない)', [lv.level, lv.skillLevel, lv.ribbon, lv.mint, lv.shiny], [70, 3, 500, true, true]);
  const all = Box.unpack(Box.bulkApply([base], [0], { level: 10, skillLevel: 6, ribbon: 2000, mint: false, shiny: false })[0]);
  eq('一括編集: 5項目すべてを変える', [all.level, all.skillLevel, all.ribbon, all.mint, all.shiny], [10, 6, 2000, false, false]);
  const part = Box.bulkApply(rows, [2, 4], { ribbon: 1000 });
  eq('一括編集: 選んだ個体だけが変わる(件数と順番はそのまま)', [part.length, part.map((r) => r[9]), part.map((r) => r[0]).join('')], [10, [0, 0, 1000, 0, 1000, 0, 0, 0, 0, 0], 'n0n1n2n3n4n5n6n7n8n9']);
  eq('一括編集: 元の配列は変えない', rows[2][9], 0);
  eq('一括編集: ミントを「使わない」(false)に変えられる(「変えない」とは別)', Box.unpack(Box.bulkApply([base], [0], { mint: false })[0]).mint, false);
  eq('一括編集: 名前・食材・性格・サブスキルは変わらない', (() => { const b = Box.bulkApply([base], [0], { level: 55, ribbon: 0 })[0]; return [b[0], b[1], b[4], b[5], b[6]]; })(), [base[0], base[1], base[4], base[5], base[6]]);
}

// タイプ・サブスキルの絞り込みと並べ替え
{
  const spOf = (types) => POKEMON.filter((p) => types.includes(p.type));
  const pika = POKEMON.find((p) => p.name === 'ピカチュウ');
  const mk = (species, i, sub = ['', '', '', '', '']) => Box.pack(row({ nickname: `n${i}`, species, sub }));
  eq('全種族にタイプがある(18種のどれか)', POKEMON.every((p) => POKEMON_TYPES.some((t) => t[0] === p.type)), true);
  eq('タイプは18種', POKEMON_TYPES.length, 18);
  eq('ピカチュウはでんき', Box.typeOf('ピカチュウ'), 'electric');
  eq('データにない名前のタイプは undefined', Box.typeOf('ふしぎ'), undefined);

  const fire = POKEMON.find((p) => p.type === 'fire').name, water = POKEMON.find((p) => p.type === 'water').name, elec = pika.name;
  const rows = [mk(fire, 0), mk(water, 1), mk(elec, 2), mk(fire, 3), mk('ふしぎ', 4)];
  eq('タイプで絞り込む(1つ)', Box.view(rows, { types: ['fire'] }).items.map((x) => x.i), [0, 3]);
  eq('タイプで絞り込む(複数はどれか)', Box.view(rows, { types: ['fire', 'water'] }).items.map((x) => x.i), [0, 1, 3]);
  eq('タイプを選ぶと、タイプ不明の個体は出ない', Box.view(rows, { types: ['fire', 'water', 'electric'] }).items.map((x) => x.i).includes(4), false);
  eq('タイプを選ばなければ全員', Box.view(rows, { types: [] }).count, 5);

  const s1 = 'おてつだいスピードM', s2 = 'きのみの数S', s3 = '食材確率アップM';
  const subRows = [mk(fire, 0, [s1, s2, '', '', '']), mk(fire, 1, [s1, '', '', '', '']), mk(fire, 2, [s2, s3, s1, '', '']), mk(fire, 3)];
  eq('サブスキル: 1つを持つ個体', Box.view(subRows, { subs: [s1] }).items.map((x) => x.i), [0, 1, 2]);
  eq('サブスキル: 複数を選んだら、すべて持つ個体だけ', Box.view(subRows, { subs: [s1, s2] }).items.map((x) => x.i), [0, 2]);
  eq('サブスキル: 3つすべて持つ個体', Box.view(subRows, { subs: [s1, s2, s3] }).items.map((x) => x.i), [2]);
  eq('サブスキル: 持たない組み合わせは0匹', Box.view(subRows, { subs: [s3, s1, s2, 'ゆめのかけらボーナス'] }).count, 0);

  eq('タイプとサブスキルは両方かかる', Box.view([mk(fire, 0, [s1, '', '', '', '']), mk(water, 1, [s1, '', '', '', '']), mk(fire, 2)], { types: ['fire'], subs: [s1] }).items.map((x) => x.i), [0]);
  eq('名前・食材・タイプ・サブスキルは重ねて絞り込める', Box.view([mk(fire, 0, [s1, '', '', '', '']), mk(fire, 1, [s1, '', '', '', ''])], { types: ['fire'], subs: [s1], query: 'n1' }).items.map((x) => x.i), [1]);

  const sorted = Box.view([mk(elec, 0), mk(water, 1), mk(fire, 2), mk('ふしぎ', 3)], { sort: 'type' }).items.map((x) => x.i);
  eq('タイプ順: ノーマル→ほのお→みず→でんき…の順で、タイプ不明は最後', sorted, [2, 1, 0, 3]);
  eq('タイプ順: 同じタイプは種族名順', (() => { const [a, b] = spOf(['water']).slice(0, 2).map((p) => p.name).sort((x, y) => x.localeCompare(y, 'ja')); return Box.view([mk(b, 0), mk(a, 1)], { sort: 'type' }).items.map((x) => x.a[1]); })().join() === spOf(['water']).slice(0, 2).map((p) => p.name).sort((x, y) => x.localeCompare(y, 'ja')).join(), true);
  eq('追加順・新しい順・レベル順・種族名順は今までどおり', [Box.view(rows, { sort: 'added' }).items[0].i, Box.view(rows, { sort: 'newest' }).items[0].i], [0, 4]);

  eq('絞り込みを解除すると(条件なし)全員が戻る', Box.view(rows, {}).count, 5);
  const f = Box.view(rows, { types: ['fire'] });
  eq('絞り込み中の件数: 全体の匹数と、表示する匹数', [f.total, f.count], [5, 2]);
  eq('絞り込みなしでも全体の匹数を返す', Box.view(rows, {}).total, 5);
  eq('絞り込み中でも、要確認の数はBOX全体で数える', (() => { const arr = [mk(fire, 0), mk('ふしぎ', 1), mk(water, 2)]; return Box.view(arr, { types: ['fire'] }).flagged === arr.filter(Box.needsCheck).length; })(), true);
}

// 色の四角アイコン・図鑑番号順・向きの逆・ニックネームだけ・複製
{
  const mk = (species, i, nick = '') => Box.pack(row({ nickname: nick, species, level: 10 + i }));
  eq('色の四角アイコンは全種族にある', POKEMON.filter((p) => !POKE_ICONS[p.name]).map((p) => p.name), []);
  eq('アイコンの形: 通常色・色違いの色・四角たち', (() => { const d = POKE_ICONS['ピカチュウ']; return [d[0].length > 0, d[1].length === d[0].length, d[2].length > 0 && d[2][0].length === 6]; })(), [true, true, true]);
  eq('色違い用の色は、通常色と違う種族がある', POKEMON.some((p) => POKE_ICONS[p.name][0].join() !== POKE_ICONS[p.name][1].join()), true);
  eq('バケッチャ(こだましゅ)と(ギガだましゅ)は別のアイコン', POKE_ICONS['バケッチャ(こだましゅ)'][2].length >= 1 && JSON.stringify(POKE_ICONS['バケッチャ(こだましゅ)']) !== JSON.stringify(POKE_ICONS['バケッチャ(ギガだましゅ)']), true);

  const rows = [mk('ミュウ', 0, 'ゆめ'), mk('フシギダネ', 1), mk('ピカチュウ', 2), mk('ふしぎ', 3)];
  eq('図鑑番号順(データにない名前は最後)', Box.view(rows, { sort: 'dex' }).items.map((x) => x.i), [1, 2, 0, 3]);
  eq('向きを逆にする(追加順)', Box.view(rows, { reverse: true }).items.map((x) => x.i), [3, 2, 1, 0]);
  eq('向きを逆にする(レベル順は低い順に)', Box.view(rows, { sort: 'level', reverse: true }).items.map((x) => x.i), [0, 1, 2, 3]);
  eq('ニックネームをつけた個体だけ', Box.view(rows, { nicknamed: true }).items.map((x) => x.i), [0]);
  eq('図鑑番号の引き方', [Box.noOf('フシギダネ'), Box.noOf('ふしぎ')], [1, 1e9]);

  const dup = Box.duplicate(rows, 0);
  eq('複製は末尾に同じ個体を足す', [dup.length, JSON.stringify(dup[4]) === JSON.stringify(dup[0])], [5, true]);
  dup[4][6][0] = 'x';
  eq('複製は元の個体とは別物(サブスキルを共有しない)', dup[0][6][0] === 'x', false);
  eq('複製しても元の並びは変わらない', rows.length, 4);
}

// メインスキル名(種族から引く・スクショで読んだ名前との突き合わせ)
{
  eq('全258種のスキル名がある', POKEMON.every((p) => MAIN_SKILLS[p.name]), true);
  eq('種族から引く', [Match.skillInfo('フシギダネ').name, Match.skillInfo('ミミッキュ').name], ['食材ゲットS', 'ばけのかわ (きのみバースト)']);
  eq('姿違いも引ける', [Match.skillInfo('ウパー(パルデア)').state, Match.skillInfo('バケッチャ(こだましゅ)').state], ['ok', 'ok']);
  eq('種族が未選択・辞書にないときは none', [Match.skillInfo('').state, Match.skillInfo('そんなポケモン').state], ['none', 'none']);
  eq('スキルがデータにない種族は unknown', (() => { const keep = MAIN_SKILLS['ピカチュウ']; delete MAIN_SKILLS['ピカチュウ']; const st = Match.skillInfo('ピカチュウ').state; MAIN_SKILLS['ピカチュウ'] = keep; return st; })(), 'unknown');
  eq('読んだ名前と合えば ok(末尾のゴミ・(ランダム)の有無・括弧の空白は無視)', [
    Match.skillInfo('フシギダネ', '食材ゲットS$S').state, Match.skillInfo('ゲンガー', 'エナジーチャージS').state, Match.skillInfo('ミミッキュ', 'ばけのかわ(きのみバースト)').state,
  ], ['ok', 'ok', 'ok']);
  eq('読んだ名前と食い違えば mismatch(読んだ名前を返す)', [Match.skillInfo('フシギダネ', 'げんきチャージS$S').state, Match.skillInfo('フシギダネ', 'げんきチャージS$S').read], ['mismatch', 'げんきチャージS']);
  eq('読めない・辞書にない名前は食い違いと見なさない', [Match.skillInfo('フシギダネ', '').state, Match.skillInfo('フシギダネ', '####').state], ['ok', 'ok']);
  eq('スキル名の読み違い(1字)は直る', Match.skillOf('おてつだいブ一スト') !== '', true);
  eq('カッコ付きの名前は、カッコの前で照合する(末尾のゴミがあっても)', [Match.skillOf('はどうだん(ゆめのかけらゲットS5S)'), Match.skillOf('はどうだん(ゆめのかけらゲットS)')], ['はどうだん(ゆめのかけらげつとS)', 'はどうだん(ゆめのかけらげつとS)']);
  eq('カッコの前が短すぎたり、複数に当たったりするときは使わない', [Match.skillOf('き(ゴミ)'), Match.skillOf('(ゴミ)')], ['', '']);
}

// ニックネームの個体の種族推定(メインスキル+食材の個数・同じ絵+食材の絵の特徴)
{
  const clueOf = (name, comboIdx = 0) => {
    const c = Match.combos(name)[comboIdx], a = c.ing[0];
    return { amount: [c.amt[1], c.amt[2]], s21: c.ing[1] === a ? 1 : 0, s31: c.ing[2] === a ? 1 : 0, s32: c.ing[1] === c.ing[2] ? 1 : 0, color: [colorOf(c.ing[1]), colorOf(c.ing[2])] };
  };
  // 食材の表どおりの色(読み取った結果のかわり)
  const colorOf = (g) => { const [u, d, up, dp] = INGREDIENT_COLORS[g]; return { up: { name: u, pct: up }, down: { name: d, pct: dp } }; };
  const nutObs = { up: { name: 'オレンジ', pct: 40 }, down: { name: '茶', pct: 32 } };
  eq('食材の色: 別の表(5つ目)があれば近いほうで比べる', [Match.colorDist(nutObs, INGREDIENT_COLORS['ひとくちナッツ']), Match.colorDist(nutObs, INGREDIENT_COLORS['マメミート'])], [0, 101]);
  eq('食材の色の表は20種(どの種族の食材も揃っている)', [Object.keys(INGREDIENT_COLORS).length, POKEMON.every((p) => (p.myth ?? p.ing).every((g) => INGREDIENT_COLORS[g]?.length >= 4))], [20, true]);
  const monmen = Match.guessSpecies(MAIN_SKILLS['モンメン'], { amount: [5, 7], s21: 1, s31: 1, s32: 1, color: [colorOf('ひとくちナッツ'), colorOf('ひとくちナッツ')] });
  eq('モンメン(新種族): 進化の系統・スキル・色アイコン・推定', [Match.finals('モンメン'), MAIN_SKILLS['エルフーン'], !!POKE_ICONS['モンメン'], monmen.options], [['エルフーン'], 'げんきチャージS', true, ['エルフーン']]);
  eq('系統が1つなら最終進化を自動で選ぶ(ミミッキュ)', Match.guessSpecies(MAIN_SKILLS['ミミッキュ'], clueOf('ミミッキュ')), { kind: 'single', species: 'ミミッキュ', options: ['ミミッキュ'] });
  eq('進化前のスキル・食材でも最終進化(ムウマ → ムウマージ)', Match.guessSpecies(MAIN_SKILLS['ムウマ'], { ...clueOf('ムウマ'), color: null }).species ?? Match.guessSpecies(MAIN_SKILLS['ムウマ'], clueOf('ムウマ')).options[0], 'ムウマージ');
  const g = Match.guessSpecies(MAIN_SKILLS['フシギダネ'], clueOf('フシギダネ'));
  eq('食材の絵がはっきり合わない系統は外す(フシギダネ: リザードンは外れる)', [g.kind, g.ranked, g.options[0], g.options.includes('リザードン')], ['single', true, 'フシギバナ', false]);
  const wrong = { up: { name: '青', pct: 90 }, down: { name: '紫', pct: 90 } };
  eq('絵の読み取りが大きく外れているときは外さない', Match.guessSpecies(MAIN_SKILLS['フシギダネ'], { ...clueOf('フシギダネ'), color: [wrong, wrong] }).options.includes('リザードン'), true);
  const yadon = Match.guessSpecies(MAIN_SKILLS['ヤドン'], { amount: [1, 2], s21: null, s31: null, s32: null, color: [colorOf('おいしいシッポ'), colorOf('おいしいシッポ')] });
  eq('ヤドンのしっぽなら、イーブイ系は候補から外れる', [yadon.options.includes('ヤドキング'), yadon.options.includes('ブースター')], [true, false]);
  eq('絵の特徴がなければ並べ替えない', Match.guessSpecies(MAIN_SKILLS['フシギダネ'], { ...clueOf('フシギダネ'), color: null }).ranked, false);
  eq('分岐進化は最終進化の候補を出す(イーブイ)', (() => { const r = Match.guessSpecies(MAIN_SKILLS['イーブイ'], { ...clueOf('イーブイ'), amount: [null, null], s21: null, s31: null, s32: null }); return r.kind; })(), 'choose');
  eq('どの種族の表にもない個数は、読めなかった扱い(ヤドン: x1 を 14 と読んでも候補が残る)', Match.guessSpecies(MAIN_SKILLS['ヤドン'], { amount: [14, 2], s21: null, s31: null, s32: null }).kind !== 'none', true);
  // 姿の色: アイコンの塗りの色そのものを姿の画素とみなす
  const spriteOf = (name) => POKE_ICONS[name][0].flatMap((h) => Array.from({ length: 30 }, () => Match.lab([1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)))).flat());
  eq('姿の色: その種族のアイコンの色が一番合う', Match.spriteScore(spriteOf('ヒトカゲ'), 'ヒトカゲ') < Match.spriteScore(spriteOf('ヒトカゲ'), 'フシギダネ'), true);
  const noColor = { amount: [null, null], s21: null, s31: null, s32: null };
  const lizard = Match.guessSpecies(MAIN_SKILLS['ヒトカゲ'], { ...noColor, sprite: spriteOf('ヒトカゲ') });
  eq('姿の色で、系統の並びの先頭が入れ替わる(食材の絵がないとき)', [lizard.kind, lizard.options[0], lizard.colored], ['choose', 'リザードン', true]);
  eq('色違いの個体には姿の色を使わない', Match.guessSpecies(MAIN_SKILLS['ヒトカゲ'], { ...noColor, sprite: spriteOf('ヒトカゲ') }, { shiny: true }).colored, false);
  const shinyOf = (name) => POKE_ICONS[name][1].flatMap((h) => Array.from({ length: 30 }, () => Match.lab([1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)))).flat());
  eq('色違いの色に近いときは、色違いとみなして姿の色を使わない', (() => { const r = Match.guessSpecies(MAIN_SKILLS['ヒトカゲ'], { ...noColor, sprite: shinyOf('ヒトカゲ') }); return [r.shinyGuess, r.colored]; })(), [true, false]);
  eq('姿の色が分からなければ使わない', Match.guessSpecies(MAIN_SKILLS['ヒトカゲ'], { ...noColor, sprite: [] }).colored, false);
  eq('どれにも合わなければ none', Match.guessSpecies(MAIN_SKILLS['フシギダネ'], { amount: [null, null], s21: 1, s31: 0, s32: 1 }).kind, 'none');
  eq('スキル名が読めないときは、スキルでは絞らない', Match.candidates('ありえないスキル名です', { amount: [5, 7], s21: 1, s31: 1, s32: 1 }).includes('モンメン'), true);
  eq('きのみの絵の色: 見本そのものなら、そのタイプ', Match.berryType(BERRY_FEAT.poison), 'poison');
  eq('きのみの絵の色: 見本から遠い・2つの間で迷うなら使わない', [Match.berryType([0, 0, 0]), Match.berryType(null), Match.berryType(BERRY_FEAT.poison.map((v, i) => (v + BERRY_FEAT.fairy[i]) / 2))], ['', '', '']);
  eq('きのみがどくなら、ほかのタイプの種族を候補から外す(ウパー(パルデア)とウパー)', (() => { const c = { ...clueOf('ウパー(パルデア)'), berry: BERRY_FEAT.poison }; const n = Match.candidates(MAIN_SKILLS['ウパー(パルデア)'], c); return [n.includes('ウパー(パルデア)'), n.includes('ウパー'), n.every((x) => Match.find(x).type === 'poison')]; })(), [true, false, true]);
  eq('絞って1つも残らないときは、きのみを使わない', (() => { const c = { ...clueOf('フシギダネ'), berry: BERRY_FEAT.fairy }; return Match.candidates(MAIN_SKILLS['フシギダネ'], c).includes('フシギダネ'); })(), true);
  eq('食材の絵の合い具合は、同じ食材の並びなら 0', Match.ingredientFit('フシギダネ', clueOf('フシギダネ').color), 0);
  eq('食材の絵: 色の名前が違えば大きく、割合の差は小さく数える', [Match.colorDist(colorOf('ほっこりポテト'), INGREDIENT_COLORS['ほっこりポテト']), Match.colorDist({ up: { name: 'うす茶', pct: 60 }, down: { name: 'オレンジ', pct: 40 } }, INGREDIENT_COLORS['ほっこりポテト']), Match.colorDist(colorOf('ほっこりポテト'), INGREDIENT_COLORS['あじわいキノコ'])], [0, 20, 200]);
  eq('食材の絵: 名札に隠れて取れない側は数えない', Match.colorDist({ up: { name: 'なし', pct: 0 }, down: { name: 'オレンジ', pct: 48 } }, INGREDIENT_COLORS['ほっこりポテト']), 0);
  eq('特徴がなければ null', Match.ingredientFit('フシギダネ', null), null);
}

// CSV・TSV の読み込み
{
  const pick = (r) => ({ nickname: r.nickname, species: r.species, level: r.level, skillLevel: r.skillLevel, ing: r.ing, nature: r.nature, sub: r.sub, shiny: r.shiny, mint: r.mint, ribbon: r.ribbon });
  const mine = [
    row({ nickname: 'たろう', skillLevel: 6, shiny: true, mint: true, ribbon: 1000, sub: ['おてつだいボーナス', 'きのみの数S', '', '', ''] }),
    row({ nickname: 'a,b "c"', species: 'カメックス', level: 61, skillLevel: 5, ing: ['モーモーミルク', 'モーモーミルク', 'マメミート'], nature: 'ひかえめ', sub: ['スキル確率アップM', '', '', '', ''] }),
    row({ nickname: '', skillLevel: '', ribbon: 200 }),
  ];
  const back = Import.parse(Csv.build(mine));
  eq('このアプリのCSVは往復して同じ内容に戻る', back.rows.map(pick), mine.map((r) => pick({ ...r, ribbon: r.ribbon ?? 0, mint: !!r.mint, shiny: !!r.shiny })));
  eq('往復で確認の印も注意も付かない', back.rows.map((r) => [r.low.length, r.notes.length]), [[0, 0], [0, 0], [0, 0]]);
  eq('往復で問題は出ない', back.problems, []);

  const nito = [
    'ニックネーム,ポケモン,レベル,スキルレベル,食材1,食材2,食材3,メインスキル,せいかく,まっしろミント,Lv10,Lv25,Lv50,Lv70,Lv80,一緒に眠った時間,色違い,お気に入り',
    'しぐれ,カメックス,61,5,モーモーミルク,モーモーミルク,モーモーミルク,食材ゲットS,ひかえめ,1,おてつだいスピードM,きのみの数S,,,,700,1,🔴🔵',
    ',フシギダネ,30,3,あまいミツ,あんみんトマト,,,ようき,0,,,,,,0,0,',
  ].join('\n');
  const n = Import.parse(nito);
  eq('個体値計算機の日本語のエクスポート: 2匹読める', n.rows.length, 2);
  eq('個体値計算機: 名前・レベル・食材・性格', [n.rows[0].nickname, n.rows[0].species, n.rows[0].level, n.rows[0].skillLevel, n.rows[0].ing, n.rows[0].nature], ['しぐれ', 'カメックス', 61, 5, ['モーモーミルク', 'モーモーミルク', 'モーモーミルク'], 'ひかえめ']);
  eq('個体値計算機: サブスキルは Lv10/25/50/70/80 の順', n.rows[0].sub, ['おてつだいスピードM', 'きのみの数S', '', '', '']);
  eq('個体値計算機: 700時間は500の段階、ミントと色違いは1', [n.rows[0].ribbon, n.rows[0].mint, n.rows[0].shiny], [500, true, true]);
  eq('個体値計算機: メインスキルとお気に入りは読まない(印も付かない)', [n.rows[0].low, n.rows[0].notes], [[], []]);
  // 古い形(版58より前に保存したCSV)も読める
  const old = Import.parse(Csv.OLD_HEADER.join(',') + '\nしぐれ,カメックス,61,5,モーモーミルク,モーモーミルク,モーモーミルク,ひかえめ,おてつだいスピードM,きのみの数S,,,,1,1,700');
  eq('古い形のCSVも読める', [old.rows.length, old.rows[0].species, old.rows[0].level, old.rows[0].nature, old.rows[0].sub, old.rows[0].shiny, old.rows[0].mint, old.rows[0].ribbon, old.rows[0].low], [1, 'カメックス', 61, 'ひかえめ', ['おてつだいスピードM', 'きのみの数S', '', '', ''], true, true, 500, []]);
  eq('個体値計算機の「名前 (姿)」の書き方も読める', Import.parse('ポケモン,レベル\nピカチュウ (キャプテン),10').rows[0].species, 'ピカチュウ(キャプテン)');
  eq('新しい形のCSVは古い形と同じ個体に戻る', Import.parse(Csv.build([row({ nickname: 'x', skillLevel: 4, shiny: true, mint: true, ribbon: 500 })])).rows.map(pick), [pick({ ...row({ nickname: 'x', skillLevel: 4, ribbon: 500 }), shiny: true, mint: true })]);
  eq('個体値計算機: 食材3が空でも読める', [n.rows[1].ing, n.rows[1].ribbon, n.rows[1].mint], [['あまいミツ', 'あんみんトマト', ''], 0, false]);
  eq('ribbon の段階の区切り', ['199', '200', '499', '500', '999', '1000', '1999', '2000', '', 'x'].map((h) => Import.parse(`ポケモン,ribbon\nフシギダネ,${h}`).rows[0].ribbon), [0, 200, 200, 500, 500, 1000, 1000, 2000, 0, 0]);

  const en = Import.parse('Pokemon,Ingredient 1,sleeping time shared,mint,shiny,nickname,level,nature,skill level\nフシギダネ,あまいミツ,1000,true,TRUE,さん,10,ようき,2');
  eq('英語の列名と順番違い、true も受け付ける', pick(en.rows[0]), { nickname: 'さん', species: 'フシギダネ', level: 10, skillLevel: 2, ing: ['あまいミツ', '', ''], nature: 'ようき', sub: ['', '', '', '', ''], shiny: true, mint: true, ribbon: 1000 });
  const tsv = Import.parse('ニックネーム\tポケモン\tレベル\nたろう\tフシギダネ\t12');
  eq('タブ区切り(TSV)も読める', [tsv.rows[0].nickname, tsv.rows[0].species, tsv.rows[0].level], ['たろう', 'フシギダネ', 12]);
  const bom = Import.parse('﻿nickname,Pokemon,level\r\nあ,フシギダネ,5\r\nい,フシギダネ,6\r\n');
  eq('BOM と CRLF があっても読める', bom.rows.map((r) => r.nickname + r.level), ['あ5', 'い6']);
  eq('ニックネームのカンマ・引用符・値の中の改行', Import.parse('nickname,Pokemon,level\n"a,b ""c""",フシギダネ,5\n"x\ny",フシギダネ,6').rows.map((r) => r.nickname), ['a,b "c"', 'x\ny']);
  eq('行番号は値の中の改行を数える', Import.parse('nickname,Pokemon,level\n"x\ny",フシギダネ,6\nz,フシギダネ,7').rows.map((r) => r.line), [2, 4]);

  const odd = Import.parse('nickname,Pokemon,level,nature,Lv10,ing 2\nあ,ポケモンでない,5,ふしぎ,ねむけ,へんなもの');
  eq('辞書にない名前は種族を空にして印と注意を付ける', [odd.rows[0].species, odd.rows[0].nickname, odd.rows[0].low.includes('species')], ['', 'あ', true]);
  eq('辞書にない性格・サブ・食材は値を残して印を付ける', [odd.rows[0].nature, odd.rows[0].sub[0], odd.rows[0].ing[1], odd.rows[0].low.slice(1)], ['ふしぎ', 'ねむけ', 'へんなもの', ['ing', 'nature', 'sub0']]);
  eq('辞書にない値は3の検査で止まる(出力しない)', Match.checkRow({ ...odd.rows[0], pending: false }).errors.length > 0, true);
  eq('英語名は辞書にないので印が付く', Import.parse('Pokemon\nBulbasaur').rows[0].low, ['species', 'level', 'nature']);
  eq('レベルがなければ印と注意を付ける', [Import.parse('Pokemon\nフシギダネ').rows[0].low, Number.isNaN(Import.parse('Pokemon\nフシギダネ').rows[0].level)], [['level', 'nature'], true]);
  eq('食材1は種族で決まる(相手のインポートと同じ)', Import.parse('Pokemon,ing 1,ing 2\nフシギダネ,げきからハーブ,あんみんトマト').rows[0].ing, ['あまいミツ', 'あんみんトマト', '']);
  eq('空行は読み飛ばす', Import.parse('Pokemon,level\nフシギダネ,5\n\n,\nフシギダネ,6\n').rows.length, 2);

  eq('壊れた行: 引用符が閉じていない', Import.parse('nickname,Pokemon,level\nあ,フシギダネ,5\n"い,フシギダネ,6\nう,フシギダネ,7').problems, [{ line: 3, message: '引用符(")が閉じていません。ここから先は読めませんでした。' }]);
  eq('壊れた行より前の行は読める', Import.parse('nickname,Pokemon,level\nあ,フシギダネ,5\n"い,フシギダネ,6').rows.map((r) => r.nickname), ['あ']);
  eq('列名がなければ止める', Import.parse('あ,い,う\nえ,お,か').problems.length, 1);
  eq('個体値計算機のテキスト形式は対応外と案内する', /テキスト形式/.test(Import.parse('abcdefghijkl@nick').problems[0].message), true);
  eq('空の中身', Import.parse('  \n').rows.length + Import.parse('  \n').problems.length, 1);
  eq('列名だけで個体がなければ案内する', Import.parse('nickname,Pokemon,level').problems.length, 1);
  eq('UTF-8 のバイト列を読める', Import.decode(new TextEncoder().encode('ポケモン')), 'ポケモン');
  eq('Shift_JIS のバイト列も読める', Import.decode(new Uint8Array([0x83, 0x7C, 0x83, 0x50, 0x83, 0x82, 0x83, 0x93]).buffer), 'ポケモン');
}

// 進化の系統
const inLines = POKEMON.map((p) => p.name).filter((n) => Match.line(n).includes(n));
eq('全種族がどれかの系統に入る', inLines.length, POKEMON.length);
eq('進化の登録は辞書にある種族だけ', Object.entries(EVOLVES_TO).flatMap(([a, b]) => [a, ...b]).filter((n) => !Match.find(n)), []);
eq('系統は1つの根から広がる(進化元が2つの種族がない)',
  Object.values(EVOLVES_TO).flat().filter((n, i, all) => all.indexOf(n) !== i), []);
eq('フシギダネの系統', Match.line('フシギバナ'), ['フシギダネ', 'フシギソウ', 'フシギバナ']);
eq('ピカチュウの系統は進化前を含む', Match.line('ピカチュウ'), ['ピチュー', 'ピカチュウ', 'ライチュウ']);
eq('イベントのピカチュウは進化しない', Match.line('ピカチュウ(ホリデー)'), ['ピカチュウ(ホリデー)']);
eq('分岐の系統(ヤドン)', Match.line('ヤドン'), ['ヤドン', 'ヤドラン', 'ヤドキング']);
eq('イーブイは9種の系統', Match.line('イーブイ').length, 9);
eq('一本道の最終進化形', Match.finals('フシギダネ'), ['フシギバナ']);
eq('途中からの最終進化形', Match.finals('フシギソウ'), ['フシギバナ']);
eq('最終進化形は自分自身', Match.finals('フシギバナ'), ['フシギバナ']);
eq('分岐は複数の最終進化形(ヤドン)', Match.finals('ヤドン'), ['ヤドラン', 'ヤドキング']);
eq('分岐は複数の最終進化形(キルリア)', Match.finals('キルリア'), ['サーナイト', 'エルレイド']);
eq('ラルトスの最終進化形は2つ', Match.finals('ラルトス'), ['サーナイト', 'エルレイド']);
eq('ウパーの2つの姿は別の系統', [Match.finals('ウパー'), Match.finals('ウパー(パルデア)')], [['ヌオー'], ['ドオー']]);
eq('進化しない種族', Match.finals('ミュウ'), ['ミュウ']);
eq('子孫(フシギダネ)', Match.descendants('フシギダネ'), ['フシギソウ', 'フシギバナ']);

// スキルレベルの読み取り
eq('「71」は最後の1桁を使う', Match.skillLevelFrom('71'), 1);
eq('1桁はそのまま', Match.skillLevelFrom('6'), 6);
eq('9は範囲外', Match.skillLevelFrom('9'), null);
eq('0は範囲外', Match.skillLevelFrom('0'), null);
eq('読めなければ null', Match.skillLevelFrom(''), null);
eq('スキルレベル71は出力を止める', Match.checkRow(row({ skillLevel: 71 })).errors.length, 1);
eq('スキルレベル0は出力を止める', Match.checkRow(row({ skillLevel: 0 })).errors.length, 1);
eq('スキルレベル8は通る', Match.checkRow(row({ skillLevel: 8 })).errors.length, 0);

// ポケモンのレベルの読み取り
eq('ゲームの最大レベルは70', Match.GAME_MAX_LEVEL, 70);
eq('レベル2桁', Match.levelFrom('23'), 23);
eq('レベル1桁', Match.levelFrom('7'), 7);
eq('最大レベルは通る', Match.levelFrom('70'), 70);
eq('最大レベルを超える値は認めない(「Lv.1」を「71」と読む誤読も止まる)', Match.levelFrom('71'), null);
eq('3桁は認めない', Match.levelFrom('123'), null);
eq('0は認めない', Match.levelFrom('0'), null);
eq('読めなければ null', Match.levelFrom(''), null);
eq('数字以外が混じれば null', Match.levelFrom('2x3'), null);
const cols = (s) => [...s].map((c) => c === '#');
eq('「Lv. 23」の数字の範囲は、いちばん広いすき間より右', Reader.levelDigitSpan(cols('##.###.#....##.##')), [12, 16, 2]);
eq('「Lv. 1」の細い数字も拾う', Reader.levelDigitSpan(cols('##.###.#.....#')), [13, 13, 1]);
eq('接した数字は1かたまり(桁数の下限は1)', Reader.levelDigitSpan(cols('##.###.#....#####')), [12, 16, 1]);
eq('緑の文字が1かたまりなら読まない', Reader.levelDigitSpan(cols('..####..')), null);
eq('緑の文字がなければ読まない', Reader.levelDigitSpan(cols('......')), null);

// 画面の目印。画像は持たず、色の領域で画面を組み立てる(幅900の画面)
const GREEN = [30, 220, 90], RED = [255, 120, 85], ORANGE = [255, 190, 60], WHITE = [255, 255, 255];
const screen = (...rects) => ({
  W: 900, H: 2000,
  px: (x, y) => rects.find(([x0, y0, x1, y1]) => x >= x0 && x < x1 && y >= y0 && y < y1)?.[4] ?? WHITE,
});
const band = (y, h = 50) => [0, y, 900, y + h, GREEN];
const nameCard = [0, 120, 30, 270, RED];
const skillBand = band(735), statusBand = band(1590);
const frame = [[50, 850, 850, 854, ORANGE], [50, 1040, 850, 1054, ORANGE]];
const spot = (r) => (r ? { skill: r.skill.a, status: r.status.a, frameBottom: r.frameBottom } : null);
const expected = { skill: 735, status: 1590, frameBottom: 1053 };

eq('帯が2本の画面', spot(Reader.locate(screen(nameCard, skillBand, statusBand, ...frame))), expected);
eq('上に「おてつだい能力」の帯が写る画面', spot(Reader.locate(screen(nameCard, band(7), skillBand, statusBand, ...frame))), expected);
eq('上の帯の下に、中央だけオレンジの絵がある画面', spot(Reader.locate(screen(nameCard, band(7), [420, 300, 480, 360, ORANGE], skillBand, statusBand, ...frame))), expected);
eq('上の帯が細く切れている画面', spot(Reader.locate(screen(nameCard, band(0, 10), skillBand, statusBand, ...frame))), expected);
eq('メインスキルの枠がなければ見つからない', Reader.locate(screen(nameCard, band(7), skillBand, statusBand)), null);
eq('詳細ステータスの帯がなければ見つからない', Reader.locate(screen(nameCard, band(7), skillBand, ...frame)), null);

// 選択: 表示を絞ったら、見えない個体は選ばれたままにしない
eq('絞ると、見えない個体の選択が外れる', [...Box.visiblePicked(new Set([0, 1, 2, 5]), [1, 5, 7])].sort(), [1, 5]);
eq('表示中が空なら、選択も空', Box.visiblePicked(new Set([0, 1]), []).size, 0);
eq('表示中の全員が選ばれていれば「外す」', Box.allPicked(new Set([1, 5, 7]), [1, 5, 7]), true);
eq('選んだ数が同じでも、見えない個体なら「全部」のまま', Box.allPicked(new Set([0, 1, 2]), [3, 4, 5]), false);
eq('表示中の一部だけなら「全部」', Box.allPicked(new Set([1]), [1, 5]), false);
eq('表示中が0匹なら「全部」', Box.allPicked(new Set([1]), []), false);

// 読み取り用データの読み込み。失敗しても止まらない
const outcome = (p) => p.then((v) => `成功 ${v}`, () => '失敗');
const SKILL_MAX6 = ['いやしのはどう (げんきエールS)', 'おてつだいブースト', 'きのみジュース (げんきオールS)', 'きのみバースト', 'げんきエールS', 'げんきオールS', 'げんきチャージS', 'つきのひかり (げんきチャージS)', 'ばけのかわ (きのみバースト)', 'ほっぺすりすり (げんきエールS)', 'みかづきのいのり (げんきオールS)', 'りゅうせいぐん (きのみバースト)', 'サイコブレイク (きのみゾーン)', '料理チャンスS'];

// 本体(index.html)を枠の中で開き、行の進化とスキルレベルを確かめる
async function appEvolveTests() {
  const f = document.createElement('iframe');
  f.style.cssText = 'position:absolute;left:-9999px;width:390px;height:800px';
  f.src = '../index.html';
  document.body.append(f);
  await new Promise((ok) => { f.onload = ok; });
  const g = f.contentWindow._appTest;
  const add = (name, skillLevel) => {
    const row = g.newRow();
    g.applyReading(row, { name, nature: 'ようき', sub: ['', '', '', '', ''], subColor: [], level: 60, skillName: '', skillLevel, clues: { amount: [null, null], s21: null, s31: null, s32: null, color: [null, null], sprite: [], berry: null }, icon: '', warnings: [] });
    g.addRow(row);
    return row;
  };
  const st = (r) => [r.species, r.skillLevel];
  const q = (r, s) => { g.openImportModal(r.id); return f.contentDocument.querySelector(`#import-sheet-row[data-id="${r.id}"] ${s}`); };
  const type = (r, v) => { const i = q(r, '[data-edit="skillLevel"]'); i.value = v; i.dispatchEvent(new f.contentWindow.Event('input', { bubbles: true })); };
  const a = add('ゼニガメ', 2), b = add('ゼニガぬ', 2), c = add('イーブイ', 7);
  g.setEvolveAll(true); g.setEvolveAll(true);
  eq('全員進化: 段数だけ上がり、何度押しても足しすぎない(名前がオレンジ枠の行も)', [st(a), st(b), st(c), c.evoBranch], [['カメックス', 4], ['カメックス', 4], ['イーブイ', 7], true]);
  const late = add('ヒトカゲ', 1);
  eq('全員進化: あとから足した行にも効く', st(late), ['リザードン', 3]);
  g.setEvolveAll(false);
  eq('全員進化: 外すと元の種族とスキルレベルに戻る', [st(a), st(b), st(c), c.evoBranch], [['ゼニガメ', 2], ['ゼニガメ', 2], ['イーブイ', 7], false]);
  g.evolveTo(c, 'ニンフィア'); g.setEvolveAll(true);
  eq('全員進化: 分かれ道の進化先を手で選んだ行はそのまま', [st(c), c.evoBranch], [['ニンフィア', 6], false]);
  g.setSpecies(a, 'ヒトカゲ');
  eq('種族の訂正(一括あり): 直した種族から進化し、前に足した分は重ならない', st(a), ['リザードン', 4]);
  const cr = add('コイル', 2); g.setEvolveAll(false); g.setEvolve(cr, true); g.setSpecies(cr, 'ヒトカゲ');
  eq('種族の訂正(一括なし): 1匹ごとの進化で足した分は残らず、進化もしない', st(cr), ['ヒトカゲ', 2]);
  g.setEvolveAll(true);
  g.setSkillLevel(5); type(b, '3'); g.setEvolveAll(false); g.setEvolveAll(true);
  eq('一括のスキルレベルのあとに手で直した値は、進化を切り替えても残る', [a.skillLevel, b.skillLevel], [5, 3]);
  g.setSkillLevel(null);
  eq('一括を「読取」に戻すと、読み取った値+段数(手で直した行はその値)', [st(a), st(b)], [['リザードン', 4], ['カメックス', 3]]);
  g.setEvolve(b, false);
  eq('1匹ごとの「進化する」を外すと元の種族に戻る', b.species, 'ゼニガメ');

  // 「全員進化させる」が入っている間に、あとから種族を選んだ行・直した行
  g.setEvolveAll(true);
  const n1 = add('時雨', 3), n2 = add('時雨', 3);
  eq('ニックネームの行は、種族を選ぶまで進化もスキルレベルも変えない', st(n1), ['', 3]);
  g.setSpecies(n1, 'ゼニガメ'); g.setSpecies(n2, 'イーブイ');
  eq('全員進化: あとから種族を選んだ行も進化し、分かれ道は印だけ', [st(n1), n1.shown, st(n2), n2.evoBranch], [['カメックス', 5], 'ゼニガメ', ['イーブイ', 3], true]);
  g.setSpecies(n1, 'ヒトカゲ');
  eq('全員進化: 種族を直した行も、直した種族から進化する(足しすぎない)', [st(n1), n1.shown], [['リザードン', 5], 'ヒトカゲ']);
  q(n1, '[data-evolve]').click();
  eq('その行の「進化する」を外すと、一括が入っていても戻る', st(n1), ['ヒトカゲ', 3]);
  g.setSpecies(n1, 'フシギダネ');
  eq('「進化する」を外した行は、種族を直しても進化させない', st(n1), ['フシギダネ', 3]);
  g.setEvolveAll(true);
  eq('一括を押し直すと、外した行も進化する', st(n1), ['フシギバナ', 5]);
  const fz = add('ゼニガぬ', 2), inp = q(fz, '[data-species]');
  inp.dispatchEvent(new f.contentWindow.Event('focusout', { bubbles: true }));
  eq('あやふやな名前から進化した行を、名前の欄を押して確定しても段数の分は消えない', [st(fz), fz.shown, fz.low.has('species')], [['カメックス', 4], 'ゼニガメ', false]);
  const tp = add('時雨', 2), box = q(tp, '[data-species]');
  box.value = 'ゼニガメ'; box.dispatchEvent(new f.contentWindow.Event('input', { bubbles: true }));
  box.dispatchEvent(new f.contentWindow.Event('focusout', { bubbles: true }));
  eq('全員進化: 名前を打って欄を離れたときも進化する', [st(tp), tp.shown, q(tp, '[data-species]').value], [['カメックス', 4], 'ゼニガメ', 'カメックス']);
  g.setEvolveAll(false);
  const gs = add('時雨', 5); gs.species = 'カメックス';
  g.evolveTo(gs, 'カメール');
  eq('3の行で、推定で入った最終進化形を進化前に選び直しても、読み取った値のまま', st(gs), ['カメール', 5]);
  // 確認画面のサマリーカードと編集モーダル
  g.closeImportModal();
  eq('確認画面: #rows にはサマリーカードが匹数分並ぶ', f.contentDocument.querySelectorAll('#rows .row-card').length, g.state.rows.length);
  eq('サブスキル略称: 食材は食、リサーチEXPはリサボなど全17種', ['おてつだいスピードM', '食材確率アップS', '最大所持数アップM', 'スキル確率アップM', 'きのみの数S', 'おてつだいボーナス', '睡眠EXPボーナス', 'ゆめのかけらボーナス', 'リサーチEXPボーナス', 'スキルレベルアップS', 'スキルレベルアップM'].map(g.shortSub), ['おてスピM', '食S', '所持M', 'スキ確M', 'きのみS', 'おてボ', '睡眠EXP', 'ゆめボ', 'リサボ', 'スキレベS', 'スキレベM']);
  eq('性格補正の略称: れいせい=食↑E↓、いじっぱり=速↑食↓、おだやか=ス↑速↓、わんぱく=元↑食↓、無補正=null', ['れいせい', 'いじっぱり', 'おだやか', 'わんぱく', 'がんばりや'].map(g.natureFxShort), [{ up: '食', down: 'E' }, { up: '速', down: '食' }, { up: 'ス', down: '速' }, { up: '元', down: '食' }, null]);
  eq('1. スクショを選ぶの説明は i ボタンで開閉できる', [f.contentDocument.getElementById('pick-tip').hidden, (f.contentDocument.getElementById('pick-tip-btn').click(), f.contentDocument.getElementById('pick-tip').hidden)], [true, false]);
  {
    const r0 = g.state.rows[0], prevSub = r0.sub.slice();
    r0.sub = ['', 'おてつだいスピードM', '', '睡眠EXPボーナス', ''];
    g.openImportModal(r0.id); g.closeImportModal();
    const card = f.contentDocument.querySelector(`[data-card="${r0.id}"]`);
    eq('サブスキルの札: 途中の空き枠は残し(何番目か分かる)、末尾の空きは出さない', [...card.querySelectorAll('.rc-tag')].map((t) => (t.classList.contains('empty') ? '' : t.textContent)), ['', 'おてスピM', '', '睡眠EXP']);
    eq('カードの › は1行目ではなく上の段の右端の列にある', card.querySelector('.rc-chev').parentElement.className, 'rc-top');
    r0.sub = prevSub; g.openImportModal(r0.id); g.closeImportModal();
  }
  f.contentDocument.querySelector('#rows .row-card').click();
  eq('カードをタップすると取込み編集モーダルが開く', f.contentDocument.getElementById('import-sheet').hasAttribute('open'), true);
  g.closeImportModal();
  // 手入力の行のカードの絵: BOX と同じ(イラスト表示は色のアイコン、色違いも別。スクショ表示で覚えた絵があればそれ)
  {
    const fd = f.contentDocument, P = g.PicStore, key = 'poke:ピカチュウ:1';
    const prevMode = P.mode(), prevPic = P.get(key);
    const m = g.newRow(); g.addRow(m); g.setSpecies(m, 'ピカチュウ');
    const thumb = () => fd.querySelector(`[data-card="${m.id}"] .rc-thumb`).innerHTML;
    P.setMode('icon');
    const normal = g.cardThumbHtml(m); m.shiny = true; const shiny = g.cardThumbHtml(m);
    eq('手入力の行: 種族を選ぶとカードに色のアイコンが出て、一覧の更新も止まらない', [thumb().startsWith('<svg'), normal.startsWith('<svg'), shiny.startsWith('<svg'), normal !== shiny], [true, true, true, true]);
    await P.putMany([[key, 'data:image/png;base64,QQ']]);
    P.setMode('crop');
    eq('手入力の行: スクショ表示では覚えた絵を出す', g.cardThumbHtml(m).includes('data:image/png;base64,QQ'), true);
    if (prevPic) await P.putMany([[key, prevPic]]); else await P.removeMany([key]);
    P.setMode(prevMode);
    // 候補が開いているときの Esc は候補だけを閉じる。閉じたら、最後に開いていた個体のカードにフォーカスを戻す
    const idx = g.state.rows.indexOf(m);
    g.openImportModal(g.state.rows[idx - 1].id);
    const sp = fd.querySelector('#import-sheet-row [data-species]');
    sp.value = 'ピカ'; sp.dispatchEvent(new f.contentWindow.Event('input', { bubbles: true }));
    const esc = new f.contentWindow.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    sp.dispatchEvent(esc);
    eq('候補を開いたまま Esc: 候補だけ閉じて、モーダルの Esc を止める', [fd.querySelectorAll('.choices').length, esc.defaultPrevented, fd.getElementById('import-sheet').hasAttribute('open')], [0, true, true]);
    fd.getElementById('import-sheet-next').click();
    // 画面が見えていないとフォーカスは移らないので、呼ばれたかで確かめる
    let focused = null;
    for (const c of fd.querySelectorAll('[data-card]')) c.focus = () => { focused = c.dataset.card; };
    g.closeImportModal();
    eq('閉じると、最後に開いていた個体のカードにフォーカスが戻る', focused, String(m.id));
    for (const c of fd.querySelectorAll('[data-card]')) delete c.focus;
  }

  // BOX の編集。開くたびに、保存した種族とスキルレベルが元の値になる(boxui.js の loadSheetRow と同じ形)
  let saved = g.Box.pack(Object.assign(g.newRow(), { species: 'ゼニガメ', level: 30, skillLevel: 2, ing: [...g.Match.combos('ゼニガメ')[0].ing], nature: 'ようき' }));
  const edit = (...names) => {
    const p = g.Box.unpack(saved), row = Object.assign(g.newRow(), p, { shown: p.species, readSkill: p.skillLevel });
    g.extraRows.set(row.id, row);
    const seen = names.map((n) => { g.evolveTo(row, n, false); return row.skillLevel; });
    saved = g.Box.pack(row);
    g.extraRows.delete(row.id);
    return seen;
  };
  eq('BOX: 開き直して進化と戻すをくり返しても増え続けない', [edit('カメックス'), edit('ゼニガメ'), edit('カメックス'), edit('カメール'), edit('カメックス')], [[4], [2], [4], [3], [4]]);
  saved[1] = 'ゼニガメ'; saved[3] = 6;
  eq('BOX: 同じ編集の間なら、上限で切られても元の値に正確に戻る', edit('カメックス', 'ゼニガメ', 'カメックス', 'ゼニガメ'), [7, 6, 7, 6]);
  eq('BOX: 上限で切られたあとに開き直すと、切られた値から引く(増えはしない)', [edit('カメックス'), edit('ゼニガメ'), edit('カメックス')], [[7], [5], [7]]);
  eq('BOX: 保存の形は変わらない', saved.length, 11);
  f.remove();
}

async function loadTests() {
  const never = new Promise(() => {});
  eq('読み込めれば使える', await outcome(Reader.startWorker(async () => 'worker', 'eng', {}, 1000)), '成功 worker');
  eq('作成の失敗で止まらない', await outcome(Reader.startWorker(() => Promise.reject(new Error('x')), 'eng', {}, 1000)), '失敗');
  eq('言語データの失敗で止まらない', await outcome(Reader.startWorker((lang, o) => { o.errorHandler('404'); return never; }, 'eng', {}, 1000)), '失敗');
  eq('返事がなくても時間切れで止まらない', await outcome(Reader.startWorker(() => never, 'eng', {}, 10)), '失敗');
  // 名前: 太い字の短い名前は Otsu の二値化で行ごと捨てられて空になることがある(iPhone で「時雨」が空になった)。空のときだけ Sauvola で読み直し、設定は元に戻す
  const fakeJpn = (byMethod) => {
    const w = { method: '0', calls: [], setParameters: async (p) => { if (p.thresholding_method) w.method = p.thresholding_method; }, recognize: async () => { w.calls.push(w.method); return { data: { text: byMethod[w.method] ?? '' } }; } };
    return w;
  };
  {
    const w = fakeJpn({ 0: '', 2: '時 雨\n' });
    eq('名前: 空なら Sauvola で読み直す', [await Reader.readName(w, null), w.calls, w.method], [{ text: '時雨', retried: true }, ['0', '2'], '0']);
  }
  {
    const w = fakeJpn({ 0: 'ムウマ', 2: 'ちがう' });
    eq('名前: 読めたら読み直さない(今の結果を変えない)', [await Reader.readName(w, null), w.calls], [{ text: 'ムウマ', retried: false }, ['0']]);
  }
  {
    const w = fakeJpn({});
    w.recognize = async () => { if (w.method === '2') throw new Error('x'); return { data: { text: '' } }; };
    eq('名前: 読み直しで失敗しても二値化の設定を元に戻す', [await outcome(Reader.readName(w, null)), w.method], ['失敗', '0']);
  }
  // 公開のたびに、4つの版(sw.js・index.html・style.css・appmenu.js)がそろっていること
  const txt = async (u) => (await fetch(u, { cache: 'no-store' })).text();
  const [swT, htmlT, cssT, amT] = [await txt('../sw.js'), await txt('../index.html'), await txt('../css/style.css'), await txt('../js/appmenu.js')];
  const vs = [/VERSION = '(\d+)'/.exec(swT)?.[1], /name="app-version" content="(\d+)"/.exec(htmlT)?.[1], /--css-version: '(\d+)'/.exec(cssT)?.[1], /FILE_VERSION = '(\d+)'/.exec(amT)?.[1]];
  // 同じ名前の関数を2つ書くと、あとのものが前のものを上書きしてしまう(版55で「編集」が開かなくなった原因)
  for (const f of ['boxui.js', 'app.js', 'reader.js', 'match.js', 'box.js', 'appmenu.js', 'import.js', 'picstore.js', 'install.js']) {
    const src = await txt('../js/' + f);
    // function 名前 と、const/let 名前 = (...) => の形(IIFE 直下=インデント2まで。関数の中の局所変数は別物)の両方(同じ名前を2回書くと、あとのものが前のものを上書きする)
    const names = [...src.matchAll(/^[ 	]*(?:async )?function (\w+)/gm), ...src.matchAll(/^ {0,2}(?:const|let) (\w+) = (?:async )?(?:\([^)]*\)|\w+) =>/gm)].map((m) => m[1]);
    eq(`関数名の重複がない: ${f}`, names.filter((n, i) => names.indexOf(n) !== i), []);
  }
  // app.js と data/*.js と js/*.js のトップレベルの名前(行頭の const/let/var/function/class)が、ファイルをまたいで重複しないこと
  const top = new Map();
  for (const f of ['../js/app.js', ...['berryfeat', 'dict', 'evolution', 'icons', 'ingcolor', 'pokeicons', 'pokemon', 'skills'].map((n) => `../data/${n}.js`), ...['appmenu', 'box', 'boxui', 'csv', 'import', 'install', 'match', 'picstore', 'reader', 'theme', 'theme-init'].map((n) => `../js/${n}.js`)]) {
    for (const m of (await txt(f)).matchAll(/^(?:async function|function|const|let|var|class) (\w+)/gm)) top.set(m[1], [...(top.get(m[1]) ?? []), f]);
  }
  eq('トップレベルの名前がファイルをまたいで重複しない', [...top].filter(([, fs]) => fs.length > 1), []);
  eq('index.html に CSP があり直書きの script がない', /http-equiv="Content-Security-Policy"/.test(htmlT) && !/<script(?:\s[^>]*)?>(?!\s*<\/script>)[\s\S]*?<\/script>/i.test(htmlT), true);
  eq('sw.js の APP_FILES に js/theme-init.js がある', swT.includes("'js/theme-init.js'"), true);
  eq('成功の知らせに警告の色を付けない', /\.sel-bar \.box-warn\.ok \{ color: var\(--text\)/.test(cssT), true);
  eq('帯の右上に「アプリにする」ボタンがある(最初は隠し、ブラウザのときだけ出す)', /<button id="install-btn"[^>]*hidden[^>]*>[\s\S]*?アプリにする/.test(htmlT) && /g\('install-btn'\)\.hidden = Install\.standalone\(\)/.test(amT), true);
  eq('⋮メニューの項目名が「アプリにする」になっている', /<button id="install-open"[^>]*>アプリにする<\/button>/.test(htmlT), true);
  eq('BOXの1匹CSV: Csv.build と同じ形式になる', Box.csv([Box.pack(row({ nickname: 'たろう', species: 'ピカチュウ', ing: ['とくせんリンゴ', 'とくせんリンゴ', 'とくせんリンゴ'] }))]), Csv.build([row({ nickname: 'たろう', species: 'ピカチュウ', ing: ['とくせんリンゴ', 'とくせんリンゴ', 'とくせんリンゴ'] })]));
  {
    const parsed = Import.parse('ポケモン,レベル,せいかく\nフシギダネ,30,ようき\nフシギバナ,50,ようき\nヤドン,20,おだやか\nイーブイ,10,むじゃき\nミュウ,60,まじめ');
    const res = Import.evolveRows(parsed.rows);
    eq('CSV取り込み全員進化: 一本道は最終進化、分岐はそのまま、最終進化・無進化はそのまま', parsed.rows.map((r) => r.species), ['フシギバナ', 'フシギバナ', 'ヤドン', 'イーブイ', 'ミュウ']);
    eq('CSV取り込み全員進化: 進化数と分岐数の集計', res, { evolved: 1, branched: 2 });
    eq('CSV取り込み全員進化: 分岐だけ印(evoBranch)が付く', parsed.rows.map((r) => !!r.evoBranch), [false, false, true, true, false]);
    const packedBranch = Box.pack(parsed.rows[2]);
    eq('分岐の印は pack/unpack で保存され、needsCheck と lowKeys に反映される', [Box.unpack(packedBranch).evoBranch, Box.needsCheck(packedBranch), Box.lowKeys(Box.unpack(packedBranch)).includes('evolution')], [true, true, true]);
  }
  // 進化の段数とスキルレベルの上限
  eq('進化の段数', [Import.evolveSteps('ゼニガメ', 'カメックス'), Import.evolveSteps('ゼニガメ', 'カメール'), Import.evolveSteps('カメックス', 'ゼニガメ'), Import.evolveSteps('ヤドン', 'ヤドキング')], [2, 1, 0, 1]);
  eq('スキルレベルの上限(6/7/8)', [Import.maxSkillLevel('ラルトス'), Import.maxSkillLevel('ゼニガメ'), Import.maxSkillLevel('リオル'), Import.maxSkillLevel('イーブイ'), Import.maxSkillLevel('ニンフィア')], [6, 7, 8, 7, 6]);
  eq('進化でスキルレベルが上がり上限で止まる', [Import.evolvedSkill('ゼニガメ', 'カメックス', 1), Import.evolvedSkill('ゼニガメ', 'カメックス', 6), Import.evolvedSkill('ラルトス', 'サーナイト', 5), Import.evolvedSkill('リオル', 'ルカリオ', 7), Import.evolvedSkill('ゼニガメ', 'カメックス', '')], [3, 7, 6, 8, '']);
  {
    const parsed = Import.parse('ポケモン,レベル,スキルレベル,せいかく\nゼニガメ,10,1,ようき\nヤドン,20,2,おだやか');
    Import.evolveRows(parsed.rows);
    eq('CSV取り込み全員進化でスキルレベルも上がる(分岐はそのまま)', parsed.rows.map((r) => [r.species, r.skillLevel]), [['カメックス', 3], ['ヤドン', 2]]);
  }
  eq('進化前に戻すと段数だけ下がり、1 で止まる(BOX)', [Import.evolvedSkill('カメックス', 'ゼニガメ', 4, true), Import.evolvedSkill('カメックス', 'カメール', 4, true), Import.evolvedSkill('カメックス', 'ゼニガメ', 1, true), Import.evolvedSkill('ニンフィア', 'イーブイ', 6, true), Import.evolvedSkill('ヤドラン', 'ヤドキング', 3, true), Import.evolvedSkill('カメックス', 'カメックス', 4, true), Import.evolvedSkill('カメックス', 'ゼニガメ', 4)], [2, 3, 1, 5, 3, 4, 4]);
  // 食材の切り抜き判定(薄い枠・隠れた枠・切れた枠は覚えない)
  eq('食材切り抜き: 名札に隠れた枠・鍵付き・画面端は false', [
    Reader.canCropIng(1000, 2000, 340, 495, 340, 0, 15),
    Reader.canCropIng(1000, 2000, 340, 660, 340, 1, 15),
    Reader.canCropIng(1000, 2000, 340, 660, 340, 1, 30),
    Reader.canCropIng(1000, 2000, 340, 825, 340, 2, 50),
    Reader.canCropIng(1000, 2000, 340, 825, 340, 2, 60),
    Reader.canCropIng(1000, 2000, 100, 660, 20, 1, 60),
    Reader.canCropIng(1000, 2000, 100, 970, 340, 2, 60),
  ], [false, false, true, false, true, false, false]);
  eq('食材切り抜き: 名札の上端より上(時計や電池が重なる所)にかかる枠は false', [
    Reader.canCropIng(1000, 2000, 340, 825, 190, 2, 60, 134), Reader.canCropIng(1000, 2000, 340, 825, 200, 2, 60, 134),
  ], [false, true]);
  {
    // 地がクリーム色、真ん中に食材の絵(暗い縁取り)、右下に札がある画面を作る。inkA は絵の濃さ(鍵の枠は薄い)
    const fake = (inkA) => {
      const c = document.createElement('canvas'); c.width = 1000; c.height = 600;
      const x = c.getContext('2d', { willReadFrequently: true });
      x.fillStyle = 'rgb(255,251,224)'; x.fillRect(0, 0, 1000, 600);
      x.fillStyle = `rgba(150,75,35,${inkA})`; x.fillRect(460, 260, 80, 80);
      x.fillStyle = 'rgb(255,0,0)'; x.fillRect(520, 340, 60, 30);
      return { c, W: 1000, H: 600, px: (a, b) => [...x.getImageData(Math.round(a), Math.round(b), 1, 1).data].slice(0, 3) };
    };
    eq('食材切り抜き: 薄い枠を絵の濃さで見分ける', [Reader.isFadedIng(fake(1), 500, 300), Reader.isFadedIng(fake(0.4), 500, 300)], [false, true]);
    const im = new Image(); im.src = Reader.ingCropOf(fake(1), 500, 300); await im.decode();
    const c = document.createElement('canvas'); c.width = c.height = 96;
    const x = c.getContext('2d'); x.drawImage(im, 0, 0);
    const at = (a, b) => [...x.getImageData(a, b, 1, 1).data].slice(0, 3);
    eq('食材切り抜き: 札は地の色で消え、絵は残る', [at(80, 88), at(48, 48)], [[255, 251, 224], [150, 75, 35]]);
  }
  // 上限が 6 のスキルの一覧。新しいスキルが増えたら、getMaxSkillLevel を見て js/import.js の一覧に足すか、ここに足す
  eq('スキルレベルの上限: 一覧にないスキル(6になる)は、6 と確かめたものだけ', [...new Set(POKEMON.filter((p) => Import.maxSkillLevel(p.name) === 6).map((p) => MAIN_SKILLS[p.name]))].sort(), SKILL_MAX6);
  // 進化とスキルレベル(js/app.js の画面の部品を使う処理。別の枠で本体を開いて確かめる)
  await appEvolveTests();
  // ポケモンと食材の絵の出し分け(本番の絵を clear() で消さず、テスト用の対象キーだけ退避・復元する)
  {
    const prevModeRaw = localStorage.getItem(PicStore.MODE_KEY);
    await PicStore.init();
    const keys = ['poke:__test_pikachu__:0', 'poke:__test_pikachu__:1', 'ing:あまいミツ', 'ing:とくせんリンゴ', 'poke:__test_bad__:0', 'ing:__test_bad__'];
    const prevEntries = new Map(keys.map((k) => [k, PicStore.get(k)]));
    try {
      await PicStore.removeMany(['ing:とくせんリンゴ']);
      await PicStore.putMany([
        ['poke:__test_pikachu__:0', 'data:image/png;base64,AA'],
        ['poke:__test_pikachu__:1', 'data:image/png;base64,BB'],
        ['ing:あまいミツ', 'data:image/png;base64,CC'],
        ['poke:__test_bad__:0', 'data:image/png;base64,AA" onerror="alert(1)'],
        ['ing:__test_bad__', 'javascript:alert(1)'],
      ]);
      PicStore.setMode('icon');
      eq('イラスト表示では切り抜きを出さない', [PicStore.pokeSrc('__test_pikachu__', false), PicStore.ingHtml('あまいミツ').startsWith('<svg')], [null, true]);
      PicStore.setMode('crop');
      eq('スクショ表示: 通常・色違い・未登録の出し分け', [PicStore.pokeSrc('__test_pikachu__', false), PicStore.pokeSrc('__test_pikachu__', true), PicStore.pokeSrc('__test_unregistered__', false)], ['data:image/png;base64,AA', 'data:image/png;base64,BB', null]);
      eq('スクショ表示: 食材のある・なしの出し分け', [PicStore.ingHtml('あまいミツ').includes('data:image/png;base64,CC'), PicStore.ingHtml('とくせんリンゴ').startsWith('<svg')], [true, true]);
      eq('不正なデータURLは保存・表示しない', [PicStore.pokeSrc('__test_bad__', false), PicStore.ingHtml('__test_bad__'), PicStore.ingHtml('toString')], [null, '', '']);
    } finally {
      const restore = [];
      const remove = [];
      for (const [k, v] of prevEntries) {
        if (v === null) remove.push(k);
        else restore.push([k, v]);
      }
      if (restore.length) await PicStore.putMany(restore);
      if (remove.length) await PicStore.removeMany(remove);
      if (prevModeRaw === null) localStorage.removeItem(PicStore.MODE_KEY); else localStorage.setItem(PicStore.MODE_KEY, prevModeRaw);
    }
  }
  eq('版: sw.js・index.html・style.css・appmenu.js が同じ番号', new Set(vs).size === 1 && !!vs[0], true);
}

// 途中で例外が出て止まったら、それも失敗に数える(止まったところから先のテストが数えられず、件数が減るだけで「全件成功」と出ていた)
loadTests().catch((e) => { results.push({ name: `テストが途中で止まった: ${e && e.message}`, ok: false, detail: '' }); }).finally(() => {
  const failed = results.filter((r) => !r.ok);
  document.getElementById('out').textContent =
    `${results.length}件中 ${results.length - failed.length}件成功\n` +
    failed.map((r) => `NG ${r.name}${r.detail}`).join('\n');
  window.testResult = { total: results.length, failed: failed.map((r) => r.name) };
});
