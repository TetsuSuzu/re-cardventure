import { useEffect, useRef, useState } from 'react'
import { useGame } from '../App'
import { MOCK_LIFEFORMS } from '../systems/mockData'
import { apiUrl } from '../systems/apiClient'
import { fetchCardAssets } from '../systems/cardService'
import CardViewer from '../components/CardViewer'
import './EncounterScene.css'

/** 最初のパートナーを引き直せる回数 */
const MAX_REROLLS = 3

const API_MODE = import.meta.env.VITE_USE_MOCK === 'false'

export default function EncounterScene() {
  const { state, dispatch } = useGame()
  const { lifeform, card } = state
  const [loading, setLoading] = useState(true)
  const [rerollsLeft, setRerollsLeft] = useState(MAX_REROLLS)
  const assetsRequestedFor = useRef(null)

  // パートナー(AI生命体)との出会い。最初の1枚のカードは SET_LIFEFORM で自動的に決まる
  const load = async (isCancelled = () => false) => {
    setLoading(true)
    try {
      let data
      if (!API_MODE) {
        await new Promise(r => setTimeout(r, 800)) // 演出用待機
        data = MOCK_LIFEFORMS[Math.floor(Math.random() * MOCK_LIFEFORMS.length)]
      } else {
        const res = await fetch(apiUrl('/api/story/lifeform'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
        data = await res.json()
      }
      if (!isCancelled()) dispatch({ type: 'SET_LIFEFORM', payload: data })
    } catch (e) {
      if (!isCancelled()) {
        dispatch({ type: 'SET_LIFEFORM', payload: MOCK_LIFEFORMS[0] })
        dispatch({ type: 'SET_ERROR', payload: 'AI生命体の生成に失敗しました。モックデータで代替しています。' })
      }
    } finally {
      if (!isCancelled()) setLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    load(() => cancelled)
    return () => { cancelled = true }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // 最初の1体だけ、回数制限つきで引き直せる
  const handleReroll = () => {
    if (loading || rerollsLeft <= 0) return
    setRerollsLeft(n => n - 1)
    load()
  }

  // API モード: カードの名前・イラストを生成して差し替える (出発後も裏で続く)
  useEffect(() => {
    if (!card || !lifeform || assetsRequestedFor.current === card.id) return
    assetsRequestedFor.current = card.id
    fetchCardAssets(card, lifeform, '').then(payload => {
      if (payload) dispatch({ type: 'UPDATE_CARD', payload })
    })
  }, [card?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleStart = () => dispatch({ type: 'START_CHAPTER', payload: { destination: null } })

  return (
    <div className="encounter-scene">
      <div className="encounter-scene__inner">
        {loading || !card ? (
          <div className="encounter-scene__loading">
            <div className="spinner" />
            <span>パートナーを呼んでいます…</span>
          </div>
        ) : (
          <div className="encounter-scene__card">
            <p className="encounter-scene__kicker">あなたの相棒との出会い</p>
            <div className="encounter-scene__main">
              <CardViewer card={card} animated size="md" />
              <div className="encounter-scene__side">
                <div className="encounter-scene__name">{lifeform.name}</div>
                <p className="encounter-scene__appearance">{lifeform.appearance}</p>
                <p className="encounter-scene__hint">
                  一緒に冒険すると、この子は街に着くたびに進化します(幼年期 → 成長期 → 成熟期 → 完全体 → 究極体)。レアリティは出会いで決まり、変わりません。
                </p>
                {API_MODE && !card.imageUrl && (
                  <p className="encounter-scene__hint">🎨 イラストを生成中…(出発してもそのまま続きます)</p>
                )}
                <button className="btn encounter-scene__reroll-btn" onClick={handleReroll} disabled={rerollsLeft <= 0}>
                  🎲 引き直す(残り{rerollsLeft}回)
                </button>
                <button className="btn btn--primary encounter-scene__start-btn" onClick={handleStart}>
                  ✦ 冒険へ出発する
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
