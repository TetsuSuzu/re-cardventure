// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { needsLogin } from './LoginScene.jsx'

/** Load App again, so that import.meta.env.VITE_LOGIN_PASSWORD is read with the stubbed value */
async function loadApp(password) {
  vi.resetModules()
  vi.stubEnv('VITE_USE_MOCK', 'true') // No API health check
  vi.stubEnv('VITE_LOGIN_PASSWORD', password)
  return (await import('../App.jsx')).default
}

const render = (App) => renderToStaticMarkup(createElement(App))

afterEach(() => {
  vi.unstubAllEnvs()
  sessionStorage.clear()
  localStorage.clear()
})

describe('needsLogin', () => {
  it('never asks for a login without a password, and does not read the session then', () => {
    const authenticated = vi.fn(() => false)
    expect(needsLogin('', authenticated)).toBe(false)
    expect(authenticated).not.toHaveBeenCalled()
  })

  it('asks for a login with a password until the session is authenticated', () => {
    expect(needsLogin('secret', () => false)).toBe(true)
    expect(needsLogin('secret', () => true)).toBe(false)
  })
})

describe('App and the login screen', () => {
  it('goes straight to the title screen when VITE_LOGIN_PASSWORD is empty', async () => {
    const html = render(await loadApp(''))
    expect(html).not.toContain('login-scene')
    expect(html).toContain('title-scene')
  })

  it('shows the login screen when VITE_LOGIN_PASSWORD is set and the session is not authenticated', async () => {
    const html = render(await loadApp('secret'))
    expect(html).toContain('login-scene')
    expect(html).toContain('Enter the password to join the adventure')
    expect(html).not.toContain('title-scene')
  })

  it('skips the login screen when VITE_LOGIN_PASSWORD is set and the session is already authenticated', async () => {
    sessionStorage.setItem('rcv_auth', 'ok')
    const html = render(await loadApp('secret'))
    expect(html).not.toContain('login-scene')
    expect(html).toContain('title-scene')
  })
})
