import { useEffect, useState } from 'react'
import { useGame } from '../App'
import { MOCK_SCENES } from '../systems/mockData'
import { TOTAL_SCENES } from '../systems/gameState'
import { apiUrl } from '../systems/apiClient'
import { fetchSceneIllustration } from '../systems/illustrationService'
import StoryText    from '../components/StoryText'
import ChoiceButtons from '../components/ChoiceButtons'
import LifeformPanel from '../components/LifeformPanel'
import './AdventureScene.css'

export default function AdventureScene() {
  const { state, dispatch } = useGame()
  const { lifeform, currentSceneIndex, adventureLog, chaptersCleared, destination } = state

  const [sceneData,   setSceneData]   = useState(null)
  const [loading,     setLoading]     = useState(true)
  const [textDone,    setTextDone]    = useState(false)
  const [choosing,    setChoosing]    = useState(false)
  const [illustration, setIllustration] = useState(null)
  const [illLoading,  setIllLoading]  = useState(false)

  // Fetch the scene data
  useEffect(() => {
    let cancelled = false
    const useMock = import.meta.env.VITE_USE_MOCK !== 'false'

    // Request the illustration only once per scene, right after the body text arrives. A response that arrives after the scene has changed is discarded
    const requestIllustration = (scene) => {
      setIllLoading(true)
      fetchSceneIllustration(scene, lifeform, () => cancelled).then((image) => {
        if (cancelled) return
        setIllustration(image)
        setIllLoading(false)
      })
    }

    const loadScene = async () => {
      setLoading(true)
      setTextDone(false)
      setChoosing(false) // If it stays as already chosen in the previous scene, the choices of the next scene cannot be pressed
      setIllustration(null)
      setIllLoading(false)

      try {
        let data
        if (useMock) {
          await new Promise(r => setTimeout(r, 400))
          data = MOCK_SCENES[currentSceneIndex]
        } else {
          const previousChoices = (adventureLog?.scenes ?? []).map(s => ({
            sceneId: s.sceneId,
            chosenText: s.chosenText,
          }))
          const res = await fetch(apiUrl('/api/story/scene'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sceneIndex: currentSceneIndex, lifeform, previousChoices, chapter: chaptersCleared + 1, destination }),
          })
          data = await res.json()
        }
        if (!cancelled) {
          setSceneData(data)
          dispatch({ type: 'SET_SCENE_DATA', payload: data })
          if (!useMock) requestIllustration(data)
        }
      } catch {
        if (!cancelled) {
          const fallback = MOCK_SCENES[currentSceneIndex] ?? MOCK_SCENES[0]
          setSceneData(fallback)
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    loadScene()
    return () => { cancelled = true }
  }, [currentSceneIndex]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleChoose = (choice) => {
    if (choosing) return
    setChoosing(true)
    setTimeout(() => {
      dispatch({ type: 'CHOOSE_OPTION', payload: {
        choiceId:   choice.id,
        choiceType: choice.type,
        choiceText: choice.text,
        illustrationUrl: illustration,
      }})
    }, 600)
  }

  // Progress dots
  const dots = Array.from({ length: TOTAL_SCENES }, (_, i) => {
    if (i < currentSceneIndex) return 'done'
    if (i === currentSceneIndex) return 'active'
    return 'empty'
  })

  return (
    <div className="adventure-scene">
      {/* Header */}
      <header className="adventure-scene__header">
        <span className="adventure-scene__logo">Re:Cardventure</span>
        <span className="adventure-scene__chapter">
          Chapter {chaptersCleared + 1}{destination ? `  ·  ${destination}` : ''}
        </span>
        <div className="progress-dots">
          {dots.map((s, i) => (
            <div key={i} className={`progress-dot progress-dot--${s}`} />
          ))}
        </div>
      </header>

      <div className="adventure-scene__body">
        {/* Left column */}
        <div className="adventure-scene__left">
          {/* Illustration area */}
          <div className="adventure-scene__illustration">
            {illustration ? (
              <img src={illustration} alt="scene illustration" />
            ) : (
              <div className="adventure-scene__illustration-placeholder">
                <div className="adventure-scene__illustration-loading">
                  {illLoading ? '🎨' : '🌌'}
                </div>
                <span style={{ fontSize: '0.8rem', color: 'var(--color-text-sub)' }}>
                  {illLoading ? 'Generating illustration…' : sceneData?.title ?? ''}
                </span>
              </div>
            )}
          </div>

          {/* Scene title */}
          {sceneData && (
            <div className="adventure-scene__scene-title">
              ── {sceneData.title} ──
            </div>
          )}

          {/* Story text */}
          <div className="adventure-scene__text">
            {loading ? (
              <div style={{ padding: '24px', display: 'flex', gap: '12px', alignItems: 'center', color: 'var(--color-text-sub)' }}>
                <div className="spinner" />
                <span>Weaving the story…</span>
              </div>
            ) : (
              <StoryText
                key={currentSceneIndex}
                text={sceneData?.narrative ?? ''}
                onComplete={() => setTextDone(true)}
              />
            )}
          </div>
        </div>

        {/* Right column: AI lifeform panel */}
        <div className="adventure-scene__right">
          <LifeformPanel
            lifeform={lifeform}
            card={state.card}
            party={state.party}
            activeIndex={state.activeIndex}
            heading="Next Battle Partner"
          />
        </div>

        {/* Choices */}
        {textDone && !loading && (
          <div className="adventure-scene__choices">
            <ChoiceButtons
              choices={sceneData?.choices ?? []}
              onChoose={handleChoose}
              disabled={choosing}
            />
          </div>
        )}
      </div>
    </div>
  )
}
