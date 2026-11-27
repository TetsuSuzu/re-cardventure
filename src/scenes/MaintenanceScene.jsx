import './MaintenanceScene.css'

/** Screen shown while the API is stopped (at night, on holidays, etc.) */
export default function MaintenanceScene({ onRetry, checking }) {
  return (
    <div className="maintenance-scene">
      <div className="maintenance-scene__card">
        <div className="maintenance-scene__logo">
          <span className="maintenance-scene__logo-re">Re:</span>
          <span className="maintenance-scene__logo-main">Cardventure</span>
        </div>

        <p className="maintenance-scene__text">
          The game is temporarily unavailable. Please try again later.
        </p>

        <button
          className="btn btn--primary maintenance-scene__retry"
          onClick={onRetry}
          disabled={checking}
        >
          {checking ? 'Checking…' : 'Retry'}
        </button>
      </div>
    </div>
  )
}
