import { NextResponse } from 'next/server'
import { Address, nativeToScVal, scValToNative, xdr } from '@stellar/stellar-sdk'
import { z } from 'zod'
import { getDefindexSDK, defindexNetwork } from '@/lib/defindex/client'
import { resolveVaultAddress, toUnits } from '@/lib/defindex/vaults'
import { isValidStellarPublicKey } from '@/lib/etherfuse/stellar-public-key'
import { AdvanceError, buildInvokeXdr, readContract } from '@/lib/advance/soroban'

const bodySchema = z
  .object({
    caller: z.string().trim().min(56).max(56),
    amount: z.number().positive().optional(),
    shares: z.number().positive().optional(),
    slippageBps: z.number().int().min(0).max(10_000).optional(),
    planId: z.string().trim().optional(),
  })
  .refine((b) => b.amount != null || b.shares != null, {
    message: 'Indica amount o shares',
  })

const i128 = (n: bigint) => nativeToScVal(n, { type: 'i128' })
const i128Vec = (ns: bigint[]) => xdr.ScVal.scvVec(ns.map(i128))

function extractDefindexError(e: unknown): { message: string; code?: string } {
  if (e instanceof AdvanceError) {
    return { message: e.message, code: 'SOROBAN_SIM_ERROR' }
  }
  let msg = ''
  if (e instanceof Error) {
    msg = e.message
  } else if (e && typeof e === 'object') {
    const obj = e as Record<string, unknown>
    const raw = Array.isArray(obj.message) ? obj.message.join('; ') : (obj.message as string) ?? ''
    msg = raw || (obj.error as string) || JSON.stringify(e).slice(0, 200)
  } else {
    msg = String(e)
  }
  if (!msg) return { message: 'Error DeFindex desconocido' }

  const lower = msg.toLowerCase()
  if (lower.includes('rate limit') || lower.includes('429')) {
    return { message: 'DeFindex: límite de solicitudes alcanzado. Espera unos segundos.', code: 'RATE_LIMIT' }
  }
  if (lower.includes('insufficient') || lower.includes('balance')) {
    return { message: 'Saldo insuficiente para el retiro.', code: 'INSUFFICIENT_BALANCE' }
  }
  if (lower.includes('timeout') || lower.includes('etimedout') || lower.includes('econnrefused')) {
    return { message: 'No se pudo contactar el servicio DeFindex. Intenta de nuevo.', code: 'NETWORK_ERROR' }
  }
  return { message: msg, code: undefined }
}

export async function POST(req: Request) {
  try {
    const parsed = bodySchema.safeParse(await req.json().catch(() => null))
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
    }
    const { caller, amount, shares, slippageBps = 100, planId } = parsed.data
    const vaultAddress = resolveVaultAddress(planId)
    if (!vaultAddress) {
      return NextResponse.json({ error: 'DeFindex vault no configurada para este plan.' }, { status: 503 })
    }
    if (!(isValidStellarPublicKey(caller) || /^C[A-Z2-7]{55}$/.test(String(caller || '').trim().toUpperCase()))) {
      return NextResponse.json({ error: 'caller inválido' }, { status: 400 })
    }

    const hasApiKey = Boolean(process.env.DEFINDEX_API_KEY?.trim())
    if (!hasApiKey) {
      const sharesRaw = await readContract<bigint>(caller, vaultAddress, 'balance', [new Address(caller).toScVal()], () => undefined)
      const userShares = sharesRaw != null ? BigInt(sharesRaw) : 0n
      if (userShares <= 0n) {
        return NextResponse.json({ error: 'No tienes saldo en esta bóveda.' }, { status: 400 })
      }
      const totalSupplyRaw = await readContract<bigint>(caller, vaultAddress, 'total_supply', [], () => undefined)
      const totalSupply = totalSupplyRaw != null ? BigInt(totalSupplyRaw) : userShares
      const totalFundsRaw = await readContract<Array<{ total_amount?: bigint | number }>>(caller, vaultAddress, 'fetch_total_managed_funds', [], () => undefined)
      const fundsArr = Array.isArray(totalFundsRaw) ? totalFundsRaw : []
      const totalAssets = fundsArr[0]?.total_amount != null ? BigInt(fundsArr[0].total_amount) : userShares

      let withdrawShares = userShares
      if (shares != null) {
        withdrawShares = BigInt(toUnits(shares, planId))
      } else if (amount != null && totalAssets > 0n) {
        const wantUnits = BigInt(toUnits(amount, planId))
        withdrawShares = wantUnits >= totalAssets ? userShares : (wantUnits * totalSupply) / totalAssets
      }
      if (withdrawShares > userShares) withdrawShares = userShares

      const expectedOut = totalSupply > 0n ? (withdrawShares * totalAssets) / totalSupply : withdrawShares
      const minOut = (expectedOut * BigInt(10_000 - slippageBps)) / 10_000n

      const contractCall = {
        contractId: vaultAddress,
        method: 'withdraw',
        args: {
          withdraw_shares: withdrawShares.toString(),
          min_amounts_out: [minOut.toString()],
          from: caller,
        },
      }

      const xdrStr = await buildInvokeXdr(
        caller,
        vaultAddress,
        'withdraw',
        [
          i128(withdrawShares),
          i128Vec([minOut]),
          new Address(caller).toScVal(),
        ],
        (code) => `El vault rechazó el retiro (código ${code}).`,
      )
      return NextResponse.json({ xdr: xdrStr, contractCall })
    }

    const sdk = getDefindexSDK()
    const network = defindexNetwork()
    const res =
      shares != null
        ? await sdk.withdrawShares(vaultAddress, { caller, shares, slippageBps }, network)
        : await sdk.withdrawFromVault(
            vaultAddress,
            { caller, amounts: [toUnits(amount as number, planId)], slippageBps },
            network,
          )
    if (!res.xdr) {
      return NextResponse.json({ error: 'DeFindex no devolvió XDR de retiro. Intenta con un monto diferente.' }, { status: 502 })
    }
    return NextResponse.json({ xdr: res.xdr })
  } catch (e) {
    const { message, code } = extractDefindexError(e)
    console.error('[defindex/withdraw] ERROR:', e instanceof Error ? e.stack ?? e.message : e)
    return NextResponse.json({ error: message, code }, { status: 502 })
  }
}
