"use client";

/* Estado de wallet/usuario expuesto a toda la app vía contexto.
   Lo llena PollarBridge; sin sesión, las pantallas usan el estado por defecto. */
import { createContext, useContext } from "react";

export interface WalletState {
  /** true si la wallet Stellar (Pollar) está configurada. */
  enabled: boolean;
  /** SDK de la wallet inicializado. */
  ready: boolean;
  /** usuario con sesión iniciada. */
  authenticated: boolean;
  /** cuenta Stellar del usuario (G…). */
  address?: string;
  /** nombre del usuario (la parte local de su correo). */
  name?: string;
  /** correo del usuario (si lo hay). */
  email?: string;
  /** saldo líquido en USDC de la cuenta Stellar. */
  balance: number;
  balanceLoading: boolean;
  balanceError: string | null;
  login: () => void;
  logout: () => void;
  refreshBalance: () => void;
}

export const defaultWalletState: WalletState = {
  enabled: false,
  ready: true,
  authenticated: false,
  balance: 0,
  balanceLoading: false,
  balanceError: null,
  login: () => {},
  logout: () => {},
  refreshBalance: () => {},
};

export const WalletCtx = createContext<WalletState>(defaultWalletState);

export const useWallet = () => useContext(WalletCtx);
