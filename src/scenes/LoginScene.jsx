import { useState, useEffect, useRef } from 'react'
import './LoginScene.css'

const STORAGE_KEY = 'rcv_auth'
const CORRECT_PASSWORD = import.meta.env.VITE_LOGIN_PASSWORD ?? ''

/** Check whether the user is logged in */
export function isAuthenticated() {
  return sessionStorage.getItem(STORAGE_KEY) === 'ok'
}

/** Log out (call it when needed) */
export function logout() {
  sessionStorage.removeItem(STORAGE_KEY)
}

export default function LoginScene({ onLogin }) {
  const [password, setPassword] = useState('')
  const [error, setError]       = useState('')
  const [shaking, setShaking]   = useState(false)
  const inputRef = useRef(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!CORRECT_PASSWORD) {
      // If the environment variable is not set, pass through as is (for convenience in development)
      sessionStorage.setItem(STORAGE_KEY, 'ok')
      onLogin()
      return
    }
    if (password === CORRECT_PASSWORD) {
      sessionStorage.setItem(STORAGE_KEY, 'ok')
      onLogin()
    } else {
      setError('Incorrect password')
      setShaking(true)
      setPassword('')
      setTimeout(() => setShaking(false), 500)
      inputRef.current?.focus()
    }
  }

  return (
    <div className="login-scene">
      <div className={`login-scene__box ${shaking ? 'login-scene__box--shake' : ''}`}>
        <div className="login-scene__logo">
          <span className="login-scene__logo-re">Re:</span>
          <span className="login-scene__logo-main">Cardventure</span>
        </div>

        <p className="login-scene__lead">Enter the password to join the adventure</p>

        <form className="login-scene__form" onSubmit={handleSubmit}>
          <input
            ref={inputRef}
            type="password"
            className="login-scene__input"
            placeholder="Password"
            value={password}
            onChange={(e) => { setPassword(e.target.value); setError('') }}
            autoComplete="current-password"
          />
          {error && <p className="login-scene__error">{error}</p>}
          <button type="submit" className="btn btn--primary login-scene__btn">
            ✦ Enter
          </button>
        </form>
      </div>
    </div>
  )
}
