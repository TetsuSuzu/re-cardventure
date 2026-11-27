import { useEffect, useRef, useState } from 'react'
import { useGame } from '../App'
import { clearSave, loadGame } from '../systems/saveData'
import { getDisplayName } from '../systems/displayNames'
import './TitleScene.css'

export default function TitleScene({ justLoggedIn = false }) {
  const { dispatch } = useGame()
  const canvasRef = useRef(null)
  const [save] = useState(() => loadGame()) // If there is save data, show "Continue"

  // Star background animation
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    let animId

    const resize = () => {
      canvas.width  = window.innerWidth
      canvas.height = window.innerHeight
    }
    resize()
    window.addEventListener('resize', resize)

    const stars = Array.from({ length: 180 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: Math.random() * 1.5 + 0.3,
      phase: Math.random() * Math.PI * 2,
      speed: Math.random() * 0.015 + 0.005,
    }))

    const draw = (t) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      stars.forEach(s => {
        const alpha = 0.3 + 0.7 * Math.abs(Math.sin(s.phase + t * s.speed))
        ctx.beginPath()
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(200, 190, 255, ${alpha})`
        ctx.fill()
      })
      animId = requestAnimationFrame(draw)
    }
    animId = requestAnimationFrame(draw)

    return () => {
      window.removeEventListener('resize', resize)
      cancelAnimationFrame(animId)
    }
  }, [])

  return (
    <div className="title-scene">
      <canvas ref={canvasRef} className="title-scene__canvas" />

      <div className="title-scene__content">
        <div className="title-scene__logo">
          <span className={`title-scene__logo-re ${justLoggedIn ? 'title-scene__logo-re--zoom' : ''}`}>Re:</span>
          <span className={`title-scene__logo-main ${justLoggedIn ? 'title-scene__logo-main--zoom' : ''}`}>Cardventure</span>
        </div>

        <p className="title-scene__tagline">
          - Your Adventure, Your Card -
        </p>

        {save && (
          <button
            className="btn btn--primary title-scene__start-btn"
            onClick={() => dispatch({ type: 'LOAD_GAME', payload: save })}
          >
            ▶ Continue
            <span className="title-scene__save-info">
              {(() => { const a = save.party[save.activeIndex] ?? save.party[0]; return `${a.card.name} (${a.card.rarity} · ${getDisplayName('stage', a.card.stage)}) · Party: ${save.party.length} · Chapters cleared: ${save.chaptersCleared}` })()}
            </span>
          </button>
        )}

        <button
          className={`btn title-scene__start-btn ${save ? 'title-scene__new-btn' : 'btn--primary'}`}
          onClick={() => {
            if (save && !window.confirm('This will erase your saved adventure and start over. Continue?')) return
            clearSave()
            dispatch({ type: 'START_NEW_GAME' })
          }}
        >
          ✦ {save ? 'New Game' : 'Start Adventure'}
        </button>
      </div>
    </div>
  )
}
