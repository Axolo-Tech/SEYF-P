# Plan de Monitoreo y Alertas — SEYF

- **MON-01 (Crítica):** Evento `pause` o `propose_admin` en `CCZ77VBEZZIRBK3Z7RO4W227764G76ILXKO664R622FOSJTE7BX4CWXH` fuera de ventana -> verificar firmante Admin.
- **MON-02 (Alta):** Cambio de estrategia en bóveda Meru (`CCA2ZJP5BVRXYTQH4FAGHCAUMRYCXVC4CRYC2NXHWMR7TIVX36U7F5HR`) o `V_now < V_open` -> ejecutar `pause()`.
- **MON-03 (Media):** >2 fallos seguidos en `.github/workflows/keeper.yml` o saldo XLM de `GAYVVUKEUZQ76FYKORZNQL2S3HU56VSFSBE4KTPJXCLASB3XELHXTSC3` < 2 XLM.
- **MON-04 (Media):** Saldo XLM de Fee Sponsor `GDPVVG4AWVXDS6WBS4PEBGH7UVJKFJUKC26UVBCG7LYIYIM3S6EQHB72` < 5 XLM.
- **MON-05 (Baja):** Picos de HTTP `429`/`5xx` en `/api/vault/build`, `/api/advance/build` o `/api/stellar/sponsor/*`.
