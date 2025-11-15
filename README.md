# PokeAPI テストアプリ

PokeAPIの各エンドポイントを試すためのシンプルなWebアプリケーションです。

## 機能

このアプリでは以下のPokeAPIエンドポイントをテストできます：

- **Pokemon** - ポケモンの詳細情報を取得
- **Pokemon Species** - ポケモンの種族情報を取得
- **Type** - タイプ情報（効果、相性など）を取得
- **Ability** - 特性の詳細情報を取得
- **Move** - 技の詳細情報を取得
- **Item** - アイテム情報を取得
- **List All** - 各リソースのリストを取得

## 使い方

1. `index.html`をブラウザで開く

   ```bash
   open index.html
   ```

   または、シンプルなHTTPサーバーを起動：

   ```bash
   python3 -m http.server 8000
   ```

   その後、ブラウザで `http://localhost:8000` にアクセス

2. 各セクションで以下のように検索できます：

   - **名前で検索**: `pikachu`, `charizard`, `ditto` など
   - **IDで検索**: `25`, `6`, `132` など
   - **リスト取得**: 件数を指定して一覧を取得

3. 検索結果はJSON形式で表示され、「コピー」ボタンでクリップボードにコピーできます

## 試してみる例

### Pokemon
- `pikachu` - ピカチュウの情報
- `25` - ID 25のポケモン（ピカチュウ）
- `charizard` - リザードンの情報

### Type
- `fire` - ほのおタイプ
- `electric` - でんきタイプ
- `3` - ID 3のタイプ

### Ability
- `overgrow` - しんりょく
- `blaze` - もうか
- `static` - せいでんき

### Move
- `thunderbolt` - 10まんボルト
- `flamethrower` - かえんほうしゃ
- `surf` - なみのり

### Item
- `master-ball` - マスターボール
- `potion` - キズぐすり
- `1` - ID 1のアイテム

## 技術スタック

- HTML5
- CSS3
- Vanilla JavaScript
- [PokeAPI](https://pokeapi.co/)

## 特徴

- レスポンシブデザイン（モバイル対応）
- リアルタイムAPIレスポンス表示
- エラーハンドリング
- JSONコピー機能
- Enterキーでの検索対応

## PokeAPI について

PokeAPIは無料で利用できるRESTful APIで、全てのポケモンデータにアクセスできます。

- 公式サイト: https://pokeapi.co/
- ドキュメント: https://pokeapi.co/docs/v2

## ライセンス

このプロジェクトはMITライセンスの下で公開されています。
