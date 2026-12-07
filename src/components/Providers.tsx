"use client";

/* Provee la Smart Wallet Stellar (Crossmint: correo / Google, sin seed phrase)
   a toda la app. SEYF opera exclusivamente en Stellar. */
import CrossmintBridge from "./wallet/CrossmintBridge";
import SeyfCrossmintProvider from "./providers/SeyfCrossmintProvider";
import { StellarConnectProvider } from "./app/StellarConnectGate";

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SeyfCrossmintProvider>
      <CrossmintBridge>
        <StellarConnectProvider>{children}</StellarConnectProvider>
      </CrossmintBridge>
    </SeyfCrossmintProvider>
  );
}
