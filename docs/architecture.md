# アーキテクチャ / プロジェクト構成

家計簿アプリの構成と、コードから読み取りにくい設計判断をまとめる。
ファイル単位の網羅ではなく「どこに何があるか」と「なぜそうなっているか」を記す。

## ディレクトリ

```
src/
├── app/                # Next.js App Router
│   ├── layout.tsx      # 4 つの Context プロバイダ + PWA メタデータ
│   ├── ThemeProvider.tsx # Mantine のテーマ（ボタンの塗り方が関数なので、クライアントコンポーネントに分けている）
│   ├── (tabs)/         # タブ配下。ルートグループなので URL には現れない
│   │   ├── layout.tsx  # 認証ガード + ローディング + 共通ヘッダー + タブバー
│   │   ├── page.tsx    # ホーム（/）
│   │   ├── history/    # 履歴（/history）一覧⇄カレンダー
│   │   ├── review/     # 年間振り返り（/review）
│   │   └── settings/   # 設定（/settings）
│   ├── oauth/authorize/ # Claude 連携の同意画面（/oauth/authorize）
│   ├── api/            # Route Handler: mcp（MCP サーバー）・oauth/authorize・oauth/token
│   ├── .well-known/    # OAuth のメタデータ（保護リソース・認可サーバー）
│   ├── error.tsx・global-error.tsx・not-found.tsx # 画面を描けないとき・無いアドレスの表示（(tabs)/error.tsx はタブバーを残す）
│   └── globals.css     # デザイントークン（CSS 変数）と "Quiet Ledger" スタイル
├── features/           # 機能ごとの画面（#124）。外からは各機能の index.ts だけを import する
│   ├── auth/           # LoginForm
│   ├── dashboard/      # ホーム: DashboardContent・useDashboardData（表示する数値の組み立て）・BudgetPace（予算の残りとペース）・MonthTotals・ExpenseBreakdown・StatLinks・詳細モーダル
│   ├── transactions/   # 取引の入力フォーム（追加は (tabs)/layout.tsx、編集は履歴が開く）・一覧・絞り込み・行・カレンダー
│   ├── recurring/      # 定期取引の一覧（設定に出す）・登録・記録の確認・ホームの知らせ
│   ├── review/         # 年間振り返り: 1年（YearTotals・MonthlyBreakdown）と推移のグラフ
│   ├── settings/       # 設定ページの各セクション（予算/カテゴリ/支払方法/額面の推定/アプリ）
│   ├── import-export/  # データの書き出しと読み込み（DataTransferModal: まるごとバックアップ・CSV）
│   └── claude-connect/ # Claude 連携の同意画面
├── components/         # 共通 UI（特定の機能に依存しない）
│   ├── charts/         # 自前の SVG のグラフ（ColumnChart・LineChart・ChartReadout）と CategoryBreakdown（カテゴリ別の面積図と、額・差の行。区画と文字の大きさの計算は treemap.ts）
│   ├── entry/          # 金額を入れるフォームの部品（金額・テンキー・カテゴリ・項目の行）。取引と定期取引で共用
│   ├── nav/            # タブ定義・タブバー・共通ヘッダー・「⋮」メニュー
│   ├── ui/             # Section（見出しと中身）, HelpTip（「?」の説明）, DeleteAction（その場で確かめる削除）, MonthNav, AppModal, DetailModal, lazyModal, MessageScreen（中身を出せないときの画面）, PageLoading, SwipeArea, SyncStatusBanner, VersionDisplay, pressable
│   └── pwa/            # Service Worker の登録（ServiceWorker）・インストールの案内（InstallBanner）・インストールの操作（installPrompt）
├── config/             # defaultSettings.ts（新規/既存ユーザーの初期設定）, colorPalette.ts
├── contexts/           # Auth / Settings / Transactions / RecurringTransactions の 4 Context、書き込み結果（writeResult）・未送信の変更（pendingWrites）
├── data/               # Firestore の読み書き（*Repository）・保存形式の変換（*Serializer）・CSV（csvUtils・一括保存）
├── hooks/              # useSelectedMonth, useIsMobile, useIsDark
├── lib/                # firebase.ts（初期化・エミュレータ接続）
├── types/              # index.ts（取引・集計）, settings.ts（ユーザー設定・役割）
├── server/             # サーバー専用（Claude 連携）: Admin SDK・uid で絞った読み出し・MCP のツール・認可サーバー
├── domain/             # 会計の計算: transactionRules, calculations, monthOverview（予算の残り・前月との差）, listTotals（一覧に添える合計）, annualSummary, budget, paymentSuggestion, cardRewards, categorySettings, recurring, tax/
└── utils/              # 汎用処理: dateUtils, money（金額の表記）, text, validation
```

