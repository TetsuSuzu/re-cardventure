import { describe, it, expect, afterEach, vi } from 'vitest'
import http from 'node:http'

// These tests load the Express app, so the server dependencies must be installed (npm install in server/).
// They never open a port: Server.prototype.listen is replaced by a spy.

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
  vi.resetModules()
})

/** Spy on every attempt to open a port, without opening one */
const spyOnListen = () => vi.spyOn(http.Server.prototype, 'listen').mockImplementation(function () { return this })

describe('Lambda entry point', () => {
  it('exports the handler as a function', async () => {
    vi.stubEnv('AWS_LAMBDA_FUNCTION_NAME', 'test-function')
    spyOnListen()
    const { handler } = await import('./lambda.js')
    expect(typeof handler).toBe('function')
  })

  it('does not open a port when AWS_LAMBDA_FUNCTION_NAME is set, and exports the app', async () => {
    vi.stubEnv('AWS_LAMBDA_FUNCTION_NAME', 'test-function')
    const listen = spyOnListen()
    const { default: app } = await import('./index.js')
    expect(typeof app).toBe('function') // An Express app is a request handler function
    expect(typeof app.use).toBe('function')
    expect(listen).not.toHaveBeenCalled()
  })

  it('opens a port when AWS_LAMBDA_FUNCTION_NAME is not set (local server)', async () => {
    vi.stubEnv('AWS_LAMBDA_FUNCTION_NAME', '')
    const listen = spyOnListen()
    vi.spyOn(console, 'log').mockImplementation(() => {})
    await import('./index.js')
    expect(listen).toHaveBeenCalledTimes(1)
  })

  it('answers /api/health through the Lambda handler', async () => {
    vi.stubEnv('AWS_LAMBDA_FUNCTION_NAME', 'test-function')
    spyOnListen()
    const { handler } = await import('./lambda.js')
    // An API Gateway HTTP API (payload format 2.0) event
    const event = {
      version: '2.0',
      routeKey: '$default',
      rawPath: '/api/health',
      rawQueryString: '',
      headers: { host: 'example.test' },
      requestContext: { http: { method: 'GET', path: '/api/health', sourceIp: '127.0.0.1' }, stage: '$default' },
      isBase64Encoded: false,
    }
    const response = await handler(event, {})
    expect(response.statusCode).toBe(200)
    expect(JSON.parse(response.body)).toEqual({ status: 'ok' })
  })
})
