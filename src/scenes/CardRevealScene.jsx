import { useEffect, useState } from 'react'
import { useGame } from '../App'
import { generateFromLog } from '../systems/cardGenerator'
import { buildAdventureSummary } from '../systems/lifeformLogic'
import { apiUrl } from '../systems/apiClient'
import CardViewer from '../components/CardViewer'
import './CardRevealScene.css'

export default function CardRevealScene() {
  const { state, dispatch } = useGame()
  const { lifeform, adventureLog } = state
  const [card, setCard]       = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    const useMock = import.meta.env.VITE_USE_MOCK !== 'false'

    const generate = async () => {
      setLoading(true)
      await new Promise(r => setTimeout(r, 1000)) // 演出待機

      try {
        let baseCard = generateFromLog(adventureLog, lifeform)

        if (!useMock) {
          // APIモード: テキストをBedrockで生成
          const summary = buildAdventureSummary(adventureLog)
          const res = await fetch(apiUrl('/api/card/generate'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ lifeform, adventureSummary: summary }),
          })
          const text = await res.json()
          baseCard = {
            ...baseCard,
            name: text.cardName ?? baseCard.name,
            flavorText: text.flavorText ?? baseCard.flavorText,
            skill: { ...baseCard.skill, name: text.skillName ?? baseCard.skill.name, description: text.skillDescription ?? baseCard.skill.description },
          }

          // カード画像生成
          const imgRes = await fetch(apiUrl('/api/image/card'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ lifeformAppearance: lifeform.appearance, element: lifeform.element, traits: lifeform.traits }),
          })
          const { imageBase64 } = await imgRes.json()
          baseCard.imageUrl = imageBase64
        }

        if (!cancelled) {
          setCard(baseCard)
          dispatch({ type: 'SET_CARD', payload: baseCard })
        }
      } catch (e) {
        if (!cancelled) {
          const fallback = generateFromLog(adventureLog, lifeform)
          setCard(fallback)
          dispatch({ type: 'SET_CARD', payload: fallback })
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    generate()
    return () => { cancelled = true }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="card-reveal-scene">
      <div className="card-reveal-scene__inner">
        {loading ? (
          <div className="card-reveal-scene__loading">
            <div className="spinner" />
            <span>カードを生成しています…</span>
          </div>
        ) : card ? (
          <>
            <p className="card-reveal-scene__message">
              冒険が終わった——<br />あなたの選択が、1枚のカードになった。
            </p>

            <div className="card-reveal-scene__main">
              <div className="card-reveal-scene__card-wrap">
                <CardViewer card={card} animated size="md" />
              </div>

              <div className="card-reveal-scene__side">
                <div className="card-reveal-scene__details">
                  <h2>{card.name}</h2>
                  <p>属性: {card.element ?? '未定'} ／ レアリティ: {card.rarity}</p>
                  <p>HP {card.hp} ／ ATK {card.atk} ／ DEF {card.def} ／ SPD {card.spd}</p>
                  {card.flavorText && <p style={{ fontStyle: 'italic', marginTop: 4 }}>{card.flavorText}</p>}
                </div>

                <button
                  className="btn btn--primary card-reveal-scene__battle-btn"
                  onClick={() => dispatch({ type: 'INIT_BATTLE' })}
                >
                  ⚔️ このカードでバトルする
                </button>
              </div>
            </div>
          </>
        ) : null}
      </div>
    </div>
  )
}
