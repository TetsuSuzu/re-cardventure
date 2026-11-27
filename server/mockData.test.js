import { describe, it, expect } from 'vitest'
import { MOCK_CPU_CARDS as SERVER_CARDS } from './mockData.js'
import { MOCK_CPU_CARDS as CLIENT_CARDS } from '../src/systems/mockData.js'

// The server keeps a copy of the mock data so that the Lambda package (built from server/ only) has the data.
// The two copies must hold the same opponents.
describe('server mock data', () => {
  it('has the same opponents as the frontend mock data', () => {
    expect(SERVER_CARDS).toEqual(CLIENT_CARDS)
  })
})
