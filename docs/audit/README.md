# SEYF — Auditoría y Seguridad (D1)

Evidencias técnicas de seguridad para **SEYF** sobre **Stellar / Soroban** con **Crossmint Smart Wallets (`C...`)**, bóvedas **DeFindex** y **`seyf_advance`** (`CCZ77VBEZZIRBK3Z7RO4W227764G76ILXKO664R622FOSJTE7BX4CWXH`).

- [`data-flow.md`](./data-flow.md) — Flujo SEP-10, Smart Wallets `C...`, `contractCall` Soroban y custodia.
- [`threat-model-stride.md`](./threat-model-stride.md) — Análisis STRIDE e invariantes on-chain de `seyf_advance`.
- [`monitoring-plan.md`](./monitoring-plan.md) — Telemetría, umbrales de alerta de tesorería, keeper y endpoints.
- [`incident-runbook.md`](./incident-runbook.md) — Contención inmediata (`pause()`), rotación de llaves y recuperación.
- CI estático: [`.github/workflows/contracts.yml`](../../.github/workflows/contracts.yml) con `cargo scout-audit`.