## 状態管理

- **グローバル状態は 4 つの Context**（`src/app/layout.tsx` でラップ）:
  - `AuthContext` — Firebase 認証ユーザーとログイン/ログアウト、アカウントの削除。
  - `SettingsContext` — `users/{uid}/settings/app` をリアルタイム購読。設定 doc 未作成時は自動シード（既存ユーザー=レガシー設定 / 新規=汎用デフォルト）。集計ルール `rules` と色リゾルバ `getColor` を供給。
  - `TransactionsContext` — 取引の購読をアプリ全体でまとめ、追加/更新/削除を提供。購読は「直近13か月」（常に）と「それより前」（`ensureHistory()` を呼んでから）の2本で、期間が重ならないのでつなげても重複しない（#125。境界は `src/data/transactionWindow.ts`）。読み込み状態は `historyStatus`（idle / loading / loaded）と、サーバーで確認済みかの `historyComplete`。起動時は直近だけを読む。過去の月・年を出す画面は `useHistoryFor(needed)`（`src/components/ui/HistoryGate.tsx`）で読み始め、そろうまで金額を出さない。
  - `RecurringTransactionsContext` — 定期取引を 1 本の Firestore リスナーに集約する（以前はフックを呼ぶコンポーネントごとに購読しており、閉じた管理モーダルも購読していた）。
- **詳細モーダルの集計は中身のコンポーネントに置く**。Mantine の `Modal` は閉じると中身をアンマウントするので、閉じているあいだは集計が走らない（投資 `InvestmentModal`・貯蓄率 `SavingsRateModal`・カードのポイント `CardRewardsModal`）。
- **表示中の年月はローカル state ではなく URL クエリ `?month=YYYY-MM`** に持つ。読み書きは `useSelectedMonth`（`src/hooks/`）に集約し、UI は `MonthNav` を使う。`selectedYear` は月文字列から導出。タブバーは `carriesMonth` が立ったタブ（ホーム・履歴）同士でこのクエリを引き継ぐ（`tabHref`）。URL に無ければ付けないので、起動直後は当月になる。
- **グラフの表示設定も設定ドキュメントに置く**（`chartPreferences`）。端末の `localStorage` は iOS のホーム画面アプリで起動をまたいで消えることがあり、選択が既定に戻ってしまうため使わない。
- **どのタブを開いているかも URL（パス）が持つ**。タブを state で切り替えないのは、月が URL・タブが state という二重管理を避けるため。副作用として、タブを切り替えるとスクロール位置は保持されない（各タブは上から読む画面なので許容している）。履歴の絞り込み（`?category=` / `?kind=`）と表示の種類（`?view=calendar`）、振り返りの「推移」（`?view=trends`）と年（`?year=`）も URL に持つ。

## データフロー

### 依存の向き（#123 / #124）

```
app ─→ features ─→ components（共通 UI）
 │        │
 │        ├──→ contexts ─→ data ─→ domain ─→ utils / types
 │        └──────────────────────────↑（画面は集計関数を直接呼ぶ）
 └─→ contexts（Provider の配置）
```

