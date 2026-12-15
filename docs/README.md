# SEYF documentation

Start with the [README](../README.md) ([español](../README.es.md)). Everything here describes the
product that runs today on Stellar mainnet.

## Reviewing SEYF

Read in this order:

1. [README](../README.md): what SEYF does, mainnet proof and status.
2. [How it works](how-it-works.md): each app screen and what happens on Stellar behind each button.
3. [Contract spec](contracts.md): `seyf_advance` interface, rules, formulas and known limits.
4. [Deployments and hashes](../soroban/DEPLOYMENTS.md) (Spanish): contract, accounts, parameters
   and the mainnet transactions behind each claim. The only valid source for `G…`/`C…` addresses.

## Reference

| Document | Language | What it covers |
|---|---|---|
| [mainnet.md](mainnet.md) | Spanish | Which screen and which route send each contract invocation |
| [stellar-ecosystem.md](stellar-ecosystem.md) | Spanish | The Stellar building blocks SEYF uses and why |
| [architecture.md](architecture.md) | Spanish | Web, Seyf-API and Android: what lives where, wallet, signing and keys (Dec 2026) |
| [deploy-railway.md](deploy-railway.md) | Spanish | Railway migration, prepared and not executed; production is on Vercel |
| [../database/README.md](../database/README.md) | Spanish | What Supabase stores and how to apply the schema |
| [seyf-context.md](seyf-context.md) | Spanish | The four Stellar checks to run before building (guide for agents) |

## HackMeridian 2026

| Document | Language | What it covers |
|---|---|---|
| [hackmeridian-2026.md](hackmeridian-2026.md) | English | Scorecard against the judging criteria |
| [hackmeridian-12h.md](https://github.com/Seyfert-Labs/SEYF-P/blob/9ce4fdf/docs/historico/hackmeridian-12h.md) (commit `9ce4fdf`) | Spanish | The 12-hour plan the scorecard cites as evidence of the event goals |

## Historical

The documents from the MXNB/Arbitrum stage (June 2026) and the plans that were replaced left the
tree in December 2026. They are still at commit [`9ce4fdf`](https://github.com/Seyfert-Labs/SEYF-P/tree/9ce4fdf/docs/historico) and do not describe the
current product.
