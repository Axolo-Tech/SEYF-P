# Modelo de Amenazas STRIDE — SEYF

| Categoría | Vector | Mitigación en SEYF |
| --- | --- | --- |
| **Spoofing** | Suplantación de identidad o direcciones look-alike | `user.require_auth()` on-chain en Soroban; validación `StrKey` (`G...`/`C...`) en APIs; direcciones oficiales en `stellar.toml`. |
| **Tampering** | Deslizamiento o alteración de cotización en adelantos | Parámetro `min_advance` en `open_advance`: revierte atómicamente si el cálculo on-chain es menor. |
| **Repudiation** | Negación de operaciones financieras o administrativas | Eventos inmutables en ledger Stellar (`open_advance`, `repay`, `settle`, `pause`, `propose_admin`). |
| **Info Disclosure** | Fuga de llaves o payloads internos | Admin en `--secure-store` local; Keeper/Sponsor con saldo mínimo en Secrets; errores sanitizados (`AppError`). |
| **Denial of Service** | Agotamiento de tesorería, spam 429 o bloqueo en pausa | Rate limit HTTP 429; topes `per_user_cap` y `global_cap`; **`repay` y `settle` siguen operativos incluso en `pause()`**. |
| **Elevation of Privilege** | Extracción de principal de usuarios o upgrade silencioso | `withdraw_treasury` limitado a saldo libre (`<= free_treasury`); sin entrypoint `upgrade`; `propose_admin` + `accept_admin` en dos pasos. |
