import { useEffect, useState } from 'react'
import { useGame } from '../App'
import { MOCK_LIFEFORMS } from '../systems/mockData'
import { apiUrl } from '../systems/apiClient'
import './EncounterScene.css'

export default function EncounterScene() {
  const { state, dispatch } = useGame()
  const [lifeform, setLifeform] = useState(null)
  const [loading, setLoading]   = useState(true)

  useEffect(() => {
    let cancelled = false
    const useMock = import.meta.env.VITE_USE_MOCK !== 'false'

    const load = async () => {
      setLoading(true)
      try {
        let data
        if (useMock) {
          await new Promise(r => setTimeout(r, 800)) // 演出用待機
          data = MOCK_LIFEFORMS[Math.floor(Math.random() * MOCK_LIFEFORMS.length)]
        } else {
          const res = await fetch(apiUrl('/api/story/lifeform'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
          data = await res.json()
        }
        if (!cancelled) {
          setLifeform(data)
          dispatch({ type: 'SET_LIFEFORM', payload: data })
        }
      } catch (e) {
        if (!cancelled) {
          const fallback = MOCK_LIFEFORMS[0]
          setLifeform(fallback)
          dispatch({ type: 'SET_LIFEFORM', payload: fallback })
          dispatch({ type: 'SET_ERROR', payload: 'AI生命体の生成に失敗しました。モックデータで代替しています。' })
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const handleStart = () => dispatch({ type: 'SET_SCENE', payload: 'ADVENTURE' })

  return (
    <div className="encounter-scene">
      <div className="encounter-scene__inner">
        {loading ? (
          <div className="encounter-scene__loading">
            <div className="spinner" />
            <span>AI生命体を召喚しています…</span>
          </div>
        ) : lifeform ? (
          <div className="encounter-scene__card">
            <div className="encounter-scene__avatar">🌟</div>
            <div className="encounter-scene__name">{lifeform.name}</div>
            <p className="encounter-scene__appearance">{lifeform.appearance}</p>
            <button className="btn btn--primary encounter-scene__start-btn" onClick={handleStart}>
              ✦ 冒険へ出発する
            </button>
          </div>
        ) : null}
      </div>
    </div>
  )
}
