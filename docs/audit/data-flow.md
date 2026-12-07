# Flujo de Datos y Custodia (SEYF Mainnet)

## Modelo no custodial
1. **Identidad (`CrossmintProvider`):** Crea Smart Wallet Stellar (`C...`) con recuperación nativa por correo (`recoveryMethods: [{ type: "email" }]`).
2. **Sesión SEP-10 (`/api/auth/sep10`):** Reto firmado por `GCICR4ID7D6MSU4N7ZST3U7YCSRO6YCDOUKWAYZHHR6JD4BWKC46LQ5E` (sin acceso a fondos).
3. **Bóvedas DeFindex (`/api/vault/build`):** Simula y devuelve `{ xdr, contractCall }` firmado via `stellarWallet.sendTransaction` hacia la bóveda Meru (`CCA2ZJP5BVRXYTQH4FAGHCAUMRYCXVC4CRYC2NXHWMR7TIVX36U7F5HR`).
4. **Adelanto (`seyf_advance`):** `open_advance` bloquea shares en escrow y transfiere `A` USDC desde `treasury()`. Cierre por `repay(user)` o `settle(user)` (Keeper cada 10 min cuando `V_now >= V_open + A`).
