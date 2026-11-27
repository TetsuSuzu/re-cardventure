import { useState, useEffect, useRef } from 'react'
import './StoryText.css'

export default function StoryText({ text, speed = 28, onComplete }) {
  const [displayed, setDisplayed] = useState('')
  const [done, setDone] = useState(false)
  const indexRef = useRef(0)
  const timerRef = useRef(null)

  useEffect(() => {
    // Reset when the text changes
    setDisplayed('')
    setDone(false)
    indexRef.current = 0

    if (!text) return

    timerRef.current = setInterval(() => {
      indexRef.current += 1
      setDisplayed(text.slice(0, indexRef.current))
      if (indexRef.current >= text.length) {
        clearInterval(timerRef.current)
        setDone(true)
        onComplete?.()
      }
    }, speed)

    return () => clearInterval(timerRef.current)
  }, [text, speed]) // eslint-disable-line react-hooks/exhaustive-deps

  // Make it skippable by clicking anywhere on the screen (not limited to over the text)
  const doneRef = useRef(false)
  const skipRef = useRef(() => {})
  doneRef.current = done
  skipRef.current = () => {
    if (doneRef.current) return
    clearInterval(timerRef.current)
    setDisplayed(text)
    setDone(true)
    onComplete?.()
  }

  useEffect(() => {
    const onClick = () => skipRef.current()
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [])

  return (
    <div className="story-text">
      <p className="story-text__body">
        {displayed}
        {!done && <span className="story-text__cursor">|</span>}
      </p>
      {!done && <div className="story-text__hint">Click to skip</div>}
    </div>
  )
}
