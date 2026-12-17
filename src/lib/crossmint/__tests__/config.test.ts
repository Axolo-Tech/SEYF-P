import { afterEach, describe, expect, it, vi } from 'vitest'
import { isCrossmintConfigured, isCrossmintEnabled, getSeyfApiUrl } from '../config'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('crossmint config', () => {
  it('está apagado por defecto para no afectar Pollar', () => {
    vi.stubEnv('NEXT_PUBLIC_ENABLE_CROSSMINT', '')
    vi.stubEnv('NEXT_PUBLIC_CROSSMINT_CLIENT_API_KEY', '')
    expect(isCrossmintEnabled()).toBe(false)
    expect(isCrossmintConfigured()).toBe(false)
  })

  it('se activa solo cuando la bandera es true y hay API key', () => {
    vi.stubEnv('NEXT_PUBLIC_ENABLE_CROSSMINT', 'true')
    vi.stubEnv('NEXT_PUBLIC_CROSSMINT_CLIENT_API_KEY', '')
    expect(isCrossmintEnabled()).toBe(true)
    expect(isCrossmintConfigured()).toBe(false)

    vi.stubEnv('NEXT_PUBLIC_CROSSMINT_CLIENT_API_KEY', 'ck_staging_test')
    expect(isCrossmintConfigured()).toBe(true)
  })

  it('normaliza NEXT_PUBLIC_SEYF_API_URL quitando slash final', () => {
    vi.stubEnv('NEXT_PUBLIC_SEYF_API_URL', 'https://api.seyf.app///')
    expect(getSeyfApiUrl()).toBe('https://api.seyf.app')
  })
})
