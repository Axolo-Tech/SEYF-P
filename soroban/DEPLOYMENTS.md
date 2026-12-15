# Despliegues de `seyf_advance`

## Modelo

El contrato es un escrow: custodia las acciones del vault de DeFindex del
usuario, que siguen rindiendo, y le adelanta en USDC el rendimiento de un plazo.
El USDC sale de la **tesorería del contrato** (su propio saldo de USDC), nunca
del vault ni del capital del usuario. Cualquiera fondea con `fund_treasury`; solo
el admin retira con `withdraw_treasury`, y solo del saldo libre. Las acciones
quedan bloqueadas **hasta que su rendimiento cubre el adelanto**
(`V_now >= V_open + A`). Entonces `settle`, que cualquiera puede llamar, retira
del vault exactamente ese rendimiento hacia la tesorería y devuelve al usuario su
principal completo. El usuario puede salir antes con `repay`, también en pausa.

## Mainnet (26 de octubre de 2026): beta con topes bajos

Contrato: **`CCZ77VBEZZIRBK3Z7RO4W227764G76ILXKO664R622FOSJTE7BX4CWXH`**, con el
mismo wasm que testnet (`64ae06cb3e50eb304b2eb8b7dc2be9f9271432b04d77b0f2a9eeded899e9bdfa`).
Se comparó sección por sección con el que compiló CI (`contracts.yml`), y solo
cambian metadatos de compilación. Se usó Stellar CLI 28.1.0.

| Rol | Cuenta |
| --- | --- |
| Admin (`seyf-admin`) | `GA7OITMN2PC55EPIMQL5SWX6ZGT55HEHJEIC7FDAHCZWCPLFZZ5N6V7U` |
| Keeper (`seyf-keeper-hot`, solo paga `settle`) | `GAYVVUKEUZQ76FYKORZNQL2S3HU56VSFSBE4KTPJXCLASB3XELHXTSC3` |
| Sponsor de reservas y comisiones (`seyf-sponsor-hot`) | `GDPVVG4AWVXDS6WBS4PEBGH7UVJKFJUKC26UVBCG7LYIYIM3S6EQHB72` |
| Firma de challenges SEP-10 (`seyf-sep10-hot`, sin fondos) | `GCICR4ID7D6MSU4N7ZST3U7YCSRO6YCDOUKWAYZHHR6JD4BWKC46LQ5E` |

Las llaves se guardan de dos maneras distintas y ninguna está en el repo:

- **Admin:** en el almacén seguro del sistema operativo (`stellar keys
  generate --secure-store`). No se puede exportar y nunca va a un servidor.
- **Keeper, sponsor y SEP-10:** son llaves *calientes* que viven en GitHub
  Actions o en Vercel, así que tienen que poder exportarse. Por eso llevan el
  saldo mínimo.

Primero el keeper y el sponsor se crearon en el almacén seguro: `GCMD53GF…` y
`GCEXGM4C…`. No se podían exportar, así que se fusionaron de vuelta al admin. Hay cuentas *look-alike* que imitan
estas direcciones (mismo inicio y mismo final) y que mandaron transacciones de
polvo para envenenar el historial. **Nunca copies una dirección desde el historial
de transacciones**: usa solo esta tabla.

- **Vault:** Meru, DeFindex USDC, `CCA2ZJP5BVRXYTQH4FAGHCAUMRYCXVC4CRYC2NXHWMR7TIVX36U7F5HR`.
  Su estrategia activa es "USDC Autocompound Blend Fixed" (`CDB2WMKQQNVZMEBY7Q7GZ5C7E7IAFSNMZ7GGVD6WKTCEWK7XOIAVZSAP`),
  sobre el pool Blend Fixed `CAJJZSGMMM3PD7N33TAPHGBUGTB43OC73HVIK2L2G6BNGGGYOSSYBXBD`.
- **Activo:** USDC de Circle (`GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN`),
  SAC `CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75`.
- **Parámetros:** `apy_bps` 50, `max_advance_bps` 500, plazo de 1 a 30 días,
  tope de 1 USDC por usuario y 2 USDC en total. La lista de usuarios se
  desactivó el 26 de octubre a las 05:23 UTC para que los mentores prueben con
  sus propias cuentas; los topes siguen.
  - `apy_bps` queda muy por debajo del ~5 % neto medido en Meru. Así el
    rendimiento real cubre el adelanto mucho antes de que termine el plazo.

