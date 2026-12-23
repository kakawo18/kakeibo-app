'use client';

/**
 * アプリ全体のレイアウトを描けなかったとき
 *
 * layout.tsx の代わりに出るので、Mantine も globals.css も使えない。端末の明るさに合わせた標準の見た目で出す。
 */
export default function GlobalError() {
  return (
    <html lang="ja" style={{ colorScheme: 'light dark' }}>
      <body style={{ margin: 0, padding: '80px 24px', fontFamily: 'system-ui, sans-serif', textAlign: 'center' }}>
        <title>家計簿アプリ</title>
        <h1 style={{ fontSize: 18 }}>アプリを表示できませんでした</h1>
        <p style={{ fontSize: 14, lineHeight: 1.7 }}>
          記録したデータが消えたわけではありません。読み込み直しても直らないときは、時間をおいて開いてください。
        </p>
        <button type="button" onClick={() => window.location.reload()} style={{ minHeight: 44, padding: '0 20px', fontSize: 16 }}>
          読み込み直す
        </button>
      </body>
    </html>
  );
}