- `src/app/`: ルーティング・レイアウト・Provider の配置・機能の組み立てだけ。画面の中身は features から import する
- `src/features/<機能>/`: 機能ごとの画面と表示用フック。機能の外からは `@/features/<機能>`（index.ts）だけを参照し、中のファイルを直接参照しない。機能の中では相対パスで参照する。機能どうしの参照は dashboard → transactions / recurring のみ（循環なし。`npx madge --circular` で確認）
- `src/components/`: 共通 UI（ナビ・月送り・スワイプ・モーダル・グラフ・フォーム部品など）。グラフは `charts/` の自前の SVG で、`ChartFrame`（幅の計測と点の選択）の上に `ColumnChart` / `LineChart` を作り、選んだ点の値は `ChartReadout` に出す。アイコンは `icons.tsx` を通す。全部のタブから開くモーダル（`(tabs)/layout.tsx`）は `lazyModal` で最初に読むプログラムから外す。特定の機能に依存しない
- 上の3つの規則（features の公開窓口・components の独立・domain の独立）は ESLint の `no-restricted-imports` で検査している
- `src/domain/`: 会計の計算（役割による判定・月次/年次の集計・カード還元・額面の推定・カテゴリの改名とアーカイブ）。React・Next・Firebase・Mantine にも、画面・Context・データアクセスにも依存しない。取引・設定・対象期間・基準日はすべて引数で受け取る。ESLint の `no-restricted-imports` で検査している
- `src/data/`: Firestore の読み書きと保存形式・CSV の変換。domain を使ってよい（CSV の取り込みで取引タイプを導出するなど）
- `src/contexts/`: ユーザーごとの状態と購読の開始・解除。data と domain を使う
- 表示の都合（色・書式）は画面側。例えば内訳の色は `calculateCategoryChartData` では付けず、`CategoryBreakdown` がテーマに合わせて付ける
- 月の収支は `MonthlyData.net`（収入 − 支出）、年間振り返りの「手元に残った額」は `remaining`（収入 − 支出 − 投資）。どちらも口座残高ではない（以前はどちらも `balance` という名前だった）

ユーザー操作 → コンポーネント → Context（の mutation メソッド）→ Repository（`src/data/*Repository.ts`）→ Firestore → リアルタイムリスナー → Context 更新 → 再レンダリング。

Firestore の操作（購読・作成・更新・削除・初期設定の作成）と保存形式の変換は `src/data/` に置き、Context はユーザーごとの状態・エラー・購読の開始と解除だけを持つ（#122）。Repository は `db` を引数で受け取るので、エミュレータのテストから同じ関数を呼んで契約を確かめている（`repositories.emulator.test.ts`）。

起動を速くするため、直近の取引・設定・定期取引は `localStorage` にもまとめて控えている（`src/data/startupSnapshot.ts`。v7.0.3 から）。Firestore のキャッシュは取引を1件ずつ読むので数百件で1秒以上かかるが、控えは1回で読める。起動時は控えを先に出し、リスナーが届いたら置き換える。控えを出しているあいだは `TransactionsContext` の `provisional` が true になり、2.5秒を超えて続くときは `SyncStatusBanner` が前回の内容であることを示す。控えは uid と形式の版が合うときだけ使い、ログアウトやログイン切れで消す。過去の取引は中身を控えず、同期し終えたときの件数だけを残して、端末に保存済みの分が欠けていないかの判断に使う（`readSyncedHistoryCount`）。

Firestore は端末の永続キャッシュ（IndexedDB）付きで初期化している（`src/lib/firebase.ts`）。書き込みはまず端末のキャッシュに入りリスナーへすぐ反映されるが、Promise はサーバーの確定まで解決しない。オフラインで待ち続けないよう、Context の書き込みは `settle()`（`src/contexts/writeResult.ts` → `src/data/pendingWrite.ts`）を通し、オフライン時は `'queued'` を返す。画面は `notifySaved(result, ...)` で通知を出し分ける。取引の計算（月次集計・カテゴリ別・前月比）は `src/domain/calculations.ts` で `useMemo` を通して行う。

## Claude 連携（サーバー側）

Claude のチャットから家計簿を検索・集計し、利用者の承認を得て取引を記録・編集できるようにする MCP サーバーと、そのための OAuth の認可サーバーを、同じ Next.js アプリの Route Handler として置いている。全体像は `docs/claude-connector/README.md`。仕様と設計の理由は `docs/claude-connector/仕様書.md`（記録と編集は `書き込み仕様書.md`）、作業と確認の手順は `docs/claude-connector/手順書.md`（同じく `書き込み手順書.md`）。

