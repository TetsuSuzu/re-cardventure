import { useEffect, useRef, useState } from 'react'
import { useGame } from '../App'
import { MOCK_LIFEFORMS } from '../systems/mockData'
import { apiUrl } from '../systems/apiClient'
import { fetchCardAssets } from '../systems/cardService'
import { MAX_PARTY } from '../systems/gameState'
import CardViewer from '../components/CardViewer'
import './EncounterScene.css'

const API_MODE = import.meta.env.VITE_USE_MOCK === 'false'

/**
 * 相棒との出会い。
 *   - 最初の出会い (冒険の始まり): 仲間にして、そのまま出発する
 *   - 街での出会い (recruiting): 仲間にして街に戻る。手持ちが上限なら、手放す相棒を選ぶ
 */
export default function EncounterScene() {
  const { state, dispatch } = useGame()
  const { candidate, party, recruiting } = state
  const [loading, setLoading] = useState(true)
  const assetsRequestedFor = useRef(null)

  // 仲間候補を生成する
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
      if (!isCancelled()) dispatch({ type: 'SET_CANDIDATE', payload: data })
    } catch (e) {
      if (!isCancelled()) {
        dispatch({ type: 'SET_CANDIDATE', payload: MOCK_LIFEFORMS[0] })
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

  // API モード: カードの名前・イラストを生成して差し替える (仲間にした後も裏で続く)
  useEffect(() => {
    if (!candidate || assetsRequestedFor.current === candidate.card.id) return
    assetsRequestedFor.current = candidate.card.id
    fetchCardAssets(candidate.card, candidate.lifeform, '').then(payload => {
      if (payload) dispatch({ type: 'UPDATE_CARD', payload })
    })
  }, [candidate?.card.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // 最初の出会い: 仲間にして、そのまま冒険に出発する
  const handleStart = () => {
    dispatch({ type: 'ADD_MEMBER' })
    dispatch({ type: 'START_CHAPTER', payload: { destination: null } })
  }

  // 街での出会い: 仲間にして街に戻る (replaceIndex は手持ちが上限のときだけ)
  const handleRecruit = (replaceIndex) => {
    dispatch({ type: 'ADD_MEMBER', payload: { replaceIndex } })
    dispatch({ type: 'SET_SCENE', payload: 'TOWN' })
  }

  const handleCancel = () => dispatch({ type: 'CANCEL_RECRUIT' })

  const isFull = party.length >= MAX_PARTY

  return (
    <div className="encounter-scene">
      <div className="encounter-scene__inner">
        {loading || !candidate ? (
          <div className="encounter-scene__loading">
            <div className="spinner" />
            <span>パートナーを呼んでいます…</span>
          </div>
        ) : (
          <div className="encounter-scene__card">
            <p className="encounter-scene__kicker">
              {recruiting ? '新しい仲間との出会い' : 'あなたの相棒との出会い'}
            </p>
            <div className="encounter-scene__main">
              <CardViewer card={candidate.card} animated size="md" />
              <div className="encounter-scene__side">
                <div className="encounter-scene__name">{candidate.lifeform.name}</div>
                <p className="encounter-scene__appearance">{candidate.lifeform.appearance}</p>
                <p className="encounter-scene__hint">
                  バトルに出した相棒だけが、街に着くたびに進化します(幼年期 → 成長期 → 成熟期 → 完全体 → 究極体)。レアリティは出会いで決まり、変わりません。
                </p>
                {API_MODE && !candidate.card.imageUrl && (
                  <p className="encounter-scene__hint">🎨 イラストを生成中…(仲間にした後もそのまま続きます)</p>
                )}

                {!recruiting && (
                  <button className="btn btn--primary encounter-scene__start-btn" onClick={handleStart}>
                    ✦ 冒険へ出発する
                  </button>
                )}

                {recruiting && !isFull && (
                  <button className="btn btn--primary encounter-scene__start-btn" onClick={() => handleRecruit(undefined)}>
                    🤝 仲間にする({party.length + 1}/{MAX_PARTY})
                  </button>
                )}

                {recruiting && isFull && (
                  <div className="encounter-scene__replace">
                    <p className="encounter-scene__hint">手持ちがいっぱいです。手放す相棒を選んでください。</p>
                    {party.map((m, i) => (
                      <button key={m.card.id} className="btn encounter-scene__replace-btn" onClick={() => handleRecruit(i)}>
                        {m.card.name}を手放して仲間にする
                      </button>
                    ))}
                  </div>
                )}

                {recruiting && (
                  <button className="btn encounter-scene__cancel-btn" onClick={handleCancel}>
                    やめて街に戻る
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
