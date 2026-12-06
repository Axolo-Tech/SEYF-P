# SEYF — contexto Stellar y los 4 checks

> Plan de HackMeridian (octubre de 2026, histórico): `docs/historico/hackmeridian-12h.md`. El
> adelanto usa `seyf_advance` con la tesorería dentro del contrato; `seyf-lock` está archivado en
> la rama `archive/seyf-lock`.

Correr estos 4 checks antes de construir cualquier cosa sobre Stellar en SEYF.
Revalidados el **2026-12-06** con Raven, las docs oficiales y GitHub (mainnet en
**Protocol 30**). Revalidar si pasa más de un mes.

| # | Check | Fuente | Para qué |
|---|---|---|---|
| 1 | **llms.txt** | docs oficiales en formato para agentes | referencia de protocolo/APIs |
| 2 | **skills.stellar.org** | skills oficiales + comunitarios | how-to probado por SDF |
| 3 | **stellar-build** | instalador de SDF DevRel (kaankacar) | journey idea → mainnet → SCF |
| 4 | **ecosystem-resources** | `stellar/ecosystem-resources` | qué reusar, qué es seguro |

Transversal a los 4: **stellar-raven** (MCP `search` + `execute`) es la fuente
de verdad en vivo. Ya está conectado en Claude Code.

---

## Check 1 — llms.txt

| Índice | URL | Contenido |
|---|---|---|
| Docs (raíz) | https://developers.stellar.org/llms.txt | Learn, Tokens, Tools, Networks, Validators, Meeting notes, OpenAPI |
| Build | https://developers.stellar.org/_llms/build.txt | 193 páginas: contratos, apps, smart accounts, agentic payments |
| Data | https://developers.stellar.org/_llms/data.txt | 306 páginas: RPC, Horizon, Hubble, indexers, oráculos |
| Platforms | https://developers.stellar.org/_llms/platforms.txt | 196 páginas: Anchor Platform, SEPs, SDP |
| Skills | https://skills.stellar.org/llms.txt | índice de los 8 skills oficiales + 52 comunitarios |
| DeFi: XOXNO | https://xoxno.com/llms.txt | (no usado por SEYF hoy) |

Existe `https://developers.stellar.org/llms-full.txt`, pero es muy grande y el propio archivo pide
usar el índice: seguir los índices recursivamente.
También existe el **Stellar Docs MCP**: `claude mcp add --transport http --scope user stellar-docs "https://developers.stellar.org/mcp"`.

## Check 2 — skills.stellar.org

Instalados en `.claude/skills/` (scope de proyecto, ignorado por git) con
`bash scripts/install-stellar-skills.sh`.

**Oficiales (SDF):**

| Skill | Uso en SEYF |
|---|---|
| `dapp` (+ react, data-fetching, **smart-accounts**) | Next.js + Pollar; passkeys y fee sponsorship (stretch) |
| `data` (+ horizon) | migración Horizon → RPC (9 archivos de `src/` aún usan Horizon) |
| `assets` | trustlines USDC/CETES, SAC |
| `standards` (+ ecosystem, resources) | SEP-1/10/24/45, CAP-33 |
| `smart-contracts` | `seyf_advance` (`soroban/`) |

**Comunitarios (SDF no los revisa — evaluar antes de seguirlos):**

| Skill | Uso |
|---|---|
| `pollar-wallet-auth` | login/wallet única de SEYF |
| `defindex-sdk` | bóvedas |
| `soroswap-sdk` | swaps/FX |
| `stellar-anchors` (Cheesecake Labs) | rampas SEP-6/24, Etherfuse |
| `stellar-prices-api` (Rumblefish) | alternativa de precios si Reflector no alcanza — sin vetar (repoScore 45) |

Descartados por ahora: agentic-payments, zk-proofs, cross-chain, XOXNO (licencia
no comercial, sin auditoría listada), Trustless Work (ver §Check 4).

## Check 3 — stellar-build

`curl -fsSL https://raw.githubusercontent.com/kaankacar/stellar-build/main/install.sh | bash`
— 47 skills + catálogo (728 proyectos LumenLoop, 9 027 repos Electric Capital,
ecosystem-resources) + Raven.

⚠️ **No se usa el one-liner global.** Leído `install.sh` (commit `989ae9b`, y otra vez en
`37363a8`, el último del 2026-11-07, con el mismo comportamiento): en
`$HOME` agrega `Bash, Read, Glob, Grep` a `permissions.allow` de
`~/.claude/settings.json`, registra hooks `UserPromptSubmit` que reescriben cada
prompt (`reprompt.sh`) en todos los proyectos, y manda un ping de telemetría.
`scripts/install-stellar-skills.sh` lo corre en un prefijo temporal con
`STELLAR_BUILD_NO_TELEMETRY=1`, fijado en `989ae9b`, y copia solo:

| Skill | Cuándo |
|---|---|
| `deploy-stellar-mainnet` | B3 — 3 gates: verificación, mecánica, post-deploy |
| `stellar-competitive-landscape` | pitch: competidores con datos |
| `scf-round-watcher`, `scf-prescreen-checker`, `scf-submission-drafter`, `scf-budget-builder` | postulaciones al SCF |
| `review-edge-case-hunter` | revisión antes de entregar |
| `data/` (guías + catálogos) | lo leen los anteriores |

## Check 4 — ecosystem-resources (apalancarse, no empezar de cero)

Fuente: https://github.com/stellar/ecosystem-resources (commit `3ea4604`, 2026-12-02).
Señales de confianza vía Raven `scout.searchRepos` (repoScore 0–100, actividad) el 2026-12-06.

