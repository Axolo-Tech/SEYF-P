# Runbook de Respuesta ante Incidentes — SEYF

## Contención inmediata (`pause`)
```bash
stellar contract invoke --id CCZ77VBEZZIRBK3Z7RO4W227764G76ILXKO664R622FOSJTE7BX4CWXH --source-account seyf-admin --network mainnet -- pause
```
- Bloquea nuevos `open_advance` manteniendo operativos `repay` y `settle`.
- **Rotación de llaves:** Keeper (`GAYVVU...TSC3`) en GitHub Secrets; Sponsor (`GDPVVG...HB72`) y SEP-10 (`GCICR4...LQ5E`) en Vercel; Admin (`GA7OIT...V7U`) vía `propose_admin` + `accept_admin`.
