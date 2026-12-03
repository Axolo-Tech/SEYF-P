# SEYF → mainnet (full Stellar)

Camino a producción con Stellar como **rail único** (se jubila el riel
Arbitrum/MXNB/Privy/Juno), y alineación con **InstaWards** y la **SCF**.

> Verificador automático: `npm run check:mainnet`
> (lee el entorno y `.env.local`; falla si la red no es mainnet en todas las variables).

---

## 1. Qué ya es Stellar-native

| Pieza | Estándar / SDK | Estado |
|---|---|---|
| SEP-10 Web Auth (JWT, authz por usuario) | SEP-10 | ✅ probado testnet |
| Reservas + comisiones patrocinadas | CAP-33 + fee-bump | ✅ probado testnet |
| Soroswap (AMM+Aqua+Phoenix+SDEX), re-cotiza en server | `@soroswap/sdk` | ✅ fallback a SDEX |
| Reflector (precio MXN/FX on-chain) | SEP-40 oráculo | ✅ probado testnet |
| DeFindex bóvedas (XLM, CETES, USDC) — PULSO | Soroban vaults | ✅ rutas completas |
| Pollar wallet embebida (OTP headless) | Stellar wallet | ✅ |
| Etherfuse CETES/Stablebonds + KYC | Anchor / RWA | ✅ |

SEYF **integra ~7 building blocks** nativos de Stellar. Es exactamente lo que la
SCF financia ("funding Stellar and Soroban integration").

---

## 2. Config mainnet (matriz de env)

Todo resuelve testnet por defecto. Para mainnet pon `NEXT_PUBLIC_STELLAR_NETWORK=mainnet`
(y `NEXT_PUBLIC_POLLAR_STELLAR_NETWORK=mainnet`) y completa:

### Requerido (bloquea mainnet)

| Variable | Qué es |
|---|---|
| `SEP10_SERVER_SECRET` | `S…` — llave que firma challenges SEP-10 |
| `SEYF_AUTH_JWT_SECRET` | secreto JWT de sesión (≥32 chars) |
| `SEP10_HOME_DOMAIN` | dominio del challenge |
| `NEXT_PUBLIC_POLLAR_PUBLISHABLE_KEY` | llave publicable de la app Pollar de mainnet |
| `NEXT_PUBLIC_DEFINDEX_VAULT_USDC` | `C…` — vault USDC **mainnet** |
| `NEXT_PUBLIC_STELLAR_ADVANCE_CONTRACT` | `C…` — `seyf_advance` **mainnet** |
| `STELLAR_SPONSOR_SECRET` | `S…` — llave patrocinadora, **fondeada con XLM real** |
| `SEYF_BETA_ALLOWLIST` | cuentas `G…` que patrocina el sponsor, o `*` para cualquiera |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | obligatorias con `SEYF_BETA_ALLOWLIST=*`: ahí vive el rate limit del sponsor |

### Recomendado

| Variable | Qué es |
|---|---|
| `DEFINDEX_API_KEY` | API key DeFindex (abonos y retiros desde `/app`) |
| `STELLAR_SPONSOR_MAX_FEE` | tope de comisión del sponsor (stroops) |
| `STELLAR_SPONSOR_MAX_RESOURCE_FEE` | tope del `resourceFee` de Soroban (stroops) |
| `SOROSWAP_API_KEY` + `STELLAR_USDC_ISSUER` | agregador de cambios; sin ellas se usa el DEX de Stellar |
| `NEXT_PUBLIC_HORIZON_URL` | Horizon de producción |
| `NEXT_PUBLIC_SOROBAN_RPC_URL` | Soroban RPC de producción |

Los secretos van en **Vercel env** (Production), nunca en el repo.

---

## 3. Footguns detectados (revisar antes de mainnet)

1. **Vaults de testnet con la red en mainnet.** `src/lib/defindex/catalog.ts` solo usa
   las direcciones de testnet por defecto cuando la red es testnet. ✅ Si alguna quedó
   copiada en las variables, `check:mainnet` la marca como bloqueante.
2. **USDC issuer.** `src/lib/soroswap/client.ts` ya lanza si falta en mainnet, pero
   el issuer de testnet no debe filtrarse. → cubierto por `check:mainnet`.
3. **Passphrase del challenge SEP-10.** El cliente ahora **valida
   `network_passphrase` antes de firmar** (`src/lib/stellar/sep10-client.ts`). ✅

---

## 4. Checklist de seguridad (cliente Soroban)

- [x] Network passphrase validada **antes de firmar** (SEP-10 cliente)
- [x] Swaps re-cotizados en el servidor (el `destMin` no viene del cliente)
- [x] Candados del sponsor: sesión SEP-10, cuenta del token, rate-limit, max-fee
- [ ] Simular tx antes de enviar en el resto de flujos de firma (auditar Pollar)
- [ ] Verificar direcciones de contrato contra despliegues conocidos (allowlist)
- [ ] Trustline comprobada antes de transferir en toda ruta de pago

## 5. Infra / operación

- [ ] Secretos en Vercel (Production), rotación documentada
- [ ] Float del sponsor **fondeado** + monitoreo de saldo + alerta
- [ ] Runbook de incidentes (pausa, agotamiento del sponsor, caída de RPC)
- [x] CI: `build` (typecheck + compile) como gate en cada push/PR (`.github/workflows/ci.yml`) — verde hoy
- [ ] Lint en verde: quedan 19 errores heredados al 3-dic-2026 (todos de `react-hooks`); en CI es informativo hasta saldarlos
- [ ] Tests de flujos críticos (swap, deposit vault, sponsor create-account)

## 6. Identidad EVM ↔ Stellar

Al pasar a identidad Stellar (SEP-10), las filas de Supabase guardadas con
dirección EVM (Privy) quedan huérfanas. **Decisión (pivote total):** son datos de
demo en testnet → se descartan; la identidad canónica es la cuenta Stellar.

---

## 7. Alineación InstaWards + SCF

- **Round vivo:** SCF #46, fase Submission, cierre **2026-11-08**. Vertical: *Wallet*.
  Peers financiados: Emigro ($176k, remesas LatAm), Meru ($225k), Beans ($490k).
- **InstaWards** — financiamiento acelerado, tier pequeño, **atado a un sprint de
  alcance acotado** (shipping de un feature para usuarios piloto / tooling
  open-source). Liderado por **capítulos de Stellar Ambassadors regionales**
  (ángulo México). On-ramp natural al Build Award.
  [Reglas](https://stellar.gitbook.io/scf-handbook/scf-awards/instawards/official-rules)
- **Build Award** — hasta **$150k en XLM**, 3 tranches por milestones, 3–6 meses,
  +Audit Bank.
  [Criterios](https://stellar.gitbook.io/scf-handbook/scf-awards/build-award/submission-criteria)
- **Exige:** ser **Verified member**, pasar **KYC + sanctions**, deliverables
  medibles; para programas de Growth, estar **live en mainnet**.

**Plan InstaWard (sprint acotado):**
1. SEYF **live en mainnet** (esta guía).
2. **Open-source** del repo (o del subconjunto Stellar).
3. Un feature de piloto bien delimitado (p. ej. depósito a bóveda CETES on-chain
   con onboarding patrocinado, extremo a extremo en mainnet).
4. Contacto con el **capítulo Ambassador MX** para la referral del InstaWard.

---

*Fuentes SCF verificadas vía stellar-raven (SCF Handbook, en vivo) el 2026-10-23.*