```
app（route.ts・oauth/authorize/page.tsx）─→ server ─→ data（変換だけ）・domain ─→ utils / types
```

- `src/server/` はサーバー専用。Admin SDK は `firestore.rules` を通らないので、利用者のデータは `kakeiboReader.ts`（読み取り）と `kakeiboWriter.ts`（書き込み）の関数で、トークンから得た uid に絞って扱う。書き込みはアプリと同じ保存の形（`transactionSerializer` の `*Fields`）とルールと同じ上限で行う
- ツールの結果は `server/mcp/summaries.ts` の純関数で組み立て、集計は `src/domain` の関数をそのまま使う（画面と同じ数値になる）
- 月の判定はローカル時刻で行うので、サーバーは `server/timezone.ts` で日本時間に固定し、集計の前に確かめる
- 記録と編集は「確認（`preview_*`。何も書かない）→ 記録（確認トークンだけを受け取る）」の2段にしている（`server/mcp/writeTools.ts`）
- 本番では `MCP_ENABLED=1` のときだけ有効（それ以外は 404）。記録と編集はさらに `MCP_WRITE_ENABLED=1` のときだけ

## 役割ベースの集計（重要な設計）

「投資」「立替金」などの特別扱いは**カテゴリ名ではなくカテゴリに付与された役割（`CategoryRole`）で判定する**。`src/domain/transactionRules.ts` の `createTransactionRules(settings)` がユーザー設定から判定関数一式（`isInvestment`, `isSalaryIncome`, `deriveTransactionFlags` など）を生成し、`SettingsContext` 経由で `rules` として配布される。カテゴリ名で直接分岐するとユーザーがリネームした瞬間に壊れるため避ける。

取引はカテゴリ名の文字列を持つため、改名した旧名は設定の `aliases`（以前の名前）に、使用中のまま削除したカテゴリは `archived` として設定に残し、`createTransactionRules` が旧名にも同じ役割を当てる（#97）。取引の分類・表示に使う名前は `t.category` ではなく `rules.categoryName(t)` / `rules.subcategoryName(t)` / `rules.chartKey(t)`（旧名を今の名前に読み替える）を使う。改名・削除の処理は `src/domain/categorySettings.ts`。支払方法の改名も同じ仕組みで、表示と比較には `t.paymentMethod` ではなく `rules.paymentMethodName(t)` を使う（`src/domain/paymentMethods.ts`）。

役割の一覧と意味は `docs/user-guide.md` の「カテゴリ管理」を参照。

## 額面年収の推定（年間振り返り）

アプリが記録するのは口座に入った金額（＝手取り）だけで、控除の記録は持たない。
`/review` の「年収の推移」で使う額面は、`src/domain/tax/estimateGross.ts` が
「額面 → 手取り」を計算する関数を二分探索で反転させて求めた**概算**である。

料率と控除額はすべて `src/domain/tax/rates.ts` に集約してある。**改定があったときは
このファイルだけを更新すればよい**（新しい年分を `TAX_YEARS` に足して `LATEST_TAX_YEAR` を上げる）。
2025年・2026年の「年収の壁」改正で基礎控除と給与所得控除が大きく動いたため、年分ごとに
テーブルを分けている。年を無視して一律の係数を掛けると数十万円ずれる。

前提と、考慮していない控除の一覧は `estimateGross.ts` の冒頭コメントと画面の注記に書いてある。

## カード支払いの会計モデル

クレジットカードの支出は**購入月に支出計上する**。取引は `transactionType`（`normal` / `card_payment`）と `affectsExpense` フラグで表現し、これらは `rules.deriveTransactionFlags` が導出する。

`transactionType` には `card_withdrawal` というレガシー値もある。かつて「カード引き落とし」という役割を付けたカテゴリの取引に付いていたもので、カード支払い分との二重計上を防ぐために支出集計から外していた。**この役割は廃止済み**で新しい取引には付かないが、過去のドキュメントは値を持っているため型からは外していない。集計から外れるかどうかは `affectsExpense` が決めるので、この値の有無で過去の集計結果は変わらない。

