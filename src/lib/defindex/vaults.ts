// Configuración del riel Stellar/DeFindex (isomórfico cliente/servidor).

import {
  DEFINDEX_STRATEGIES,
  resolveStrategy,
  strategyByPlanId,
  type DefindexStrategyConfig,
} from '@/lib/defindex/catalog'

export { DEFINDEX_STRATEGIES, resolveStrategy, strategyByPlanId }
export type { DefindexStrategyConfig }

// SEYF es full Stellar: el riel de bóvedas Stellar está encendido salvo que se
// apague explícitamente (NEXT_PUBLIC_STELLAR_VAULTS=false).
export const STELLAR_VAULTS_ENABLED =
  (process.env.NEXT_PUBLIC_STELLAR_VAULTS || '').trim().toLowerCase() !== 'false'

/** Vault por defecto (XLM, primera del catálogo) — compat con env legacy. */
export const DEFINDEX_VAULT_ADDRESS = (
  process.env.NEXT_PUBLIC_DEFINDEX_VAULT_ADDRESS?.trim() ||
  DEFINDEX_STRATEGIES[0]?.vaultAddress ||
  ''
)

export const STELLAR_VAULTS_ONCHAIN =
  STELLAR_VAULTS_ENABLED && DEFINDEX_STRATEGIES.length > 0

export const DEFINDEX_INVEST_ON_DEPOSIT =
  (process.env.NEXT_PUBLIC_DEFINDEX_INVEST_ON_DEPOSIT || '').trim().toLowerCase() === 'true'

export function resolveVaultAddress(planId?: string): string {
  const strat = strategyByPlanId(planId)
  if (strat) return strat.vaultAddress
  return DEFINDEX_VAULT_ADDRESS
}

export function assetSymbolForPlan(planId?: string): string {
  return resolveStrategy(planId).assetSymbol
}

export function assetDecimalsForPlan(planId?: string): number {
  return resolveStrategy(planId).decimals
}

/** @deprecated Usa assetSymbolForPlan(planId) en multi-vault. */
export const DEFINDEX_ASSET_SYMBOL = resolveStrategy('conservador').assetSymbol

export function toUnits(amount: number, planId?: string): number {
  const d = assetDecimalsForPlan(planId)
  return Math.round(amount * 10 ** d)
}

export function fromUnits(raw: number, planId?: string): number {
  const d = assetDecimalsForPlan(planId)
  return raw / 10 ** d
}
