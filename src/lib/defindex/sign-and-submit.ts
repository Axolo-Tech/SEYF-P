'use client'

import type { CrossmintStellarClient, StellarContractCall } from '@/lib/wallet/crossmint-stellar'

/**
 * Envía una transacción DeFindex mediante la Smart Wallet de Crossmint.
 * Si el backend devolvió `contractCall`, invoca directamente `contract-call`
 * sin necesidad de decodificar XDR en el navegador.
 */
export async function signAndSubmitDefindexXdr(
  unsignedXdr: string,
  getClient: () => CrossmintStellarClient | null,
  contractCall?: StellarContractCall,
): Promise<string> {
  const client = getClient()
  if (!client) throw new Error('Conecta tu wallet Stellar (Crossmint) para firmar transacciones.')
  return client.signAndSubmitXdr(unsignedXdr, { contractCall })
}