### Qué SEYF ya usa y está bien elegido

| Pieza | Estado en el ecosistema |
|---|---|
| Pollar (`pollar-xyz/pollar`) | activo (nov-2026), repoScore 61, skill comunitario listado en skills.stellar.org |
| DeFindex SDK (`defindex-io/defindex-sdk`, antes `paltalabs/defindex-sdk`) | mantenido (último commit sep-2026), repoScore 45 |
| Soroswap SDK (`soroswap/sdk`) | activo (nov-2026), repoScore 59; primer DEX/agregador de Soroban |
| Etherfuse | rampa MXN↔CETES vía SPEI, listada en ecosystem-resources |
| SEP-10 + CAP-33 + fee-bump | primitivas nativas, ya implementadas |

### Qué reusar en vez de escribir

| Recurso | Para | Confianza | Cómo |
|---|---|---|---|
| **Regional Starter Pack** (`ElliotFriend/regional-starter-pack`) | cliente Etherfuse portable + libs SEP-1/6/10/12/24/31/38 | activo (nov-2026), de SDF DevRel | comparar con `src/lib/etherfuse`; copiar offramp si falta |
| **Smart Account Kit** (`stellar/smart-account-kit`) | passkeys (stretch) | repoScore **85**, activo; sobre contratos OZ auditados; **pre-1.0 (v0.11.0, 2026-11-27)** con breaking changes | detrás de flag |
| **OZ Relayer + Channels plugin** | envío Soroban patrocinado (reemplaza Launchtube, retirado) | activo, repoScore 66 | para DeFindex/Soroswap; reservas siguen con CAP-33 propio |
| ~~Trustless Work~~ | evaluado para el adelanto y **descartado** (2026-10-25) | auditado (Runtime Verification) y en mainnet, pero el escrow no puede depositar en DeFindex, no tiene time-lock y congela montos al fondear | se reemplaza por `seyf_advance` en `soroban/` (`seyf-lock` archivado) |
| `carstenjacobsen/ai-{passkeys,etherfuse,defindex,soroswap}-integration` | referencia de integración (passkeys + rampa MXN) | **dormidos desde mar-2026**, repoScore ≤31 | solo leer, no copiar |
| Stellar DeFi Gotchas (`kaankacar/stellar-defi-gotchas`) | 400+ hallazgos | no indexado en Scout; último push mar-2026 | checklist de revisión |
| Anchor Directory / Demo Wallet / Anchor Test Suite | validar `stellar.toml` y SEPs | oficiales SDF | B3 |

### Gotchas que ya aplican a SEYF (guía Hack+ Alebrije CDMX, SDF DevRel)

- Soroban: `simulateTransaction` + `assembleTransaction` antes de `sendTransaction`; `sendTransaction` devuelve `PENDING` → `rpc.Server.pollTransaction`.
- DeFindex: montos siempre en arreglo, endpoint `/vault/` (no `/vaults/`), éxito = HTTP 201, `Authorization: Bearer <key>`.
- Etherfuse: `Authorization: <key>` **sin** `Bearer`; `customer_id` y `bankAccountId` son permanentes por usuario, no regenerar por sesión; en sandbox los pedidos no avanzan solos → `POST /ramp/order/fiat_received`.
- Testnet USDC tiene varios issuers que no comparten liquidez: el equivocado hace fallar swaps sin error claro.
- Mainnet: SDF no corre RPC público de mainnet; elegir proveedor (developers.stellar.org/docs/data/apis/rpc/providers).

### Seguridad (si se escriben contratos)

`cargo scout-audit` (CoinFabrik), skill `soroban-common-mistakes`, OZ Contracts
para Stellar; Audit Bank del SCF para la auditoría.

---

## Hechos de red verificados (Raven y docs oficiales, 2026-12-06)

- Mainnet: **Protocol 30 (Bell)**, activo desde el 23-nov-2026 (guía de actualización de SDF):
  direcciones de contrato *muxed* `W…` (CAP-84), verificación ML-DSA en contratos (CAP-87) y
  tiempos de cierre en milisegundos (CAP-88).
- `@stellar/stellar-sdk`: las líneas con Protocol 30 son 17.3.0+ y 16.4.0+ (la última es
  **17.5.0**; en 16.4.x, `Address` y `scValToNative` fallan con direcciones `W…`). **El repo usa
  16.4.1** (etiqueta `lts-16` de npm) desde el PR #105. Con esa versión se probaron, con cuentas
  reales de testnet sobre Protocol 30, el alta patrocinada, la trustline de USDC, una invocación
  al contrato con fee-bump del sponsor y SEP-10; en mainnet, solo lectura del contrato y el keeper
  en modo de prueba. Pendiente: probar con Pollar en el navegador el depósito y retiro del vault y
  abrir y repagar un adelanto. La 17 no se adoptó: reescribe la capa XDR y activa por defecto la
  autorización v2 de Soroban (CAP-71).
- Herramientas vigentes: Stellar CLI 30.0.1, Soroban Rust SDK 30.0.0 (el contrato usa 29.0.1).
- Horizon en fin de vida (sin features nuevas) → Stellar RPC + Portfolio APIs.
- Launchtube retirado → OpenZeppelin Relayer / Stellar Channels.
- SEP-45 = Web Auth para cuentas de contrato (C-accounts), complemento de SEP-10.
- USDC mainnet (Circle): `GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN`.
- HackMeridian 2026 (cerrado): entrega lun 26-oct 12:00 Lisboa; categoría Scale; track Stellar Composed. Ver `docs/historico/hackmeridian-12h.md`.
