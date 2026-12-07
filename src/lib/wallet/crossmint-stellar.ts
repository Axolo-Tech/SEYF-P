'use client'

import { StellarWallet, type Wallet, type Chain } from '@crossmint/client-sdk-react-ui'

export interface StellarContractCall {
  contractId: string
  method: string
  args: Record<string, unknown>
}

export interface CrossmintStellarClient {
  publicKey: string
  wallet: Wallet<Chain>
  stellarWallet: StellarWallet
  signAndSubmitXdr: (
    unsignedXdr: string,
    opts?: { contractId?: string; contractCall?: StellarContractCall },
  ) => Promise<string>
}

/**
 * Construye un cliente tipado de Stellar sobre la Smart Wallet activa de Crossmint.
 */
export function createCrossmintStellarClient(wallet: Wallet<Chain>): CrossmintStellarClient {
  const stellarWallet = StellarWallet.from(wallet)

  return {
    publicKey: wallet.address,
    wallet,
    stellarWallet,
    async signAndSubmitXdr(
      _unsignedXdr: string,
      opts?: { contractId?: string; contractCall?: StellarContractCall },
    ): Promise<string> {
      if (!opts?.contractCall) {
        throw new Error(
          'Falta contractCall para firmar en Crossmint Stellar Smart Wallet (serialized-transaction no está soportado).',
        )
      }

      const result = await stellarWallet.sendTransaction({
        contractId: opts.contractCall.contractId,
        method: opts.contractCall.method,
        args: opts.contractCall.args,
      })

      if (!result.hash) {
        throw new Error('Crossmint no devolvió hash de confirmación para la transacción.')
      }
      return result.hash
    },
  }
}
