'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useWallet, useCrossmintAuth } from '@crossmint/client-sdk-react-ui'
import { isValidStellarPublicKey, normalizeStellarPublicKey } from '@/lib/etherfuse/stellar-public-key'
import { pollStellarBalance, STELLAR_BALANCE_CHANGED_EVT } from '@/lib/seyf/stellar-balance-refresh'
import { createCrossmintStellarClient, type CrossmintStellarClient } from '@/lib/wallet/crossmint-stellar'

let lastAutoRefreshAt = 0
let lastLoadedBalances: { publicKey: string; data: MappedBalances } | null = null

export type SeyfStellarSession = {
  stellarAddress: string
  publicKey: string
  contractId: string
  email?: string
}

export type StellarEnrollPhase = 'idle' | 'sending' | 'code' | 'verifying' | 'connected' | 'error'

type BalanceRow = { code?: string; balance?: string }
type MappedBalances = { assetBalances: BalanceRow[]; xlmBalance: string | null }

function isValidStellarAddress(addr: string | null | undefined): addr is string {
  if (!addr) return false
  const trimmed = addr.trim()
  if (/^C[A-Z2-7]{55}$/.test(trimmed)) return true
  return isValidStellarPublicKey(trimmed)
}

function normalizeStellarAddress(addr: string): string {
  const trimmed = addr.trim().toUpperCase()
  if (/^C[A-Z2-7]{55}$/.test(trimmed)) return trimmed
  return normalizeStellarPublicKey(trimmed)
}

function getHorizonBaseUrl(): string {
  const custom = process.env.NEXT_PUBLIC_HORIZON_URL?.trim()
  if (custom) return custom.replace(/\/$/, '')
  const net = (process.env.NEXT_PUBLIC_STELLAR_NETWORK ?? 'testnet').toLowerCase()
  return net === 'mainnet' || net === 'public'
    ? 'https://horizon.stellar.org'
    : 'https://horizon-testnet.stellar.org'
}

