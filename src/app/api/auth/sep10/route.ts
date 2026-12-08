import { NextResponse } from 'next/server'
import {
  Sep10NotConfiguredError,
  buildAccountProofChallenge,
  buildMessageChallenge,
  buildSep10Challenge,
  issueSeyfSession,
  verifyAccountProof,
  verifyMessageProof,
  verifyCrossmintSession,
  verifySep10Challenge,
} from '@/lib/stellar/sep10'
import { isValidStellarPublicKey, normalizeStellarPublicKey } from '@/lib/etherfuse/stellar-public-key'
import { rateLimitResponse } from '@/lib/seyf/guards'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const revalidate = 0

const noStore = { 'Cache-Control': 'no-store' }

function isValidStellarAddress(addr: string): boolean {
  if (/^C[A-Z2-7]{55}$/.test(addr)) return true
  return isValidStellarPublicKey(addr)
}

function normalizeStellarAddress(addr: string): string {
  const upper = addr.trim().toUpperCase()
  if (/^C[A-Z2-7]{55}$/.test(upper)) return upper
  return normalizeStellarPublicKey(upper)
}

function configError(e: unknown): NextResponse | null {
  if (e instanceof Sep10NotConfiguredError) {
    console.error('[auth/sep10]', e.message)
    return NextResponse.json({ error: e.message }, { status: 503, headers: noStore })
  }
  return null
}

/** GET /api/auth/sep10?account=G... — challenge SEP-10 para firmar. */
export async function GET(request: Request) {
  const limited = await rateLimitResponse(request, 'auth/sep10-challenge', {
    limit: 30,
    windowSec: 300,
  })
  if (limited) return limited

  const params = new URL(request.url).searchParams
  const account = params.get('account')?.trim()
  const accountProof = params.get('mode') === 'account'
  if (!account) {
    return NextResponse.json({ error: 'account requerido' }, { status: 400, headers: noStore })
  }

  try {
    if (params.get('mode') === 'message') {
      const { message, challenge } = buildMessageChallenge(account)
      return NextResponse.json({ message, challenge }, { headers: noStore })
    }
    const { transaction, networkPassphrase } = accountProof
      ? buildAccountProofChallenge(account)
      : buildSep10Challenge(account)
    return NextResponse.json(
      { transaction, network_passphrase: networkPassphrase },
      { headers: noStore },
    )
  } catch (e) {
    const cfg = configError(e)
    if (cfg) return cfg
    const message = e instanceof Error ? e.message : 'No se pudo generar el challenge'
    return NextResponse.json({ error: message }, { status: 400, headers: noStore })
  }
}

/** POST /api/auth/sep10 — valida la sesión (Crossmint, SEP-53 o SEP-10) y emite el JWT SEYF. */
export async function POST(request: Request) {
  const limited = await rateLimitResponse(request, 'auth/sep10-token', { limit: 30, windowSec: 300 })
  if (limited) return limited

  const body = (await request.json().catch(() => null)) as {
    transaction?: unknown
    account?: unknown
    mode?: unknown
    message?: unknown
    challenge?: unknown
    signature?: unknown
  } | null

  if (body?.mode === 'crossmint') {
    const rawAccount = typeof body.account === 'string' ? body.account.trim() : ''
    const jwt = typeof (body as { jwt?: unknown }).jwt === 'string' ? (body as { jwt: string }).jwt.trim() : ''
    if (!rawAccount || !jwt) {
      return NextResponse.json(
        { error: 'Se requiere cuenta Stellar y token de autenticación Crossmint.' },
        { status: 400, headers: noStore },
      )
    }
    try {
      const account = await verifyCrossmintSession(rawAccount, jwt)
      const { token, expiresIn } = issueSeyfSession(account)
      return NextResponse.json({ token, expires_in: expiresIn, account }, { headers: noStore })
    } catch (e) {
      const cfg = configError(e)
      if (cfg) return cfg
      const message = e instanceof Error ? e.message : 'No se pudo verificar la sesión Crossmint'
      return NextResponse.json({ error: message }, { status: 401, headers: noStore })
    }
  }

  if (body?.mode === 'message') {
    const str = (v: unknown) => (typeof v === 'string' ? v : '')
    if (!str(body.message) || !str(body.challenge) || !str(body.signature)) {
      return NextResponse.json({ error: 'message, challenge y signature requeridos' }, { status: 400, headers: noStore })
    }
    try {
      const account = await verifyMessageProof(str(body.message), str(body.challenge), str(body.signature))
      const { token, expiresIn } = issueSeyfSession(account)
      return NextResponse.json({ token, expires_in: expiresIn, account }, { headers: noStore })
    } catch (e) {
      const cfg = configError(e)
      if (cfg) return cfg
      console.warn('[auth/sep10] mensaje rechazado:', e instanceof Error ? e.message : e)
      return NextResponse.json({ error: 'Firma de sesión inválida.' }, { status: 401, headers: noStore })
    }
  }

  const signedXdr = typeof body?.transaction === 'string' ? body.transaction.trim() : ''
  if (!signedXdr) {
    return NextResponse.json({ error: 'transaction requerido' }, { status: 400, headers: noStore })
  }

  try {
    const account =
      body?.mode === 'account' ? await verifyAccountProof(signedXdr) : await verifySep10Challenge(signedXdr)
    const { token, expiresIn } = issueSeyfSession(account)
    return NextResponse.json(
      { token, expires_in: expiresIn, account },
      { headers: noStore },
    )
  } catch (e) {
    const cfg = configError(e)
    if (cfg) return cfg
    const message = e instanceof Error ? e.message : 'Challenge inválido'
    console.warn('[auth/sep10] challenge rechazado:', message)
    return NextResponse.json({ error: 'Challenge inválido o no firmado correctamente.' }, {
      status: 401,
      headers: noStore,
    })
  }
}
