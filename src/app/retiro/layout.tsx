import SeyfCrossmintProvider from "@/components/providers/SeyfCrossmintProvider";

/* /retiro usa Stellar con Crossmint Smart Wallet (monta SeyfAuthBridge para la
   sesión SEP-10), sin el WalletContext de /app. */
export default function RetiroLayout({ children }: { children: React.ReactNode }) {
  return <SeyfCrossmintProvider>{children}</SeyfCrossmintProvider>;
}
