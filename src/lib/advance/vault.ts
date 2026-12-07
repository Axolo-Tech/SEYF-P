import 'server-only'

/**
 * Vault USDC de DeFindex leído y armado directo por RPC (sin la API de DeFindex).
 * Interfaz en `paltalabs/defindex`, `apps/contracts/vault/src/lib.rs`: las
 * acciones del vault son su propio token SEP-41.
 */

import { Address, nativeToScVal, xdr } from '@stellar/stellar-sdk'
import { USDC_DECIMALS, vaultContractId, withSlippage } from '@/lib/advance/config'
import { AdvanceError, buildInvokeXdr, readContract, type ContractErrorMessages } from '@/lib/advance/soroban'

export type VaultPosition = {
  shares: string
  value: string
  asset: 'USDC'
  decimals: number
}

export type VaultContractCall = {
  contractId: string
  method: string
  args: Record<string, unknown>
}

const i128 = (n: bigint) => nativeToScVal(n, { type: 'i128' })
const i128Vec = (ns: bigint[]) => xdr.ScVal.scvVec(ns.map(i128))

const vaultErrors: ContractErrorMessages = (code, contractId) =>
  contractId === vaultContractId() || contractId === ''
    ? `El vault rechazó la operación (código ${code}).`
    : undefined

export async function vaultValueOf(caller: string, shares: bigint): Promise<bigint> {
  if (shares <= 0n) return 0n
  const amounts = await readContract<bigint[]>(
    caller,
    vaultContractId(),
    'get_asset_amounts_per_shares',
    [i128(shares)],
    vaultErrors,
  )
  return amounts.reduce((sum, a) => sum + BigInt(a), 0n)
}

export async function vaultPosition(address: string): Promise<VaultPosition> {
  const vault = vaultContractId()
  const shares = BigInt(
    await readContract<bigint>(address, vault, 'balance', [new Address(address).toScVal()], vaultErrors),
  )
  const value = await vaultValueOf(address, shares)
  return { shares: shares.toString(), value: value.toString(), asset: 'USDC', decimals: USDC_DECIMALS }
}

/** `deposit(amounts_desired, amounts_min, from, invest=false)`. */
export async function buildVaultDeposit(
  address: string,
  amount: bigint,
): Promise<{ xdr: string; contractCall: VaultContractCall }> {
  const contractId = vaultContractId()
  const minAmount = withSlippage(amount)
  const xdrStr = await buildInvokeXdr(
    address,
    contractId,
    'deposit',
    [i128Vec([amount]), i128Vec([minAmount]), new Address(address).toScVal(), xdr.ScVal.scvBool(false)],
    vaultErrors,
  )
  return {
    xdr: xdrStr,
    contractCall: {
      contractId,
      method: 'deposit',
      args: {
        amounts_desired: [amount.toString()],
        amounts_min: [minAmount.toString()],
        from: address,
        invest: false,
      },
    },
  }
}

/** `withdraw(withdraw_shares, min_amounts_out, from)`, con el mínimo según el valor actual. */
export async function buildVaultWithdraw(
  address: string,
  shares: bigint,
): Promise<{ xdr: string; contractCall: VaultContractCall }> {
  const contractId = vaultContractId()
  const amounts = await readContract<bigint[]>(
    address,
    contractId,
    'get_asset_amounts_per_shares',
    [i128(shares)],
    vaultErrors,
  )
  if (amounts.length === 0) throw new AdvanceError(502, 'El vault no reportó activos.')
  const minOuts = amounts.map((a) => withSlippage(BigInt(a)))
  const xdrStr = await buildInvokeXdr(
    address,
    contractId,
    'withdraw',
    [i128(shares), i128Vec(minOuts), new Address(address).toScVal()],
    vaultErrors,
  )
  return {
    xdr: xdrStr,
    contractCall: {
      contractId,
      method: 'withdraw',
      args: {
        withdraw_shares: shares.toString(),
        min_amounts_out: minOuts.map((m) => m.toString()),
        from: address,
      },
    },
  }
}