### Ciclo en mainnet

| Paso | Resultado | Transacción | Comisión (XLM) |
| --- | --- | --- | --- |
| Trustline de USDC del admin | — | [0b29c9f6…](https://stellar.expert/explorer/public/tx/0b29c9f68a3b72c29f0a8aa52ca44e4c69ed550c1d8c24ad4eccf5179f781329) | 0.00001 |
| Crear la cuenta del keeper (2 XLM) | — | [a34ebafb…](https://stellar.expert/explorer/public/tx/a34ebafbae0a4dcb6da98a1bc7d72b3168644132cc0deeed3910c1a7bdf929a6) | 0.00001 |
| Crear la cuenta del sponsor (6 XLM) | — | [267ce58c…](https://stellar.expert/explorer/public/tx/267ce58c4c83910749b378c41bd3428b707452b6e82e7ec0b183fe6cfdf5d959) | 0.00001 |
| Fusionar keeper y sponsor viejos con el admin | — | [e9b5f7c3…](https://stellar.expert/explorer/public/tx/e9b5f7c3c01253ca8dc1b51b24acdb37939588aabf70606c3a20d6070e99d52a), [313672cf…](https://stellar.expert/explorer/public/tx/313672cf3d8c71e731182056813d3509e14af246445ef1e3d16c1ed5a6e0936a) | 0.00001 c/u |
| Subir el wasm | — | [0170a085…](https://stellar.expert/explorer/public/tx/0170a085269d803862140bfe99616ee09d49f2d4e653dc69d4e5b07711b59655) | 22.36 |
| Desplegar con constructor | lectura verificada de admin, vault, activo y parámetros | [1fa79ed9…](https://stellar.expert/explorer/public/tx/1fa79ed90c90bf71063be5fbbdcc5fd30ea398d47d8dee7e3a12ff34cd6e540c) | 0.11 |
| `fund_treasury` (2 USDC) | `treasury()` = 20 000 000 | [633b79df…](https://stellar.expert/explorer/public/tx/633b79df5073010cdc92a1a37766f92602f52169bda0ea2e69916bcf4ea40c8c) | 0.038 |
| `set_allowed(admin, true)` | — | [776a7fbf…](https://stellar.expert/explorer/public/tx/776a7fbffd08298051c582ad87c484b9f7b7020b35ab9deb71af1a08ef1c1241) | 0.023 |
| Depósito en Meru (5 USDC) | 46 064 942 acciones; el vault invierte en Blend (evento `supply` del pool) | [fa4cc2eb…](https://stellar.expert/explorer/public/tx/fa4cc2eb5d4f5c0c2198a2ee3d53e8ebc9dc7860381d4523b9bce307d06961bb) | 0.028 |
| Retiro de Meru (9 213 000 acciones) | 1.0000014 USDC. Salió del pool de Blend porque el vault no tenía saldo ocioso | [082bee22…](https://stellar.expert/explorer/public/tx/082bee220cdde1d072b6d7d8792a6e4d1b53ae152433ac31bd7e225824ec45de) | 0.0027 |
| `open_advance` a 1 día (36 851 942 acciones) | `V_open` = 39 999 998; adelanto de 547 desde la tesorería; `treasury()` = 19 999 453 | [de3d6629…](https://stellar.expert/explorer/public/tx/de3d6629638af6aea2e96784bfb135073c7b60022d3de47d2e990b0b8e7720dc) | 0.081 |
| `settle` por el keeper (GitHub Actions, `seyf-keeper-hot`), 2026-10-26 04:22 UTC | el rendimiento real de Blend llevó `V` a 40 000 626 (≥ 40 000 545); posición cerrada y `treasury()` = 20 000 000 (19 999 453 + 547) | [be77ba1e…](https://stellar.expert/explorer/public/tx/be77ba1e080e77d337c45b351226d535982bafb24be2fb9ef022ff58ec5e0e19) | 0.0033 |

| `set_allowed(GAG2HATH…, true)` | — | [d8ee1073…](https://stellar.expert/explorer/public/tx/d8ee10735237f11e50e63c52cb45c96ba385b27782c2f619f1d37d31d749d8ea) | 0.023 |
| `set_params` con `allowlist_on` = `false` | mismos topes; cualquier cuenta puede pedir adelanto | [aea3eec0…](https://stellar.expert/explorer/public/tx/aea3eec00d6f6ea8346db6908f22df108882f745786250083e22c84eb12a7c8a) | 0.0005 |

### Ciclo desde la app (www.seyf.app/app, wallet Pollar)

Usuario: `GAG2HATHWNXEQEOHUNBDHPBI5P2E6QF2XTCV6ECKIWBJLYJIDGQSGRK2`, wallet de
Pollar cosignada (Turnkey 2 de 2) y creada al iniciar sesión con correo. El
usuario firmó cada paso en el diálogo de Pollar. El sponsor pagó la comisión con
fee-bump, así que la cuenta del usuario sigue con 0 XLM.

| Paso | Resultado | Transacción | Comisión (XLM) |
| --- | --- | --- | --- |
| Habilitar USDC | trustline patrocinada por `seyf-sponsor-hot` | [d8d98a95…](https://stellar.expert/explorer/public/tx/d8d98a958538a4183878f65eaf0863650eec9b232db714870cceb466aca9a840) | 0.00004 |
| Admin envía 5 USDC al usuario (CLI) | — | [04b40786…](https://stellar.expert/explorer/public/tx/04b40786818702730c9282cd8779e087009af6c2f4a1d279d7127f00d2511520) | 0.0007 |
| Abonar 5 USDC a Meru | 46 063 753 acciones; el vault invierte en el pool de Blend | [23572a98…](https://stellar.expert/explorer/public/tx/23572a98345f5973a144cd40422c22f815ac8d76b89e68e188cbcd8767a858d1) | 0.028 |
| Pedir adelanto (`open_advance`) | 20 547 (0.0020547 USDC) de la tesorería al usuario | [ab42eac9…](https://stellar.expert/explorer/public/tx/ab42eac9fbd19885cbe6f7fa47a035531ff794f387fd3f5a171ce0fb4586606c) | 0.057 |
| Repagar (`repay`) | 20 547 de vuelta a la tesorería; posición cerrada, acciones liberadas y `treasury()` = 20 000 000 | [5cfd5592…](https://stellar.expert/explorer/public/tx/5cfd5592482eac2cdb08a077df8b7e40696e1b2c24d284e1aaef98445bf4da80) | 0.0015 |

Al cerrar (06:24 UTC) la posición en Meru valía 50 000 093, ya por encima de los
50 000 004 del abono: rendimiento real de Blend.

Subir el wasm costó 22.36 XLM, que es casi todo el costo. Cada operación del
contrato cuesta de 0.02 a 0.11 XLM. La CLI necesita `--inclusion-fee 10000`
cuando la tarifa de inclusión de Soroban sube (estaba en 200 stroops).

### Keeper

Se ejecuta con `.github/workflows/keeper.yml` cada 10 minutos desde `meridian`.

- Variables del repo:
  - `NEXT_PUBLIC_STELLAR_NETWORK=mainnet`
  - `NEXT_PUBLIC_STELLAR_ADVANCE_CONTRACT=CCZ77VBE…`
  - `KEEPER_START_LEDGER=65138547`, el ledger del primer `open_advance`.
- Secreto: `KEEPER_SECRET`.

La primera corrida en dry-run encontró el adelanto y respondió `YieldNotCovered`,
lo que es correcto mientras el rendimiento no lo cubra.
Cuando el rendimiento cubrió el adelanto, una corrida manual (`dry_run=false`,
[run 40268641108](https://github.com/Seyfert-Labs/SEYF-P/actions/runs/40268641108))
liquidó la posición con `settle` (hash arriba). El cron programado no se había
disparado solo; el despacho manual es el respaldo.

### Actividad en la landing

La sección "En vivo en Stellar" de www.seyf.app muestra cuántos adelantos se han
abierto, en cuántas cuentas y cuánto ahorro los respaldó (el valor de las
acciones bloqueadas al abrir). **No es TVL**: el vault Meru es de un tercero. Se
excluye a la cuenta admin del contrato, porque sus adelantos son pruebas por CLI.

El RPC guarda solo unos 7 días de eventos, así que el acumulado es un corte
verificable, [`src/lib/advance/activity-checkpoint.json`](../src/lib/advance/activity-checkpoint.json),
más los eventos `advance_opened` posteriores. El primer corte va del despliegue
(ledger 65138478) al ledger 65156352: 4 adelantos, 2 cuentas y 9.0000598 USDC.

**Hay que actualizar el corte al menos una vez por semana**, antes de que su
ledger salga de la ventana del RPC. Si sale, la landing sigue mostrando los
datos del corte con su fecha, pero deja de sumar los nuevos.

```bash
NEXT_PUBLIC_STELLAR_NETWORK=mainnet \
NEXT_PUBLIC_STELLAR_ADVANCE_CONTRACT=CCZ77VBEZZIRBK3Z7RO4W227764G76ILXKO664R622FOSJTE7BX4CWXH \
node scripts/advance-checkpoint.mjs   # luego commit del JSON
```

### Riesgos del vault elegido

Ver la sección **Riesgos de la beta en mainnet** del [README en español](../README.es.md#riesgos-de-la-beta-en-mainnet) y [docs/contracts.md](../docs/contracts.md#known-limits-of-the-beta).

## Testnet (25 de octubre de 2026): tesorería dentro del contrato

Vault: DeFindex USDC de testnet `CBMVK2JK6NTOT2O4HNQAIQFJY232BHKGLIMXDVQVHIIZKDACXDFZDWHN`
(estrategia "USDC Blend Strategy"). Activo: USDC de Blend testnet, SAC
`CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU`.

Contrato vigente: **`CASAU3YCJQYXAVKNUTSHTH5F2DJVES7BM3QOVN4RD2NVAVLD2DRUM7ZI`**
(wasm `64ae06cb3e50eb304b2eb8b7dc2be9f9271432b04d77b0f2a9eeded899e9bdfa`, Stellar
CLI 28.1.0). Admin: `seyf-tn-admin` (`GDCSGJSN7KOXKX3FNH7A6IFHPMHZOOTRIKTS2YQ2XKJW3L3UT46H3C4R`).
Parámetros: `apy_bps` 800, `max_advance_bps` 500, plazo 1–365 días, tope 10 USDC
por usuario y 100 USDC en total, lista de usuarios activa.

### Ciclo verificado contra el vault real

Usuario: `seyf-tn-user2` (`GAENUW4LPKMBV7O3B35VZNA4L3IUCMSTG75NSMTL4GIU22HQQWRRT6UN`),
con 199 912 350 acciones del vault.

| Paso | Resultado | Transacción |
| --- | --- | --- |
| Subir wasm | — | [7f13a341…](https://stellar.expert/explorer/testnet/tx/7f13a341c9b495b6c1ed431170012447699908b008b6d67f43513a9cb0cd8b41) |
| Desplegar con constructor | costó ~5.6 XLM en total con la subida | [50316422…](https://stellar.expert/explorer/testnet/tx/50316422da7f0a675b74196f5dfc99cdd150e9bccb35b27afe95586636d60a2f) |
| `set_allowed(user2, true)` | — | [883f9f8a…](https://stellar.expert/explorer/testnet/tx/883f9f8a10f42f5ec2fc06c3e340792d21bcc6a2b3f44cc8f5b98911ec02b2c5) |
| `fund_treasury` (admin, 10 USDC) | `treasury()` = 100 000 000 | [0d24aaf9…](https://stellar.expert/explorer/testnet/tx/0d24aaf957cb8ebaffa061e6ce38ceceb6d82536d18229c2d2d3138dbd5c2e79) |
| `open_advance` a 30 días | adelanto 1 314 839 (0.1314839 USDC) desde la tesorería; `treasury()` = 98 685 161 | [439919ce…](https://stellar.expert/explorer/testnet/tx/439919ce77d2df224e495faebc2709a677278442bafd4a2c415237d15a2e5158) |
| `pause` | — | [7b9a80da…](https://stellar.expert/explorer/testnet/tx/7b9a80da7652864c4b5092554aae93008d9d1c06fb95a82aaa231f20404e1123) |
| `repay` **en pausa** | devuelve todas las acciones; `treasury()` = 100 000 000, `outstanding` = 0 | [4fc864b4…](https://stellar.expert/explorer/testnet/tx/4fc864b4d80ecdb7594959e95e7382424809c1a8472ad08696703a4eda5c0c78) |
| `unpause` | — | [5571ab7f…](https://stellar.expert/explorer/testnet/tx/5571ab7fcadee43b75e19be3900841f2d07ac0f964594f9637c49478073b352c) |
| `open_advance` a 1 día | adelanto 43 827; `unlock_status` = (199 965 185, 200 009 012) | [90672238…](https://stellar.expert/explorer/testnet/tx/906722388db120f6171785c936ff9eb69a6c83d4f9789d4a8e461188e147d763) |
| `settle` sin rendimiento | rechazado con `YieldNotCovered` (#5) | simulación |
| Rendimiento simulado: 0.4 USDC donados al vault | valor de la posición 199 985 207 (aún no cubre) | [f9d735c4…](https://stellar.expert/explorer/testnet/tx/f9d735c47fef6b8bdeda89c7b87be2d8704a33c69da1685a41fb7dda5e11252a) |
| Rendimiento simulado: 0.6 USDC más | valor de la posición 200 015 240 ≥ 200 009 012 | [bec8c170…](https://stellar.expert/explorer/testnet/tx/bec8c170d2d4d92955c0311a327d267cc6af5ed7c4fbef81ef31d4a202ac5a32) |
| `settle` (firmado por `seyf-tn-user1`, un tercero) | retira 43 805 acciones = 43 827 a la tesorería (exactamente A); devuelve 199 868 545 acciones, que valen 199 971 412 (más que el principal de 199 965 185); `treasury()` = 100 000 000 | [fde0b2c9…](https://stellar.expert/explorer/testnet/tx/fde0b2c9503541437f276b1153c625b95d873d981327a7ac61ae2ac39828763f) |
| `withdraw_treasury` de 10.0000001 USDC | rechazado con `InsufficientTreasury` (#11) | simulación |
| `withdraw_treasury` (admin, 1 USDC) | evento `TreasuryWithdrawn`; `treasury()` = 90 000 000 | [4a035f32…](https://stellar.expert/explorer/testnet/tx/4a035f32cf05594b8e490e4d9680ff08135be6ed02ec1a71729fabdb40c2739e) |

Al cerrar: `outstanding` = 0, sin posiciones, el contrato sin acciones del vault
y 9 USDC en la tesorería.

### Límites de esta prueba

- El vault de testnet tiene todo el saldo ocioso (`invested_amount` = 0), así que
  no genera rendimiento y `withdraw` no tuvo que sacar fondos de Blend. El
  rendimiento se simuló donando USDC al vault (sube el valor de todas sus
  acciones). El rendimiento real y el retiro desde Blend se validan en mainnet.
- Las comisiones en testnet no son representativas: su estado vivo de Soroban
  (4.07 GB) rebasa el objetivo de la red (4.0 GB) y la renta se dispara (un
  despliegue anterior costó ~5 000 XLM; el de este contrato, ~5.6 XLM). Mainnet está en
  1.67 GB de 3.0 GB, con los mismos parámetros de comisión.

### Versiones anteriores (reemplazadas)

Modelo con cuenta de liquidez aparte (allowance de USDC hacia el contrato):
`CDG5V5GRD7KYJBREQXRVDEUSJCGCUZSI3EXD5ZHF2WDM7WKZLU5I75XB`, liquidez
`GDCSGJSN7KOXKX3FNH7A6IFHPMHZOOTRIKTS2YQ2XKJW3L3UT46H3C4R`. Ahí se verificaron
`open_advance` → `settle` ([d60985c8…](https://stellar.expert/explorer/testnet/tx/d60985c8407fe4127f0fc6031776b4c243824fe946320008c0bf7a9f9bb5c37a))
y `open_advance` → `repay` ([7ddd35ec…](https://stellar.expert/explorer/testnet/tx/7ddd35eca428f83bc94d49a4a93fcad5ea98eb1d8289f2085c5d81da45c27b02)).

Primer modelo, con desbloqueo por fecha y tesorería dentro del contrato:
`CCLC3HRPL2GYXTGOFFNKITQGPYLZXQG4TO7OV6M533PGXZ3ZQBOGEGTZ` (normal) y
`CABH4NNGEVFHEJLASJRSULT3YYRK3FYPZDZKTMZMSWPF3JEYQWYALS2Q` (día = 60 s). En el
segundo se verificó `open_advance` → `settle` → `repay` contra el mismo vault
([settle 04962da3…](https://stellar.expert/explorer/testnet/tx/04962da3371adfe529e265e5c5ea9f8f3ff8ab9c109cb62b53a8de46363282ae)).
En el primero queda abierta una posición de prueba de `seyf-tn-user1` que vence
el 26 de octubre a las 13:52 UTC.

## Vault DeFindex propio (testnet, 14 de diciembre de 2026): ensayo

Ensayo del vault que reemplazará a Meru. Se crea invocando la factory directo, sin
el API de DeFindex, con `bash scripts/vault-testnet.sh` (o `ADVANCE=0` para solo el vault). Usó **llaves desechables**:
ninguna cuenta de esta sección se usará en mainnet. El reset de testnet previsto para
el 16 de diciembre borra este estado y puede dejar sin efecto los enlaces.

| Pieza (testnet) | Dirección |
| --- | --- |
| Vault | `CCZRM4TGIIOIECU75VYKRR65EMVV2OHXBD3DYURH6QS4QUCNIS6XOR5D` |
| Factory de DeFindex | `CDSCWE4GLNBYYTES2OCYDFQA2LLY4RBIAX6ZI32VSUXD7GO6HRPO4A32` |
| Estrategia "USDC Blend Strategy" | `CALLOM5I7XLQPPOPQMYAHUWW4N7O3JKT42KQ4ASEEVBXDJQNJOALFSUY` |
| Router de Soroswap | `CCJUD55AG6W5HAI5LRVNKAE5WDP5XGZBUDS5WNTIVDU7O264UZZE7BRD` |
| Manager (multifirma 3 de 3, llave maestra en 0) | `GAUBKRWYAIUUP4XADK4TIAGGYNDD32GRGXIQLMN7CSZNCPBOLE7PUU2R` |

Factory y estrategia salen de `public/testnet.contracts.json` de `paltalabs/defindex`;
el router, del archivo equivalente de `soroswap/core`.

Configuración: `upgradable = false`, `vault_fee` 0, símbolo `SEYFUSDC`. La factory
antepone "DeFindex-Vault-" al nombre, que queda "DeFindex-Vault-SEYF USDC".
`get_fees` devuelve `[0, 2000]`: la segunda cifra es la comisión de DeFindex en
puntos base (20 %). Falta leerla en mainnet.

| Paso | Resultado | Transacción |
| --- | --- | --- |
| Crear el vault | roles, nombre y símbolo leídos del contrato | [298fdc78…](https://stellar.expert/explorer/testnet/tx/298fdc78183b62377cefbb5d7b50cd0d7ad7b535ce86772236a948e9caaa36da) |
| `set_emergency_manager` con 2 de 3 firmas | rechazado con `TxBadAuth` | no entra a la red |
| `set_emergency_manager` con 3 de 3 firmas | el rol cambió | [419ae9d7…](https://stellar.expert/explorer/testnet/tx/419ae9d767e7df1a4095a9976765f11dfc2308b47235617237be62c363b2b46e) |
| `upgrade` como Manager | rechazado con `NotUpgradable` (#126) | simulación |
| `deposit` de 1 USDC sin invertir | 1 USDC ocioso | [2b80e0cc…](https://stellar.expert/explorer/testnet/tx/2b80e0cc98c6046a298a25d66b5d92f00395806d6ff76a79a323107c9c7f8c45) |
| `rebalance` con `Invest` de 0.5 USDC | 4 999 998 invertido en Blend y 5 000 001 ocioso | [5ce08330…](https://stellar.expert/explorer/testnet/tx/5ce083307ed18bc500dfa61caf537dcff989e9b95d59628cd1f5f71c5e82711a) |
| `withdraw` de 0.8 USDC | entregó 8 000 000; lo que faltaba salió de Blend | [61446e89…](https://stellar.expert/explorer/testnet/tx/61446e8996d8dbcf22eb4fc0ffec14fdcf523218afc844cbc896514ccf75bf9d) |
| `deposit` de 0.5 USDC con `invest = true` | 6 999 999 invertido y 0 ocioso | [fd6cc0d7…](https://stellar.expert/explorer/testnet/tx/fd6cc0d76797a6d5d2a6839e0aafc10e122a217afe8dcba649f71122674878b5) |
| `rescue` sin el rol | rechazado (#130) | simulación |
| `rescue` con la llave de emergencia | todo volvió al vault y la estrategia quedó pausada | [ca0cbef4…](https://stellar.expert/explorer/testnet/tx/ca0cbef4f5e77bc0f2d48f67c44f82fda3d511f6ca83e70056cc437bea8e42fd) |
| `withdraw` con la estrategia pausada | entregó 999 999 | [a4a4f881…](https://stellar.expert/explorer/testnet/tx/a4a4f881de8866268a0d85ad38ab643d4add34c3fd952fcc082c1bfd41558c29) |

**Margen de cómputo:** en una corrida previa el `rescue` falló con
`ResourceLimitExceeded` por 196 instrucciones de 7.9 millones
([b048e15e…](https://stellar.expert/explorer/testnet/tx/b048e15e55a05fe7cfc0ab45683b54574fbb7d6d2e732009e830d4fc682af5c6)): la simulación
no deja margen. El script ahora usa `--instruction-leeway 2000000`, y el
procedimiento de emergencia de mainnet debe hacer lo mismo.

Esa corrida usó montos del doble de los actuales: el script se redujo a 0.6 USDC
porque el DEX de testnet tiene poca liquidez.

### `seyf_advance` contra el vault propio (testnet, 14 de diciembre de 2026)

La misma corrida del script sigue con la reactivación de la estrategia y con
`seyf_advance`. El workflow `.github/workflows/testnet-cycle.yml` la repite en CI.

| Pieza (testnet) | Dirección |
| --- | --- |
| Vault | `CCXGV4FVF6F64VZPCGKGIYCK2XD2CAK6A6LGCDXSN5NIW6N56KK2PURY` |
| `seyf_advance` | `CAIEYSYDFBBGGIRWC6FJMVQCSNZRCXQKIHW67Z56OM6FTWTHLLHU2GQM` |

El wasm se compiló con Stellar CLI 30.0.1 (sha256 `05f3a57f…`). Es el mismo
código que mainnet, pero el hash no coincide con `64ae06cb…`, que se compiló con
la 28.1.0. Parámetros: `apy_bps` 800, `max_advance_bps` 500, plazo de 1 a 365 días,
tope de 10 USDC por usuario y de 100 USDC en total, lista de usuarios activa.

| Paso | Resultado | Transacción |
| --- | --- | --- |
| `unpause_strategy` (Manager, 3 de 3) | estrategia activa | [a42729d5…](https://stellar.expert/explorer/testnet/tx/a42729d5f2e9564f50ae8a55b163be8283d1bc6e4bef3eb7dd367f9ae03bc1a7) |
| `open_advance` sin estar en la lista | rechazado con `NotAllowed` (#2) | simulación |
| `set_allowed` | — | [7e3d830d…](https://stellar.expert/explorer/testnet/tx/7e3d830d7b00227a9769e7bd30bfc87d35fec180cde6bce20fccaaa456255f2f) |
| `fund_treasury` (0.02 USDC) | `treasury()` = 200 000 | [f7fb3cd6…](https://stellar.expert/explorer/testnet/tx/f7fb3cd6ead61b5ab15049ecfda48fcb877a23247578d7662a59a5c5089ef8fb) |
| `rebalance`: todo lo ocioso a Blend | — | [2d2f01a6…](https://stellar.expert/explorer/testnet/tx/2d2f01a6ab7707e41995f5ef8a54cd43a176321e0da72052aa6b2c045086309b) |
| `open_advance` a 30 días | `quote` = (1 499 499, 9 859); adelanto de 9 859; `treasury()` = 190 141 | [92ca20ff…](https://stellar.expert/explorer/testnet/tx/92ca20ff8bc9802713f0fea9bcce6eb1234998267bf26e6e369d3d73a8de0d1a) |
| `settle` sin rendimiento | rechazado con `YieldNotCovered` (#5) | simulación |
| `pause` | — | [5f444ba0…](https://stellar.expert/explorer/testnet/tx/5f444ba08ad0c1eb0881ec050be593c0bb9d5d011be98f30484f6c223fd9f11e) |
| `open_advance` en pausa | rechazado con `Paused` (#1) | simulación |
| `repay` en pausa | `outstanding` = 0; el usuario recupera todas sus acciones | [8f35e1dd…](https://stellar.expert/explorer/testnet/tx/8f35e1ddcc99f81100501644d8c28b3c27963d3f4d5e9e8cdd18c188c46e783c) |
| `unpause` | — | [036c9c97…](https://stellar.expert/explorer/testnet/tx/036c9c97b5bf166e42c1d38287921e0b943261caab195499ccb4d24e1c3786bc) |
| `open_advance` otra vez | adelanto de 9 859 | [24f63efa…](https://stellar.expert/explorer/testnet/tx/24f63efac5ddc00635fb8870ce6dab3554c3446d3be366c9a775d00cba86ae2a) |
| Rendimiento simulado: 0.02 USDC donados al vault | — | [aeed818c…](https://stellar.expert/explorer/testnet/tx/aeed818ccd5e61377e9bde9467c1033eabf02cba229f8c7aea94cc483d57bd6a) |
| `rebalance`: lo donado también a Blend | sin saldo ocioso: `settle` tiene que sacar de Blend | [71447441…](https://stellar.expert/explorer/testnet/tx/71447441f01148f7245b361ce4b44c3cda57d820dade22749c459956467f51f5) |
| `settle` (firmado por un tercero) | `unlock_status` = (1 599 466, 1 509 358); posición cerrada, `outstanding` = 0, `treasury()` = 200 000 | [3d721c23…](https://stellar.expert/explorer/testnet/tx/3d721c235fa60cdcaf0b3c256b079df0b199a6059050302934de7097e60dff2c) |
| `withdraw_treasury` (admin, 0.02 USDC) | — | [04114c0d…](https://stellar.expert/explorer/testnet/tx/04114c0dc4f857275bc59910a4f3ae966fc0273f7b66e6f7a665e6da3e211479) |

**Sin probar:** rendimiento real acumulado durante días (aquí se simuló con una
donación) y el caso en que el rendimiento nunca cubre el adelanto más allá de
`YieldNotCovered`. Nada de esta sección se ha desplegado en mainnet.

## Bóveda Ship It (`seyf_boveda`, testnet) — reto exprés 2026-11-26

Contrato de reto, **solo testnet**: guarda 5555 XLM y los entrega completos a
quien llame `claim(to, code)` con el código «Ship It» (el contrato guarda solo
el SHA-256 `7121f6ba…99e66e`). Pantalla pública: `/boveda` (Freighter en Testnet).

| Dato | Valor |
|---|---|
| Contrato | `CC4IIPUIBFRGNLWM5XGPJP4OQWBFR5MUGALOFWXHBKPL357HMK5AIIJ2` ([stellar.expert](https://stellar.expert/explorer/testnet/contract/CC4IIPUIBFRGNLWM5XGPJP4OQWBFR5MUGALOFWXHBKPL357HMK5AIIJ2)) |
| Token | SAC de XLM nativo `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC` |
| Admin (`withdraw`) | `GCXIDWJ7UYKT5OL55MFMXVLBDLT6Y5FEZOBUCK5LJODQ64HRX6O4XUPK` (alias local `seyf-boveda-tn`) |
| Deploy | [b16a04de…](https://stellar.expert/explorer/testnet/tx/b16a04de67683afb76bcebc80f978d29330ee3e31a33d4b177d4c7aa6bcaa6b5) (12:3x CST) |
| Prueba de reclamo | [b86fd20f…](https://stellar.expert/explorer/testnet/tx/b86fd20f51eaf4f2065a969530166c2e01612ab21fa74937fcf5402515329a53): cuenta desechable recibió 5555 XLM; luego se volvió a fondear con 5555 desde `GBJGGPEE…7ONY` (`seyf-boveda-tn2`) |
