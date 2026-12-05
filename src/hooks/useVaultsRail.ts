"use client";

// Bóvedas de la app: vaults de DeFindex (en mainnet, el vault USDC que también
// usa `seyf_advance`).
import { useStellarVaults, MAX_VAULTS, type UserVault } from "@/hooks/useStellarVaults";

export const useVaultsRail = useStellarVaults;
export { MAX_VAULTS };
export type { UserVault };
