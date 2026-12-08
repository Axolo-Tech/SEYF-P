'use client'

import { useEffect, useRef } from 'react'
import { useSeyfStellarWallet } from '@/lib/seyf/use-seyf-stellar-wallet'
import { clearSeyfAuthToken, peekSeyfAuthToken, seyfAuthAccount } from '@/lib/stellar/auth-token'
import { ensureSeyfSession } from '@/lib/stellar/sep10-client'

/**
 * Sincroniza el estado de sesión de Crossmint con el token SEP-10/JWT de SEYF.
 */
export default function SeyfAuthBridge() {
  const { authenticated, publicKey, jwt, getClient } = useSeyfStellarWallet()
  const wasAuthenticated = useRef(false)

  useEffect(() => {
    if (!authenticated || !publicKey) return
    if (seyfAuthAccount() && seyfAuthAccount() !== publicKey) {
      clearSeyfAuthToken()
    }
    if (peekSeyfAuthToken() && seyfAuthAccount() === publicKey) return
    try {
      if (jwt) void ensureSeyfSession(getClient(), publicKey, jwt)
    } catch {
      // Si el cliente aún está montando, el siguiente render disparará la sesión
    }
  }, [authenticated, publicKey, jwt, getClient])

  useEffect(() => {
    if (wasAuthenticated.current && !authenticated) {
      clearSeyfAuthToken()
    }
    wasAuthenticated.current = authenticated
  }, [authenticated])

  return null
}
