import './MaintenanceScene.css'

/** API が停止中（夜間・休日など）に表示する画面 */
export default function MaintenanceScene({ onRetry, checking }) {
  return (
    <div className="maintenance-scene">
      <div className="maintenance-scene__card">
        <div className="maintenance-scene__logo">
          <span className="maintenance-scene__logo-re">Re:</span>
          <span className="maintenance-scene__logo-main">Cardventure</span>
        </div>

        <h1 className="maintenance-scene__title">ただいまメンテナンス中です</h1>

        <p className="maintenance-scene__text">
          サーバーは現在停止しています。<br />
          営業時間は平日 9:00〜21:00 です。<br />
          時間をおいて、もう一度お越しください。
        </p>

        <button
          className="btn btn--primary maintenance-scene__retry"
          onClick={onRetry}
          disabled={checking}
        >
          {checking ? '確認中…' : '再読み込み'}
        </button>
      </div>
    </div>
  )
}