export function useSeyfStellarWallet() {
  const { wallet: cmWallet, status: walletStatus } = useWallet()
  const { status: authStatus, user, jwt, login: cmLogin, logout: cmLogout } = useCrossmintAuth()

  const isAuthenticated = authStatus === 'logged-in' && Boolean(cmWallet?.address)
  const walletAddress = cmWallet?.address ?? null

  const [assetBalances, setAssetBalances] = useState<BalanceRow[]>([])
  const [xlmBalance, setXlmBalance] = useState<string | null>(null)
  const [balancesLoaded, setBalancesLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const publicKey = useMemo(() => {
    if (!walletAddress) return null
    try {
      return normalizeStellarAddress(walletAddress)
    } catch {
      return isValidStellarAddress(walletAddress) ? walletAddress.trim() : null
    }
  }, [walletAddress])

  const client = useMemo((): CrossmintStellarClient | null => {
    if (cmWallet && isValidStellarAddress(cmWallet.address)) {
      return createCrossmintStellarClient(cmWallet)
    }
    return null
  }, [cmWallet])

  const getClient = useCallback((): CrossmintStellarClient => {
    if (!client) {
      throw new Error('Tu wallet Stellar (Crossmint) aún no está lista.')
    }
    return client
  }, [client])

  const refreshBalanceNow = useCallback(async () => {
    if (!cmWallet || !publicKey) return
    try {
      const rows: BalanceRow[] = []
      let nativeBal = '0'

      const res = await cmWallet.balances(['xlm', 'usdc'])
      if (res.nativeToken) {
        nativeBal = res.nativeToken.amount ?? '0'
        rows.push({ code: 'XLM', balance: nativeBal })
      }
      if (res.usdc) {
        rows.push({ code: 'USDC', balance: res.usdc.amount ?? '0' })
      }
      for (const t of res.tokens ?? []) {
        const sym = (t.symbol || '').toUpperCase()
        if (sym && sym !== 'XLM' && sym !== 'USDC' && !rows.some((r) => r.code === sym)) {
          rows.push({ code: sym, balance: t.amount ?? '0' })
        }
      }

      if (publicKey.startsWith('G')) {
        try {
          const horizonRes = await fetch(`${getHorizonBaseUrl()}/accounts/${publicKey}`)
          if (horizonRes.ok) {
            const acc = (await horizonRes.json()) as {
              balances?: Array<{ asset_type?: string; asset_code?: string; balance?: string }>
            }
            for (const b of acc.balances ?? []) {
              if (b.asset_type === 'native') continue
              const code = (b.asset_code ?? '').toUpperCase()
              if (!code || code === 'USDC') continue
              if (!rows.some((r) => r.code === code)) {
                rows.push({ code, balance: b.balance ?? '0' })
              }
            }
          }
        } catch {
          // Sin trustlines en Horizon aún
        }
      }

      const mapped: MappedBalances = { assetBalances: rows, xlmBalance: nativeBal }
      lastLoadedBalances = { publicKey, data: mapped }
      setAssetBalances(rows)
      setXlmBalance(nativeBal)
      setBalancesLoaded(true)
    } catch {
      const cached = lastLoadedBalances?.publicKey === publicKey ? lastLoadedBalances.data : null
      if (cached) {
        setAssetBalances(cached.assetBalances)
        setXlmBalance(cached.xlmBalance)
        setBalancesLoaded(true)
      }
    }
  }, [cmWallet, publicKey])

  const refreshBalanceAfterTx = useCallback(async () => {
    if (!publicKey) return
    await pollStellarBalance(() => refreshBalanceNow(), publicKey)
  }, [publicKey, refreshBalanceNow])

  const refreshBalanceShared = useCallback(async () => {
    if (Date.now() - lastAutoRefreshAt < 5_000) return
    lastAutoRefreshAt = Date.now()
    await refreshBalanceNow()
  }, [refreshBalanceNow])

  useEffect(() => {
    if (!isAuthenticated || !publicKey) return
    void refreshBalanceShared()
    const id = setInterval(() => void refreshBalanceShared(), 20_000)
    return () => clearInterval(id)
  }, [isAuthenticated, publicKey, refreshBalanceShared])

  useEffect(() => {
    if (!isAuthenticated || !publicKey) return
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refreshBalanceShared()
    }
    const onBalanceEvent = () => void refreshBalanceNow()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener(STELLAR_BALANCE_CHANGED_EVT, onBalanceEvent)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener(STELLAR_BALANCE_CHANGED_EVT, onBalanceEvent)
    }
  }, [isAuthenticated, publicKey, refreshBalanceNow, refreshBalanceShared])

  const cetesBalance = useMemo(() => {
    const row = assetBalances.find((b) => (b.code || '').toUpperCase().includes('CETES'))
    return row?.balance ?? null
  }, [assetBalances])

  const email = user?.email ?? undefined

  const wallet: SeyfStellarSession | null = useMemo(() => {
    if (!isAuthenticated || !publicKey) return null
    return { stellarAddress: publicKey, publicKey, contractId: publicKey, email }
  }, [isAuthenticated, publicKey, email])

  const phase = useMemo((): StellarEnrollPhase => {
    if (isAuthenticated && publicKey) return 'connected'
    if (walletStatus === 'in-progress' || authStatus === 'in-progress') return 'verifying'
    if (error) return 'error'
    return 'idle'
  }, [isAuthenticated, publicKey, walletStatus, authStatus, error])

  const login = useCallback(async () => {
    setError(null)
    try {
      await cmLogin()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo iniciar sesión con Crossmint.')
    }
  }, [cmLogin])

  const logout = useCallback(async () => {
    lastLoadedBalances = null
    setAssetBalances([])
    setXlmBalance(null)
    setBalancesLoaded(false)
    await cmLogout()
  }, [cmLogout])

  const sendCode = useCallback(async (_email?: string) => {
    void _email
    await login()
  }, [login])

  const verifyCode = useCallback(async (_code?: string) => {
    void _code
    setNotice(null)
  }, [])

  return {
    ready: authStatus !== 'initializing',
    enabled: Boolean(process.env.NEXT_PUBLIC_CROSSMINT_API_KEY?.trim()),
    authenticated: isAuthenticated,
    wallet,
    publicKey,
    email,
    jwt,
    assetBalances,
    balancesLoaded,
    xlmBalance,
    cetesBalance,
    phase,
    error,
    notice,
    codeSentOnce: false,
    sendCode,
    verifyCode,
    login,
    logout,
    refreshBalance: refreshBalanceNow,
    refreshBalanceAfterTx,
    getClient,
    etherfusePublicKeyHint: publicKey ? `${publicKey.slice(0, 6)}…${publicKey.slice(-4)}` : null,
  }
}
