# SEYF documentation

Start with the [README](../README.md) ([español](../README.es.md)). Everything here describes the
product that runs today on Stellar mainnet, except [`historico/`](historico/README.md).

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
| [mainnet-readiness.md](mainnet-readiness.md) | Spanish | Mainnet environment matrix and security checklist |
| [deploy-railway.md](deploy-railway.md) | Spanish | Railway migration, prepared and not executed; production is on Vercel |
| [../database/README.md](../database/README.md) | Spanish | What Supabase stores and how to apply the schema |
| [seyf-context.md](seyf-context.md) | Spanish | The four Stellar checks to run before building (guide for agents) |
| [figma.md](figma.md) | English | How to turn Figma designs into code here: tokens, CSS classes, icons (guide for agents) |

## HackMeridian 2026

| Document | Language | What it covers |
|---|---|---|
| [hackmeridian-2026.md](hackmeridian-2026.md) | English | Scorecard against the judging criteria |
| [historico/hackmeridian-12h.md](historico/hackmeridian-12h.md) | Spanish | The 12-hour plan the scorecard cites as evidence of the event goals |

## Assets and tooling

- [`screenshots/`](screenshots/README.md): the 18 screenshots used by the READMEs and the walkthrough.
- `reels/`: scripts that record short app clips from the demo server (`SEYF_DEMO=1`).

## Historical

[`historico/`](historico/README.md) keeps the documents from the MXNB/Arbitrum stage (June 2026)
and the plans that were replaced. They do not describe the current product.