## ナビゲーション

タブの定義は `src/components/nav/tabs.ts` の配列が唯一の情報源。増やすときはここに足す。
モバイルは見出しだけの上部（`AppHeader`）と下部固定バー（`AppTabBar`。中央が追加ボタン）、
画面ごとの操作（月の切り替え・検索など）はその上の `PageControls`（ホームと履歴は画面の上の見出し `MonthHeading`）、
デスクトップはタブ・月の切り替え・追加ボタンを並べた1行（`AppHeader`）で、
**出し分けは JS のメディアクエリではなく CSS**（Mantine の `hiddenFrom` / `visibleFrom`）で行う。
`useMediaQuery` は初回レンダリングで `undefined` を返すため、モバイルで一瞬デスクトップ用の
タブ列が見えてしまうのを避けている。

z-index は ヘッダー / タブバー = 100、Mantine のモーダル = 200。
タブバーは画面の下に浮かせる（v7.3.0 から。`.app-tabbar` は位置だけを決め、面は中の `.app-tabbar-bar`）。
バーと下の余白を合わせた高さを `--tabbar-height` で定義し、`.tab-page` の下余白が参照する。
`PageControls` のある画面では、列とバーのすき間に中身がのぞかないよう、バーの後ろも面で塗る。

## デザインシステム "Quiet Ledger"

通帳のように、白い地に文字と細い線だけで組む（v7.2.0 で全画面をこの形にそろえた）。画面を足すとき・直すときは、次に合わせる。

