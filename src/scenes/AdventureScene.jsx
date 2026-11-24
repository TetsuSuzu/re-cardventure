import { useEffect, useState } from 'react'
import { useGame } from '../App'
import { MOCK_SCENES } from '../systems/mockData'
import { TOTAL_SCENES } from '../systems/gameState'
import { apiUrl } from '../systems/apiClient'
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

  // シーンデータ取得
  useEffect(() => {
    let cancelled = false
    const useMock = import.meta.env.VITE_USE_MOCK !== 'false'

    const loadScene = async () => {
      setLoading(true)
      setTextDone(false)
      setChoosing(false) // 前のシーンで選択済みのままだと、次のシーンの選択肢が押せなくなる
      setIllustration(null)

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

  // 挿絵生成（選択後・バックグラウンド）
  const fetchIllustration = async (choice) => {
    const useMock = import.meta.env.VITE_USE_MOCK !== 'false'
    if (useMock) return // モック時はスキップ
    setIllLoading(true)
    try {
      const res = await fetch(apiUrl('/api/image/illustration'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sceneTitle: sceneData?.title,
          chosenText: choice.text,
          lifeformAppearance: lifeform?.appearance,
          element: lifeform?.element,
        }),
      })
      const { imageBase64 } = await res.json()
      setIllustration(imageBase64)
      dispatch({ type: 'SET_ILLUSTRATION', payload: imageBase64 })
    } catch { /* 挿絵失敗はサイレントに無視 */ } finally {
      setIllLoading(false)
    }
  }

  const handleChoose = (choice) => {
    if (choosing) return
    setChoosing(true)
    fetchIllustration(choice)
    setTimeout(() => {
      dispatch({ type: 'CHOOSE_OPTION', payload: {
        choiceId:   choice.id,
        choiceType: choice.type,
        choiceText: choice.text,
      }})
    }, 600)
  }

  // 進行度ドット
  const dots = Array.from({ length: TOTAL_SCENES }, (_, i) => {
    if (i < currentSceneIndex) return 'done'
    if (i === currentSceneIndex) return 'active'
    return 'empty'
  })

  return (
    <div className="adventure-scene">
      {/* ヘッダー */}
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
        {/* 左カラム */}
        <div className="adventure-scene__left">
          {/* 挿絵エリア */}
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

          {/* シーンタイトル */}
          {sceneData && (
            <div className="adventure-scene__scene-title">
              ── {sceneData.title} ──
            </div>
          )}

          {/* ストーリーテキスト */}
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

        {/* 右カラム: AI生命体パネル */}
        <div className="adventure-scene__right">
          <LifeformPanel lifeform={lifeform} />
        </div>

        {/* 選択肢 */}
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
