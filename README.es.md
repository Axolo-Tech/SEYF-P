<div align="center">

<img src="docs/screenshots/landing/hero.jpg" alt="Landing de SEYF" width="820" />

# SEYF

### Ahorro que te paga hoy, sobre Stellar mainnet

**Ahorra en USDC, gana rendimiento real de Blend a través de un vault de DeFindex y recibe hoy el
rendimiento de mañana con nuestro contrato Soroban. Sin seed phrase y sin XLM para comisiones.**

[**App en vivo → www.seyf.app/app**](https://www.seyf.app/app) ·
[Landing](https://www.seyf.app) ·
[Contrato en stellar.expert](https://stellar.expert/explorer/public/contract/CCZ77VBEZZIRBK3Z7RO4W227764G76ILXKO664R622FOSJTE7BX4CWXH) ·
[Cómo funciona (inglés)](docs/how-it-works.md) ·
[Especificación del contrato (inglés)](docs/contracts.md) ·
[Despliegues y hashes](soroban/DEPLOYMENTS.md) ·
[Toda la documentación (inglés)](docs/README.md) ·
[English](README.md)

![Stellar mainnet](https://img.shields.io/badge/Stellar-mainnet-000?style=for-the-badge&logo=stellar)
![Soroban](https://img.shields.io/badge/Soroban-seyf__advance-7C3AED?style=for-the-badge)
![DeFindex](https://img.shields.io/badge/DeFindex-vault_USDC-5BD6C0?style=for-the-badge)
![Blend](https://img.shields.io/badge/Blend-rendimiento-1E88E5?style=for-the-badge)
![Pollar](https://img.shields.io/badge/Pollar-wallet_embebida-6A4BFF?style=for-the-badge)

</div>

---

**HackMeridian 2026 · Categoría: Scale · Track: Stellar Composed** (dos o más proyectos del
ecosistema combinados). De las prioridades de este año, SEYF cubre **contratos inteligentes**
(nuestro propio contrato Soroban en mainnet). No cubre smart accounts: la wallet es una cuenta
cofirmada de Pollar y la passkey solo sirve para recuperarla. Tampoco cubre cross-chain.

## El problema

En México, la mayoría ahorra en una cuenta al ~0 % o en una Afore que nunca ve. Hay productos con
rendimiento, pero piden cosas que un ahorrador común no tiene: una seed phrase, XLM para pagar
comisiones, trustlines, una extensión de wallet. Y aun cuando el ahorro rinde, el rendimiento llega
después. Quien tiene un gasto inesperado hoy tiene que romper su ahorro.

## Qué hace SEYF

1. **Entras con tu correo.** [Pollar](https://pollar.xyz) crea una wallet de Stellar cofirmada
   (Turnkey 2 de 2). Sin seed phrase y sin extensión.
2. **Recibes USDC.** La app habilita la trustline de USDC por ti. Nuestro sponsor paga la reserva y
   cada comisión con un fee-bump, así que **el usuario nunca necesita XLM**.
3. **Ahorras en un vault.** El USDC entra a un vault USDC de DeFindex (Meru), que lo presta en un
   pool de Blend. El saldo crece cada segundo en pantalla, anclado al valor real on-chain.
4. **Pides un adelanto de tu rendimiento.** Nuestro contrato Soroban, `seyf_advance`, bloquea tus
   acciones del vault y te paga hoy, desde su propia tesorería, el rendimiento que ganarán en 1 a 30
   días. Tu capital nunca se toca:
   - **repaga** antes y todo se libera de una vez; o
   - no hagas nada: cuando el rendimiento real de Blend cubre el adelanto, un keeper llama
     **settle** y recibes tu capital completo.

```mermaid
flowchart LR
    U([Ahorrador<br/>entra con correo]) -->|wallet cofirmada de Pollar| W[Cuenta Stellar<br/>sin XLM]
    W -->|depósito USDC| V[Vault DeFindex<br/>Meru · USDC]
    V -->|presta en| B[(Pool de Blend<br/>rendimiento real)]
    W -->|bloquea acciones del vault| A{{seyf_advance<br/>Soroban}}
    A -->|adelanto desde la tesorería| W
    K[Keeper<br/>GitHub Actions] -->|settle cuando<br/>rendimiento ≥ adelanto| A
    S[Sponsor de SEYF] -.->|fee-bump + reservas| W
```

## Estado al 1 de diciembre de 2026

| | Qué incluye | Evidencia |
| --- | --- | --- |
| **En mainnet (beta desde el 26-oct-2026)** | Entrar con correo; cuenta y trustline de USDC patrocinadas; recibir USDC (dirección y QR) y enviarlo a otra cuenta Stellar; ahorrar y retirar en el vault Meru; pedir y repagar el adelanto; `settle` automático del keeper; Movimientos con saldo en USDC y su equivalente en MXN | [Pruebas en mainnet](#en-mainnet-pruebas) |
| **Solo en testnet** | El ciclo completo de `seyf_advance` contra el vault USDC de DeFindex en testnet (25-oct-2026). La rampa MXN por SPEI, el KYC y los CETES tokenizados de Etherfuse, integrados contra su sandbox; en mainnet la app los muestra como "próximamente" (bandera `NEXT_PUBLIC_SPEI_ENABLED`), igual que la conversión de divisas | [`soroban/DEPLOYMENTS.md` § Testnet](soroban/DEPLOYMENTS.md#testnet-25-de-octubre-de-2026-tesorería-dentro-del-contrato) |
| **Planeado** | Vault USDC propio y no actualizable, auditoría de `seyf_advance`, rampa SPEI en mainnet y topes más altos | [Qué sigue](#qué-sigue-scf) |

## En mainnet: pruebas

Cada paso del recorrido del usuario tiene una transacción en mainnet. Tablas completas:
[`soroban/DEPLOYMENTS.md`](soroban/DEPLOYMENTS.md) (con cada hash) ·
[`docs/mainnet.md`](docs/mainnet.md) (qué pantalla y qué ruta envían cada invocación) ·
[`docs/contracts.md`](docs/contracts.md) (inglés).

| Paso | Dónde | Transacción |
| --- | --- | --- |
| Trustline de USDC patrocinada (el usuario queda con 0 XLM) | app, wallet Pollar | [d8d98a95…](https://stellar.expert/explorer/public/tx/d8d98a958538a4183878f65eaf0863650eec9b232db714870cceb466aca9a840) |
| Ahorrar 5 USDC en el vault de DeFindex, prestados en Blend | app | [23572a98…](https://stellar.expert/explorer/public/tx/23572a98345f5973a144cd40422c22f815ac8d76b89e68e188cbcd8767a858d1) |
| `open_advance`: rendimiento pagado hoy desde la tesorería del contrato | app | [ab42eac9…](https://stellar.expert/explorer/public/tx/ab42eac9fbd19885cbe6f7fa47a035531ff794f387fd3f5a171ce0fb4586606c) |
| `repay`: pago anticipado, todas las acciones liberadas | app | [5cfd5592…](https://stellar.expert/explorer/public/tx/5cfd5592482eac2cdb08a077df8b7e40696e1b2c24d284e1aaef98445bf4da80) |
| `settle` del keeper cuando el **rendimiento real de Blend** cubrió el adelanto | GitHub Actions | [be77ba1e…](https://stellar.expert/explorer/public/tx/be77ba1e080e77d337c45b351226d535982bafb24be2fb9ef022ff58ec5e0e19) |
| Retiro del vault que salió del pool de Blend | CLI | [082bee22…](https://stellar.expert/explorer/public/tx/082bee220cdde1d072b6d7d8792a6e4d1b53ae152433ac31bd7e225824ec45de) |
| Despliegue del contrato · tesorería fondeada | CLI | [1fa79ed9…](https://stellar.expert/explorer/public/tx/1fa79ed90c90bf71063be5fbbdcc5fd30ea398d47d8dee7e3a12ff34cd6e540c) · [633b79df…](https://stellar.expert/explorer/public/tx/633b79df5073010cdc92a1a37766f92602f52169bda0ea2e69916bcf4ea40c8c) |

- **Contrato:** `CCZ77VBEZZIRBK3Z7RO4W227764G76ILXKO664R622FOSJTE7BX4CWXH` · **Vault:** Meru
  `CCA2ZJP5BVRXYTQH4FAGHCAUMRYCXVC4CRYC2NXHWMR7TIVX36U7F5HR` · **USDC:** Circle
  `GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN`
- **SEP-1:** [`www.seyf.app/.well-known/stellar.toml`](https://www.seyf.app/.well-known/stellar.toml)
  publica nuestra llave de firma SEP-10, el endpoint de web auth y la lista de cuentas que controlamos.

> **Pruébalo.** Hay dos listas distintas:
>
> - **La del contrato** está apagada desde el 26-oct-2026 a las 05:23 UTC
>   ([aea3eec0…](https://stellar.expert/explorer/public/tx/aea3eec00d6f6ea8346db6908f22df108882f745786250083e22c84eb12a7c8a)):
>   cualquier cuenta puede pedir un adelanto. Los topes de la beta siguen: 1 USDC por usuario y
>   2 USDC en total, porque el contrato aún no está auditado.
> - **La del sponsor** (`SEYF_BETA_ALLOWLIST` en `src/lib/stellar/sponsor.ts`) decide a qué cuentas
>   les paga reservas y comisiones; con `*` queda abierta a cualquiera. Su valor vive en la
>   configuración del despliegue, no en el repo. Una cuenta sin XLM que el sponsor no cubre no puede
>   firmar.

## La app

| Inicio | Ahorro (bóvedas) | Adelanto | Enviar |
| --- | --- | --- | --- |
| <img src="docs/screenshots/app/01-home.jpg" width="200"/> | <img src="docs/screenshots/app/05-ahorro.jpg" width="200"/> | <img src="docs/screenshots/app/09-adelanto.jpg" width="200"/> | <img src="docs/screenshots/app/04-enviar.jpg" width="200"/> |

La interfaz está en español de México y muestra montos en MXN. El recorrido de cada pantalla, y lo
que pasa on-chain detrás de cada botón, está en [**docs/how-it-works.md**](docs/how-it-works.md)
(inglés).

## Construido sobre (Stellar Composed)

SEYF combina **cinco** piezas del ecosistema en lugar de reconstruirlas, y agrega un solo contrato
propio: la parte que nos hace distintos.

| Pieza | Papel en SEYF | Propia o reutilizada |
| --- | --- | --- |
| **Soroban: `seyf_advance`** | Custodia las acciones del vault y adelanta su rendimiento desde una tesorería dentro del contrato | **Propia** · [especificación](docs/contracts.md) |
| **DeFindex** | Vault USDC tokenizado (Meru) donde ahorra el usuario | Reutilizada |
| **Blend** | Pool de préstamos donde el vault gana rendimiento real | Reutilizada, a través de DeFindex |
| **Pollar** | Entrada con correo, wallet embebida cofirmada, diálogo de firma | Reutilizada |
| **USDC de Circle + SAC** | El activo ahorrado, que el contrato mueve con su Stellar Asset Contract | Reutilizada |
| **SEP-10 · SEP-1 · fee-bump (CAP-15) · reservas patrocinadas (CAP-33)** | Sesión, descubrimiento y experiencia sin comisiones | Primitivas de Stellar |

## Arquitectura

```
src/app/app            → el producto (Next.js 16, React 19): pestañas Inicio · Ahorro · Adelanto
src/app/retiro         → flujo enfocado de mainnet usado durante el evento (mismo backend)
src/app/api/auth/sep10 → challenge y token SEP-10 (el servidor firma con seyf-sep10-hot)
src/app/api/vault/*    → arma el XDR de depósito y retiro del vault de DeFindex; lee la posición
src/app/api/advance/*  → cotización, posición y XDR de open/repay/settle de seyf_advance
src/app/api/stellar/sponsor/* → cuenta patrocinada, trustline de USDC y envío con fee-bump
src/app/api/db/*       → metadatos en Supabase, detrás de la sesión SEP-10
soroban/seyf_advance   → el contrato (Rust, soroban-sdk 29, 17 pruebas)
.github/workflows/keeper.yml → liquida los adelantos cubiertos cada 10 minutos
```

**Flujo de firma:** el servidor arma y simula la transacción → Pollar la muestra y el usuario
firma → el servidor la envuelve en un fee-bump del sponsor y la envía (Horizon) → resultado final.

**Qué guarda Supabase.** La cadena es la fuente de verdad de los saldos, del vault y del adelanto.
Supabase solo guarda metadatos: el perfil (correo, nombre, teléfono, perfil de riesgo), los nombres
de las bóvedas, el estado del KYC de Etherfuse, los contadores del rate limit del servidor y, para
la rampa SPEI de testnet, las CLABE y cuentas destino. El inventario de tablas está en
[`database/README.md`](database/README.md).

## Correrlo

```bash
npm install
cp .env.example .env.local      # llave de Pollar, red y RPC de Stellar, contrato y vault, Supabase (opcional)
npm run dev                     # http://localhost:3000/app

cd soroban && cargo test --locked    # 17 pruebas del contrato
stellar contract build --locked      # wasm para desplegar (Stellar CLI 28.1)
```

Para desarrollar usa testnet: los flujos con firma no se prueban en mainnet. Sin Supabase la app
usa localStorage. El esquema de la base está en [`database/schema.sql`](database/schema.sql).

## Seguridad y límites conocidos

- `seyf_advance` **no está auditado**. Mainnet corre con topes bajos, una pausa que nunca bloquea
  `repay` ni `settle`, y sin forma de actualizar el contrato.
- El vault (Meru) es de un tercero y una sola llave puede actualizarlo. Siguiente paso: un vault
  DeFindex propio y no actualizable, bajo una multisig de SEYF.
- El sponsor solo paga, para las cuentas de su lista, estas operaciones: crear la cuenta, la
  trustline de USDC, envíos de USDC y llamadas al contrato del adelanto, al vault USDC y al SAC de
  USDC. El `resourceFee` tiene tope y sus rutas exigen sesión SEP-10 y rate limit.
- Los secretos viven solo en el servidor. La llave admin vive en el almacén seguro del sistema
  operativo y nunca toca un servidor.

Detalles: [docs/contracts.md § Known limits](docs/contracts.md#known-limits-of-the-beta).

## Riesgos de la beta en mainnet

El adelanto de rendimiento (`/retiro`) corre en mainnet con el contrato
`seyf_advance` (`CCZ77VBEZZIRBK3Z7RO4W227764G76ILXKO664R622FOSJTE7BX4CWXH`) sobre
el vault USDC **Meru** de DeFindex (`CCA2ZJP5BVRXYTQH4FAGHCAUMRYCXVC4CRYC2NXHWMR7TIVX36U7F5HR`).
Por tiempo se usa un vault de terceros en lugar de uno propio, y eso trae
riesgos que no controlamos. Los siguientes datos se leyeron de la cadena el
26-oct-2026; los detalles y los hashes están en [`soroban/DEPLOYMENTS.md`](soroban/DEPLOYMENTS.md).

| Riesgo | Qué vimos | Mitigación en la beta |
| --- | --- | --- |
| **Meru es actualizable por una sola llave** | El vault tiene `Upgradable = true`. Su `Manager` es el contrato `CBXBQ7SI5UOCDFGUKBAQS4HIZOUSVTSJYY4L2ZJRBHIYCKDDC3PQ3QTB`, que tiene `upgrade_vault`, `lock_fees` y `rescue_vault`. El admin de ese contrato es `GD6MNC3WFIZ6HSSUTYWEHJCFFNHR4Z6XX3NF6V2254NLQAJFZXEIBZF5`, una cuenta con un solo firmante. | Topes de 1 USDC por usuario y 2 USDC en total. La lista de permitidos se apagó el 26-oct a las 05:23 UTC ([aea3eec0…](https://stellar.expert/explorer/public/tx/aea3eec00d6f6ea8346db6908f22df108882f745786250083e22c84eb12a7c8a)), así que cualquier cuenta puede probarlo. |
| **Segunda estrategia en Meru** | Además de "USDC Autocompound Blend Fixed", Meru tiene registrada "USDC Autocompound Blend YieldBlox" (`CCSRX5E4337QMCMC3KO3RDFYI57T5NZV5XB3W3TWE4USCASKGL5URKJL`). Hoy no tiene fondos asignados, pero el rebalance manager (`GAYBFYMAQU7GSHSHNX7RBUE2KSSRQBME7XHP5BONAVKXI5BSUOQXTWPL`) puede mover fondos a otro pool con un riesgo distinto. | Revisar `fetch_total_managed_funds` antes de cada demo. Pausar `seyf_advance` si cambia la asignación. |
| **Pool Blend Fixed en On-Ice** | El pool `CAJJZSGMMM3PD7N33TAPHGBUGTB43OC73HVIK2L2G6BNGGGYOSSYBXBD` está en estado 3 (On-Ice): no acepta préstamos nuevos, pero sí depósitos y retiros. Utilización de ~74 %. El backstop casi no tiene cobertura de primera pérdida. | Se probó en mainnet un retiro de Meru que salió del pool ([082bee22…](https://stellar.expert/explorer/public/tx/082bee220cdde1d072b6d7d8792a6e4d1b53ae152433ac31bd7e225824ec45de)). |
| **El APY puede bajar** | Meru rindió ~5.05 % neto en 7 días (comisión del vault de 12.14 %). Si no hay préstamos nuevos, el rendimiento cae a medida que se pagan los actuales. | `apy_bps` = 50 (0.5 %), muy por debajo de lo medido. El admin lo ajusta con `set_params`. |
| **`seyf_advance` sin auditoría** | Contrato propio, sin `upgrade`. | Pausa disponible. `repay` funciona también en pausa. Cualquiera puede llamar `settle`. |

La lista de permitidos de esta tabla es la del contrato; la del sponsor es aparte (ver
[Pruébalo](#en-mainnet-pruebas)).

## Qué sigue (SCF)

Meta: el SCF Build Award, **Integration Track**
([detalles y requisitos, en inglés](docs/hackmeridian-2026.md#2-scf-eligibility)).

| Tramo | Entregable |
| --- | --- |
| 1 | Vault USDC de DeFindex propio y no actualizable (roles en multisig), `cargo scout-audit` + modelo de amenazas STRIDE para `seyf_advance` (requisitos del Audit Bank del SCF) |
| 2 | Rampa MXN por SPEI (Etherfuse, ya integrada en testnet) y CETES tokenizados |
| 3 | Subir los topes después de la auditoría, lanzamiento público en México, métrica on-chain: NAV en USDC del vault + volumen de adelantos |

## Declaración de uso de IA

HackMeridian permite desarrollo asistido por IA y el SCF pide declararlo por completo. Partes del
código, de las pruebas del contrato y de esta documentación se escribieron con un asistente de
programación con IA (Claude Code), y el equipo las revisó. Cada transacción de mainnet enlazada
aquí la firmó el equipo y se puede verificar en stellar.expert.

## Equipo

Seyfert Labs. Construido en Lisboa durante HackMeridian 2026 sobre la app SEYF que ya existía. Qué
cambió durante el evento: [docs/hackmeridian-2026.md](docs/hackmeridian-2026.md#built-during-the-event)
(inglés).

**Versión anterior.** Antes de Stellar, SEYF funcionó sobre Arbitrum con MXNB, Privy y contratos
de Foundry, solo con fondos de prueba. Ese riel ya no opera. Los contratos de Foundry salieron del
árbol en [#68](https://github.com/Seyfert-Labs/SEYF-P/pull/68) y siguen consultables en el commit
[`0574001`](https://github.com/Seyfert-Labs/SEYF-P/tree/0574001/contracts). El resto del código EVM
salió del árbol en diciembre de 2026. El pitch y el video demo de esa etapa (junio de 2026) siguen
consultables en el commit [`567873d`](https://github.com/Seyfert-Labs/SEYF-P/tree/567873d/docs); no
describen el producto actual. Los planes y textos de esa etapa, y los planes que se sustituyeron,
están en [docs/historico](docs/historico/README.md).

## Licencia

El código propio de SEYF (la app de Next.js, los scripts y los contratos de Soroban `seyf_advance`
y `seyf_boveda` en [`soroban/`](soroban/)) se publica con la [licencia MIT](LICENSE),
© 2026 Seyfert Labs. Los contratos **no están auditados** y, como el resto del código, se entregan
sin garantía.

La licencia cubre solo el código. Estos materiales conservan sus propios términos
([THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md), en inglés):

- El nombre SEYF, los logos y los recursos de marca (`public/brand/`, `seyf-brand-kit/`,
  `public/landing/`): todos los derechos reservados por Seyfert Labs.
- Los logos de socios en `public/partners/`: pertenecen a sus respectivos dueños.
- Las fuentes incluidas en `src/app/fonts/` (SIL Open Font License 1.1) y las skills de Supabase en
  `.agents/skills/` (MIT, © Supabase).
- Las dependencias de npm y Cargo, cada una con su propia licencia.
