# スクショ取り込みツール for 個体値計算機

ポケモンスリープの1匹の詳細画面のスクショから、名前・ニックネーム・性格・サブスキル・食材を読み取り、確認・編集してから、nitoyon 氏の[個体値計算機](https://nitoyon.github.io/pokesleep-tool/iv/)のボックスへ取り込める CSV を作る静的サイトです。

- 制作者: ゆめくい(X: [@youmay91](https://x.com/youmay91))
- ※うまく読み取れなかった時は、加工していないスクショを4枚ほど[制作者のX](https://x.com/youmay91)へ送ってください。
- 加工や縮小をしていない元のスクショほど、読み取りの精度が上がります。LINEやXなどを通した画像は縮小されていることがあります。
- 非公式のファンツールです。株式会社ポケモン、任天堂、個体値計算機の作者とは関係ありません。
- 画像は端末の外へ送りません。文字の認識はブラウザの中で行います。
- 一度開くと必要なファイルを端末に保存するので、次からは通信なしでも読み取りから CSV のコピーまで使えます。
- 取り込んだ個体は、ホーム画面に追加したアプリの中の「BOX」(2つ、各300匹まで)に残せます。端末の localStorage だけに保存します。スクショそのものは保存せず、ポケモンと食材の絵の部分だけを端末の中(IndexedDB)に保存します。外へは送りません。ブラウザで開いたときは使えません。大事なBOXはCSVで保存してください。
- 「BOX」タブのメニュー(⋮)の「CSVを読み込む」から、このアプリが出したCSVと、個体値計算機のボックスのエクスポート(CSV・TSV)を、そのBOXへ直接追加できます。日本語名の辞書にない値のある個体もBOXに入り、オレンジ枠の行を1匹ずつ直せます。
- ボックスへ直接は書き込めません。CSV をコピーして、ツールのインポート画面に貼り付けてください。

## 利用について

- このアプリの作者が書いたコードは MIT License です(詳しくは `LICENSE` を参照)。
- ポケモンスリープおよび関連する権利は、それぞれの権利者に帰属します。
- 同梱の Tesseract.js や第三者データは、それぞれのライセンス(`THIRD-PARTY-LICENSES.txt`・`vendor/` 内)に従います(下の表を参照)。

## 開発

ビルドは不要です。静的ファイルをそのまま配信します。

- 開発サーバー: `python -m http.server 8790`
- テスト: `tests/index.html` をブラウザで開く
- 辞書の作り直し: `tools/build_data.py` の説明を参照
- アプリアイコンの作り直し: `python tools/build_icons.py`
- オフライン対応: `sw.js`。ファイルを増やすか `vendor/` を入れ替えたら、ファイルの一覧を直して `VERSION` を上げる

## データの出どころとライセンス

| 対象 | 出どころ | ライセンス |
| --- | --- | --- |
| `data/pokemon.js` の種族・食材・タイプ(タイプはポケモンのきのみのタイプ) | [nerolis-lab](https://github.com/nerolis-lab/nerolis-lab) | Apache-2.0 |
| `data/pokemon.js` の一部種族(モンメン・エルフーン・ガーディ(ヒスイ)・ウインディ(ヒスイ)・リオル(ホリデー)・ユキハミ・モスノウ。取り込み元に無かったので手で足した。ファイルの先頭に記録) | [nitoyon/pokesleep-tool](https://github.com/nitoyon/pokesleep-tool) の src/data/pokemon.json | MIT(全文と著作権表示は `THIRD-PARTY-LICENSES.txt`) |
| `data/pokemon.js` の日本語の種族名 | [PokeAPI](https://github.com/PokeAPI/pokeapi) | BSD-3-Clause |
| `data/pokeicons.js`(BOX の色の四角アイコン。`tools/build_pokeicons.js` で作る) | [nitoyon/pokesleep-tool](https://github.com/nitoyon/pokesleep-tool) の PokemonIconData.ts | MIT(全文と著作権表示は `THIRD-PARTY-LICENSES.txt`) |
| `data/skills.js`(種族ごとのメインスキル名。`tools/build_skills.js` で作る。取得元のコミットはファイルの先頭に記録) | [nitoyon/pokesleep-tool](https://github.com/nitoyon/pokesleep-tool) の src/data/pokemon.json と src/i18n/ja/skills.json | MIT(全文と著作権表示は `THIRD-PARTY-LICENSES.txt`) |
| `vendor/` | [Tesseract.js](https://github.com/naptha/tesseract.js) と学習データ | Apache-2.0(`vendor/README.txt`) |

上の表のとおり、色の四角アイコン・メインスキル名・一部種族のデータは `nitoyon/pokesleep-tool` の MIT License のもとで取り込んでいます(全文と著作権表示は `THIRD-PARTY-LICENSES.txt`)。姿違いの種族名の表記も、取り込みに必要なので個体値計算機が受け付ける表記に合わせています。

`data/icons.js` の食材アイコンと `icons/` のアプリアイコンは、ゲームの画像を使わず図形で描いたものです。

ポケモンの名称などの権利は各権利者に帰属します。
