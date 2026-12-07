import { NextResponse } from 'next/server'
import { Address, nativeToScVal } from '@stellar/stellar-sdk'
import { getDefindexSDK, defindexNetwork } from '@/lib/defindex/client'
import { defindexErrorText, isDefindexTransientError } from '@/lib/defindex/api-error'
import { fromUnits, resolveVaultAddress } from '@/lib/defindex/vaults'
import { isValidStellarPublicKey } from '@/lib/etherfuse/stellar-public-key'
import { readContract } from '@/lib/advance/soroban'

const zeroBalance = (planId?: string) => ({
  dfTokens: 0,
  underlyingBalance: 0,
  underlyingRaw: 0,
  planId,
  vaultAddress: resolveVaultAddress(planId),
})

export async function GET(req: Request) {
  const publicKey = new URL(req.url).searchParams.get('publicKey')?.trim() || ''
  const planId = new URL(req.url).searchParams.get('planId')?.trim() || undefined
  const vaultAddress = resolveVaultAddress(planId)

  if (!vaultAddress) {
    return NextResponse.json({ error: 'DeFindex vault no configurada' }, { status: 503 })
  }
  if (!(isValidStellarPublicKey(publicKey) || /^C[A-Z2-7]{55}$/.test(String(publicKey || '').trim().toUpperCase()))) {
    return NextResponse.json({ error: 'publicKey inválida' }, { status: 400 })
  }

  const hasApiKey = Boolean(process.env.DEFINDEX_API_KEY?.trim())

  if (!hasApiKey) {
    try {
      const shares = BigInt(
        await readContract<bigint>(
          publicKey,
          vaultAddress,
          'balance',
          [new Address(publicKey).toScVal()],
          () => undefined,
        ),
      )
      let underlyingRaw = 0
      if (shares > 0n) {
        const amounts = await readContract<bigint[]>(
          publicKey,
          vaultAddress,
          'get_asset_amounts_per_shares',
          [nativeToScVal(shares, { type: 'i128' })],
          () => undefined,
        )
        underlyingRaw = Number(amounts.reduce((acc, a) => acc + BigInt(a), 0n))
      }
      const dfNum = Number(shares)
      return NextResponse.json({
        dfTokens: dfNum,
        underlyingBalance: fromUnits(underlyingRaw, planId),
        underlyingRaw,
        planId,
        vaultAddress,
      })
    } catch {
      return NextResponse.json(zeroBalance(planId))
    }
  }

  try {
    const sdk = getDefindexSDK()
    const balance = await sdk.getVaultBalance(vaultAddress, publicKey, defindexNetwork())
    const underlyingRaw = Number(balance.underlyingBalance?.[0] ?? 0)
    return NextResponse.json({
      dfTokens: Number(balance.dfTokens),
      underlyingBalance: fromUnits(underlyingRaw, planId),
      underlyingRaw,
      planId,
      vaultAddress,
    })
  } catch (e) {
    const detail = defindexErrorText(e)
    if (detail) console.warn('[defindex/balance]', planId, detail)
    if (isDefindexTransientError(e)) {
      return NextResponse.json({ planId, vaultAddress, unavailable: true })
    }
    return NextResponse.json(zeroBalance(planId))
  }
}
