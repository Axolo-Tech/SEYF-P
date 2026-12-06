<div align="center">

<img src="docs/screenshots/landing/hero.jpg" alt="SEYF landing" width="820" />

# SEYF

### Savings that pay you today — on Stellar mainnet

**Save in USDC, earn real yield from Blend through a DeFindex vault, and get tomorrow's yield
advanced today by our Soroban contract. No seed phrase, no XLM for fees.**

[**Live app → www.seyf.app/app**](https://www.seyf.app/app) ·
[Landing](https://www.seyf.app) ·
[Contract on stellar.expert](https://stellar.expert/explorer/public/contract/CCZ77VBEZZIRBK3Z7RO4W227764G76ILXKO664R622FOSJTE7BX4CWXH) ·
[How it works](docs/how-it-works.md) ·
[Contract spec](docs/contracts.md) ·
[Deployments and hashes (Spanish)](soroban/DEPLOYMENTS.md) ·
[HackMeridian scorecard](docs/hackmeridian-2026.md) ·
[All docs](docs/README.md) ·
[Español](README.es.md)

![Stellar mainnet](https://img.shields.io/badge/Stellar-mainnet-000?style=for-the-badge&logo=stellar)
![Soroban](https://img.shields.io/badge/Soroban-seyf__advance-7C3AED?style=for-the-badge)
![DeFindex](https://img.shields.io/badge/DeFindex-USDC_vault-5BD6C0?style=for-the-badge)
![Blend](https://img.shields.io/badge/Blend-yield-1E88E5?style=for-the-badge)
![Pollar](https://img.shields.io/badge/Pollar-embedded_wallet-6A4BFF?style=for-the-badge)

</div>

---

**HackMeridian 2026 · Category: Scale · Track: Stellar Composed** (two or more ecosystem projects
combined). Of this year's priorities, SEYF covers **smart contracts** (our own Soroban contract on
mainnet). It does not cover smart accounts: the wallet is a Pollar co-signed account, and the
passkey only recovers it. It does not cover cross-chain either.

## The problem

In Mexico, most people save in a bank account at ~0 % or in a retirement fund they never see.
Yield products exist, but they ask for things a regular saver doesn't have: a seed phrase, XLM to
pay fees, trustlines, a wallet extension. And even when savings do earn, the yield only arrives
later. Someone with an unexpected expense today has to break their savings.

## What SEYF does

1. **Sign in with an email.** [Pollar](https://pollar.xyz) creates a co-signed Stellar wallet
   (Turnkey 2-of-2). No seed phrase, no extension.
2. **Receive USDC.** The app enables the USDC trustline for you. Our sponsor pays the reserve and
   every fee with a fee-bump, so **the user never needs XLM**.
3. **Save in a vault.** USDC goes into a DeFindex USDC vault (Meru), which supplies it to a Blend
   lending pool. The balance grows every second on screen, anchored to the real on-chain value.
4. **Get an advance on your yield.** Our Soroban contract, `seyf_advance`, locks your vault shares
   and pays you today, from its own treasury, the yield they will earn over 1–30 days. Your
   principal is never touched:
   - **repay** early and everything unlocks at once; or
   - do nothing: once the real Blend yield covers the advance, a keeper calls **settle** and you
     get your full principal back.

```mermaid
flowchart LR
    U([Saver<br/>email login]) -->|Pollar co-signed wallet| W[Stellar account<br/>0 XLM needed]
    W -->|USDC deposit| V[DeFindex vault<br/>Meru · USDC]
    V -->|supplies| B[(Blend pool<br/>real yield)]
    W -->|locks vault shares| A{{seyf_advance<br/>Soroban}}
    A -->|advance from treasury| W
    K[Keeper<br/>GitHub Actions] -->|settle when<br/>yield ≥ advance| A
    S[SEYF sponsor] -.->|fee-bump + reserves| W
```

## Status as of 1 December 2026

| | What it covers | Evidence |
| --- | --- | --- |
| **On mainnet (beta since 26 Oct 2026)** | Email sign-in; sponsored account and USDC trustline; receive USDC (address and QR) and send it to another Stellar account; save in and withdraw from the Meru vault; open and repay an advance; automatic `settle` by the keeper; activity with the USDC balance and its MXN equivalent | [Mainnet proof](#live-on-mainnet-proof) |
| **Testnet only** | The full `seyf_advance` cycle against the DeFindex USDC testnet vault (25 Oct 2026). The MXN ramp over SPEI, KYC and tokenized CETES from Etherfuse, integrated against its sandbox; on mainnet the app shows them as "coming soon" (`NEXT_PUBLIC_SPEI_ENABLED` flag), and the same goes for currency conversion | [`soroban/DEPLOYMENTS.md` § Testnet](soroban/DEPLOYMENTS.md#testnet-25-de-octubre-de-2026-tesorería-dentro-del-contrato) (Spanish) |
| **Planned** | Our own non-upgradable USDC vault, an audit of `seyf_advance`, SPEI on mainnet and higher caps | [What's next](#whats-next-scf) |

## Live on mainnet: proof

Every step of the user journey has a mainnet transaction. Full tables: [`docs/contracts.md`](docs/contracts.md)
(English) · [`soroban/DEPLOYMENTS.md`](soroban/DEPLOYMENTS.md) (Spanish, with every hash) ·
[`docs/mainnet.md`](docs/mainnet.md) (Spanish: which screen and route sends each invocation).

| Step | Where | Transaction |
| --- | --- | --- |
| USDC trustline, sponsored (user keeps 0 XLM) | app, Pollar wallet | [d8d98a95…](https://stellar.expert/explorer/public/tx/d8d98a958538a4183878f65eaf0863650eec9b232db714870cceb466aca9a840) |
| Save 5 USDC in the DeFindex vault, supplied to Blend | app | [23572a98…](https://stellar.expert/explorer/public/tx/23572a98345f5973a144cd40422c22f815ac8d76b89e68e188cbcd8767a858d1) |
| `open_advance`: yield paid today from the contract treasury | app | [ab42eac9…](https://stellar.expert/explorer/public/tx/ab42eac9fbd19885cbe6f7fa47a035531ff794f387fd3f5a171ce0fb4586606c) |
| `repay`: early repayment, every share unlocked | app | [5cfd5592…](https://stellar.expert/explorer/public/tx/5cfd5592482eac2cdb08a077df8b7e40696e1b2c24d284e1aaef98445bf4da80) |
| `settle` by the keeper after **real Blend yield** covered the advance | GitHub Actions | [be77ba1e…](https://stellar.expert/explorer/public/tx/be77ba1e080e77d337c45b351226d535982bafb24be2fb9ef022ff58ec5e0e19) |
| Vault withdrawal pulled out of the Blend pool | CLI | [082bee22…](https://stellar.expert/explorer/public/tx/082bee220cdde1d072b6d7d8792a6e4d1b53ae152433ac31bd7e225824ec45de) |
| Contract deploy · treasury funded | CLI | [1fa79ed9…](https://stellar.expert/explorer/public/tx/1fa79ed90c90bf71063be5fbbdcc5fd30ea398d47d8dee7e3a12ff34cd6e540c) · [633b79df…](https://stellar.expert/explorer/public/tx/633b79df5073010cdc92a1a37766f92602f52169bda0ea2e69916bcf4ea40c8c) |

- **Contract:** `CCZ77VBEZZIRBK3Z7RO4W227764G76ILXKO664R622FOSJTE7BX4CWXH` · **Vault:** Meru
  `CCA2ZJP5BVRXYTQH4FAGHCAUMRYCXVC4CRYC2NXHWMR7TIVX36U7F5HR` · **USDC:** Circle
  `GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN`
- **SEP-1:** [`www.seyf.app/.well-known/stellar.toml`](https://www.seyf.app/.well-known/stellar.toml)
  publishes our SEP-10 signing key, the web-auth endpoint and the list of accounts we control.

> **Try it yourself.** There are two separate lists:
>
> - **The contract's allowlist** has been off since 26 Oct 2026, 05:23 UTC
>   ([aea3eec0…](https://stellar.expert/explorer/public/tx/aea3eec00d6f6ea8346db6908f22df108882f745786250083e22c84eb12a7c8a)),
>   so any account can open an advance. The beta caps stay: 1 USDC per user and 2 USDC in total,
>   because the contract is not audited yet.
> - **The sponsor's list** (`SEYF_BETA_ALLOWLIST` in `src/lib/stellar/sponsor.ts`) decides which
>   accounts get their reserves and fees paid; `*` opens it to everyone. Its value lives in the
>   deployment config, not in the repo. An account with no XLM that the sponsor does not cover
>   cannot sign.

## The app

| Home | Savings (vaults) | Yield advance | Send |
| --- | --- | --- | --- |
| <img src="docs/screenshots/app/01-home.jpg" width="200"/> | <img src="docs/screenshots/app/05-ahorro.jpg" width="200"/> | <img src="docs/screenshots/app/09-adelanto.jpg" width="200"/> | <img src="docs/screenshots/app/04-enviar.jpg" width="200"/> |

The UI is in Mexican Spanish and shows amounts in MXN, because that's who it's for. The English
walkthrough of every screen and of what happens on-chain behind each button is in
[**docs/how-it-works.md**](docs/how-it-works.md).

## Built on (Stellar Composed)

SEYF composes **five** ecosystem pieces instead of rebuilding them, and adds only one contract of
its own: the part that makes us different.

| Piece | Role in SEYF | Ours or reused |
| --- | --- | --- |
| **Soroban: `seyf_advance`** | Escrows vault shares and advances their yield from an in-contract treasury | **Ours** · [spec](docs/contracts.md) |
| **DeFindex** | Tokenized USDC vault (Meru) the user saves in | Reused |
| **Blend** | Lending pool where the vault earns real yield | Reused, through DeFindex |
| **Pollar** | Email login, co-signed embedded wallet, signing dialog | Reused |
| **Circle USDC + SAC** | The saved asset, moved by the contract through its Stellar Asset Contract | Reused |
| **SEP-10 · SEP-1 · fee-bump (CAP-15) · sponsored reserves (CAP-33)** | Session auth, discovery, gasless UX | Stellar primitives |

## Architecture

```
src/app/app            → the product (Next.js 16, React 19): Home · Savings · Advance tabs
src/app/retiro         → focused mainnet flow used during the event (same backend)
src/app/api/auth/sep10 → SEP-10 challenge/token (server signs with seyf-sep10-hot)
src/app/api/vault/*    → build deposit/withdraw XDR for the DeFindex vault; read position
src/app/api/advance/*  → quote, position, build open/repay/settle XDR for seyf_advance
src/app/api/stellar/sponsor/* → sponsored account, USDC trustline, fee-bumped submit (allowlisted ops, capped resourceFee)
src/app/api/db/*       → Supabase metadata, gated by the SEP-10 session
soroban/seyf_advance   → the contract (Rust, soroban-sdk 29, 17 tests)
.github/workflows/keeper.yml → settles covered advances every 10 minutes
```

**Signing flow:** the server builds and simulates the transaction → Pollar shows it and the user
signs → the server wraps it in a fee-bump paid by the sponsor and submits it (Horizon) → final result.

**What Supabase stores.** The chain is the source of truth for balances, the vault and the
advance. Supabase only keeps metadata: the profile (email, name, phone, risk profile), vault names,
the Etherfuse KYC status, the server's rate-limit counters and, for the testnet SPEI ramp, CLABEs
and payout accounts. The table inventory is in [`database/README.md`](database/README.md) (Spanish).

## Run it

```bash
npm install
cp .env.example .env.local      # Pollar key, Stellar network/RPC, contract + vault ids, Supabase (optional)
npm run dev                     # http://localhost:3000/app

cd soroban && cargo test --locked    # 17 contract tests
stellar contract build --locked      # wasm for deploy (Stellar CLI 28.1)
```

Develop on testnet: signing flows are not tested on mainnet. Without Supabase the app falls back
to localStorage. The database schema is in [`database/schema.sql`](database/schema.sql).

## Security and known limits

- `seyf_advance` is **not audited**. Mainnet runs with low caps, a pause switch that never blocks
  `repay` or `settle`, and no upgrade path.
- The vault (Meru) belongs to a third party and can be upgraded by a single key. Next step: our own
  non-upgradable DeFindex vault under a SEYF multisig.
- For the accounts on its list, the sponsor only pays for these operations: creating the account,
  the USDC trustline, USDC payments, and calls to the advance contract, the USDC vault and the
  USDC SAC. The `resourceFee` is capped, and the sponsor routes require a SEP-10 session and a
  rate limit.
- Secrets live only on the server. The admin key lives in the OS secure store and never touches a
  server.

Details: [docs/contracts.md § Known limits](docs/contracts.md#known-limits-of-the-beta).

## What's next (SCF)

Target: the SCF Build Award, **Integration Track**
([details and requirements](docs/hackmeridian-2026.md#2-scf-eligibility)).

| Tranche | Deliverable |
| --- | --- |
| 1 | Our own non-upgradable DeFindex USDC vault (multisig roles), `cargo scout-audit` + STRIDE threat model for `seyf_advance` (prerequisites for the SCF Audit Bank) |
| 2 | MXN on/off-ramp via SPEI (Etherfuse, already integrated on testnet) and tokenized CETES |
| 3 | Raise caps after the audit, public launch in Mexico, on-chain metric: USDC NAV in the vault + advance volume |

## AI disclosure

HackMeridian allows AI-assisted development, and SCF asks for full disclosure. Parts of the code,
the contract tests and this documentation were written with an AI coding assistant (Claude Code),
with the team reviewing them. Every mainnet transaction linked here was signed by the team and
can be checked on stellar.expert.

## Team

Seyfert Labs. Built in Lisbon at HackMeridian 2026 on top of the existing SEYF app. What changed
during the event: [docs/hackmeridian-2026.md](docs/hackmeridian-2026.md#built-during-the-event).

**Earlier version.** Before Stellar, SEYF ran on Arbitrum with MXNB, Privy and Foundry contracts,
with test funds only. That rail no longer operates. The Foundry contracts left the tree in
[#68](https://github.com/Seyfert-Labs/SEYF-P/pull/68) and are still browsable at commit
[`0574001`](https://github.com/Seyfert-Labs/SEYF-P/tree/0574001/contracts). The rest of the EVM code
left the tree in December 2026. The pitch and demo video from that stage (June 2026) are still
browsable at commit [`567873d`](https://github.com/Seyfert-Labs/SEYF-P/tree/567873d/docs); they do
not describe the current product. The plans and texts from that stage, and the plans that were
replaced, are in [docs/historico](docs/historico/README.md) (Spanish).

## License

SEYF's own code (the Next.js app, the scripts and the Soroban contracts `seyf_advance` and
`seyf_boveda` in [`soroban/`](soroban/)) is released under the [MIT License](LICENSE),
© 2026 Seyfert Labs. The contracts are **unaudited** and, like the rest of the code, come without
warranty.

The license covers code only. These keep their own terms
([THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)):

- The SEYF name, logos and brand assets (`public/brand/`, `seyf-brand-kit/`, `public/landing/`):
  all rights reserved by Seyfert Labs.
- Partner logos in `public/partners/`: owned by their respective owners.
- The bundled fonts in `src/app/fonts/` (SIL Open Font License 1.1) and the Supabase agent skills
  in `.agents/skills/` (MIT, © Supabase).
- npm and Cargo dependencies, each under its own license.
