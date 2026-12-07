'use client'

/**
 * Flujo cliente del patrocinio: el servidor arma y firma como sponsor, el
 * usuario co-firma con Pollar, y el envío va en fee-bump (el negocio paga).
 */

import type { CrossmintStellarClient } from '@/lib/wallet/crossmint-stellar'
import { apiErrorMessage } from '@/lib/seyf/api-error-message'
import { seyfAuthHeaders } from '@/lib/stellar/auth-token'

type XdrResponse = { xdr?: string; exists?: boolean; error?: unknown }
type SubmitResponse = { txHash?: string; successful?: boolean; error?: unknown }

async function postAuthed<T>(url: string, body?: unknown): Promise<{ ok: boolean; data: T }> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(await seyfAuthHeaders()) },
    body: JSON.stringify(body ?? {}),
  })
  return { ok: res.ok, data: (await res.json().catch(() => ({}))) as T }
}

/** Firma con Pollar y envía por fee-bump. Devuelve el hash de la transacción. */
async function signAndSubmitSponsored(
  client: CrossmintStellarClient,
  publicKey: string,
  xdr: string,
): Promise<string> {
  return client.signAndSubmitXdr(xdr)
}

/**
 * Garantiza que la cuenta exista en el ledger sin pedirle XLM al usuario.
 * Si ya existe, no hace nada.
 */
export async function ensureSponsoredAccount(
  client: CrossmintStellarClient,
  publicKey: string,
): Promise<{ created: boolean; txHash?: string }> {
  const { ok, data } = await postAuthed<XdrResponse>('/api/stellar/sponsor/create-account')
  if (ok && data.exists) return { created: false }
  if (!ok || !data.xdr) {
    // "La cuenta ya existe" no es un fallo: es el estado que queríamos.
    const message = apiErrorMessage(data.error, 'No se pudo crear tu cuenta Stellar')
    if (message.toLowerCase().includes('ya existe')) return { created: false }
    throw new Error(message)
  }
  const txHash = await signAndSubmitSponsored(client, publicKey, data.xdr)
  return { created: true, txHash }
}

/** Abre una trustline con la reserva pagada por el negocio. */
export async function ensureSponsoredTrustline(
  client: CrossmintStellarClient,
  publicKey: string,
  assetCode: string,
  assetIssuer: string,
): Promise<string> {
  const { ok, data } = await postAuthed<XdrResponse>('/api/stellar/sponsor/trustline', {
    assetCode,
    assetIssuer,
  })
  if (!ok || !data.xdr) {
    throw new Error(apiErrorMessage(data.error, 'No se pudo abrir la trustline'))
  }
  return signAndSubmitSponsored(client, publicKey, data.xdr)
}