- **主役の数字は帯に載せる**（v7.2.8 から）: 振り返りのその年の残りは、`Hero` の横いっぱいの帯に出す。ホームは v7.3.1 から帯をやめ、白い面（`.lead-figure`）に左ぞろえで載せる。予算を超えたら額とグラフを `--expense` にする。色は状態を示し（`--hero` = 収まっている、`--hero-over` = 予算超え・赤字）、帯の縁に重ねたパネルに `Figures` を並べる。スマホでは帯の色を画面の上端まで伸ばし、`.status-strip` も同じ色にする（`body:has(.hero)`）。明るい表示は淡い色に黒い文字、暗い表示は濃い色に白い文字で、時計の文字も読める。履歴と設定は一覧が主役なので帯を付けない。
- **弾む動きは押したものだけ**（v7.2.8 から）: `--spring` を、スイッチのつまみ・切り替えの面・「残り○件も表示」で出てくる行に使う。「視差効果を減らす」の設定では動かさない。
- **揃える**: 中身の左端と右端は `--page-gutter`（スマホ 24px、幅 359px 以下は 20px、デスクトップの画面は 16px、デスクトップのモーダルは 24px）の線に乗せる。画面の上に重ねたシートの文字も、下の画面と同じ位置から始まる。`Container` とモーダルの余白はテーマ（`ThemeProvider.tsx`）がこの変数を渡す。節と節のあいだは `--section-gap`（48px）、見出しと本文のあいだは 16px、並べた列のあいだは `--col-gap`（24px）。`.figures` の縦線はこの幅の中央にあり、2列の `.figures` と `.amount-grid` は2列目の頭がそろう。スマホの左端は `e2e/alignment.spec.ts` で確かめている。
- **灰色の地に白い面**（v7.3.0 から）: 設定、ホーム（v7.3.1 から）、履歴（v7.3.2 から）は、画面の入れ物に `.grouped` を付けて、節の中身（`Section` の `.section-body`）を白い面に載せる。地・ボタンの面・左右の余白（16px）は `body:has(.grouped)` で差し替える。読み込み中も地の色が変わらないよう、`PageLoading` に `grouped` を渡す。振り返りは白い地のまま変えない。
- **囲まない**: 上のパネルと `.grouped` の面のほかに、カードは作らない。まとまりは `Section` の見出しと余白で示し、行はヘアラインで分ける。面を使うのは、日付の帯（`--app-surface-2`）・ボタン（`--key`）・浮いているもの（モーダル・候補の一覧）だけ。グラデーション・グラスモーフィズム・飾りのアイコン・色付きの左枠・バッジ・KPI のタイルは使わない。
- **中央を空けない**（v7.2.6 から）: 名前を左端、額を右端に置く行は、スマホで間が空いて目で追いにくいので作らない。名前のすぐ下に数字を置いて2〜3列で並べる。見出しに添える文も見出しのすぐ横に置き、右端に置くのはボタンだけにする。
- **書かない**: 無くても操作できる説明は画面に出さず、`HelpTip`（見出しの横の「?」）に入れるか消す。同じ事実を1画面に2回書かない。入力欄の名前はラベル1つにする。項目は「、」か括弧でつなぎ、`·` `|` `/` は使わない。
- **色は意味のある所だけ**: カテゴリの色（四角い印と面積図）、収入（`--income`）、赤字とエラーと削除（`--expense`）、カレンダーの曜日。主の操作と選択は青（`--accent`。v7.3.0 から）で、ダークでは明るい青に替わる。青はカテゴリや状態の色には使わない（ホームの予算のグラフの線と、履歴のカレンダーの棒は青）。
- **ボタンは3段階**: 青の塗り（1画面に1つ）、淡い面（`variant="default"`）、文字だけ（`subtle`）。塗り方は `ThemeProvider.tsx` の `buttonVariants`。文は「変更を保存」のように、することを書く。
- **選んでも動かさない**: 選択は枠か下線で示し、文字の太さや幅を変えない。
- **グラフ**: 点は四角、棒と線の端は直角。折れ線は、選んだ点より右を薄くする（`DimAfter`）。値は `ChartReadout` に列をそろえて出す。
- **カテゴリ別の内訳は面積図**（`CategoryBreakdown`）: 減らせそうな大きい支出が先に目に入るよう、広さを額に合わせる。色はカテゴリの色をそのまま塗り、文字の色は `inkOn`（`colorPalette.ts`）で決める。ホームの支出の内訳は図だけ（`CategoryFigure`。v7.3.5 から）で、区画を押すと額と取引が出る。振り返りとモーダルは下に2〜3列の一覧を付ける。文字は区画に合わせて小さくし（10px まで）、入らない区画には出さない。額と差は下の一覧に出し、区画には書かない。
- **削除はその場で確かめる**（`DeleteAction`）。モーダルの上に確認のモーダルを重ねない。
- **よく使うクラス**: `.section-head` / `.section-title`（`Section` が使う）、`.figures` / `.figure`（名前の下に数字を置いた列。`Figures` が使う）、`.amount-grid` / `.amount-cell`（カテゴリごとの額）、`.transaction-row`（カテゴリ・メモ・額の3列）、`.setting-grid`（設定の2列の一覧）、`.ruled`（一覧の行の上の線）、`.area-figure` / `.area-tile`（面積図）、`.day-head`（日付の帯）、`.ledger-table`（横に長い表は `data-wide`）、`.ledger-row`（押せる行）。
- デザイントークンは `globals.css` の CSS 変数。ライト/ダーク両対応で、Mantine の側の色もここから取る。
- `globals.css` は Mantine の CSS より**後に**読み込む（`src/app/layout.tsx`）。先に読むと、同じ強さの指定が Mantine に負ける。
- `Select` / `MultiSelect` の候補の一覧は `keepMounted: false`（テーマで指定）。既定の「閉じていても残す」だと、画面の高さが変わったときに描き直しが終わらなくなり、画面が固まることがある（@mantine/core 8.1.1）。画面の側で `comboboxProps` を渡すとテーマの指定は丸ごと置き換わるので、`keepMounted: false` も一緒に書く。

## PWA / モバイル最適化

- `next` の App Router + `public/manifest.json` によるインストール対応。
- モバイル判定は `useIsMobile`（`(max-width: 768px)`。768px が全体共通のブレークポイント）。
- 押すものは画面の下に置く（`PageControls`・`.modal-actions`）。画面の端は `viewport-fit=cover` + `env(safe-area-inset-*)`。どちらかが欠けると iPhone のホームインジケータに重なる。
- 入力はズーム防止で 16px フォント・48px タップ領域。スワイプ操作は自前（`SwipeArea` に集約）。
