# SEYF — Base de datos (todo lo que ocupa Supabase hoy)

> Supabase guarda metadatos y los contadores del rate limit. Los saldos, el
> vault y el adelanto se leen de Stellar. `liquidity_loans` y `profiles.stellar_public_key` eran del riel EVM y
> ya no están en `schema.sql`.

Esta carpeta es **autocontenida** para migrar TODA la base a nuevos servers Postgres
(Supabase u otro Postgres). No se usa Redis/Upstash: **toda** la persistencia vive aquí.

## Qué desplegar

**Un solo archivo: [`schema.sql`](./schema.sql).** No hay que correr nada más — es el
esquema COMPLETO (las 14 tablas, índices, RLS y comentarios) en un único script
**idempotente** (se puede ejecutar varias veces sin romper nada, usa
`create table if not exists` / `add column if not exists`). No existen "migraciones
sueltas" que aplicar por separado: `schema.sql` ya las contiene a todas.

### Pasos (server nuevo)

1. Crea el proyecto/instancia Postgres (Supabase → SQL Editor, o `psql`).
2. Ejecuta **todo** `schema.sql`.
3. Al final imprime una comprobación: las 14 tablas, cada una con `rls = true`.
4. Apunta la app al server nuevo con estas variables (solo servidor):

```env
NEXT_PUBLIC_USE_SUPABASE=true
SUPABASE_URL=https://<nuevo-proyecto>.supabase.co   # o la URL del Postgres nuevo
SUPABASE_SERVICE_ROLE_KEY=<service_role_key>          # NUNCA en el cliente
```

> RLS está activado en todas las tablas: solo el **service role** (servidor) accede.
> Cliente Postgres/PostgREST anónimo no puede leer/escribir.

## Inventario — 14 tablas (las del esquema; algunas solo guardan histórico)

| Tabla | Guarda | Clave | Usada por |
|---|---|---|---|
| `profiles` | Perfil del usuario (cuenta Stellar, email, nombre, teléfono, perfil de riesgo; `privy_did` y `embedded_wallet_address` son heredados y `getProfile()` aún los lee) | `wallet_address` | `lib/supabase/db.ts` · `/api/db/profile` |
| `deposit_clabes` | Histórico: CLABE de depósito SPEI→MXNB por usuario | `clabe` | Ninguno: `/api/db/clabe` salió en diciembre de 2026; la tabla se conserva |
| `bank_accounts` | Histórico: CLABEs bancarias destino de la versión anterior | `id` | Ninguno: el alta salió con Juno y `/api/db/banks` salió en diciembre de 2026; la tabla se conserva |
| `vaults` | Bóvedas de ahorro (nombre, meta, plan/estrategia DeFindex, último saldo leído on-chain y ancla del **money timer**) | `id` | `/api/db/vaults` · `lib/store.ts` |
| `bonus_claims` | Bono de bienvenida reclamado (monto, tx) | `wallet_address` | `store.setBonus` · `/api/db/bonus` |
| `transactions` | Movimientos on-chain (kind, monto, status, hash) | `id` (uuid) | Ninguno: nadie llamaba a `addTransaction`, que salió en diciembre de 2026; la tabla se conserva |
| `conversions` | Histórico: conversiones FX de la versión anterior (from/to, montos, idempotencia por `oid`) | `id` | Ninguno: `/api/db/conversions` salió en diciembre de 2026; la tabla se conserva |
| `monthly_limits` | Uso mensual de depósito/retiro por periodo | `(wallet_address, period)` | Ninguno: `/api/db/limits` salió en diciembre de 2026; la tabla se conserva |
| `kyc_state` | Snapshot del KYC Etherfuse (status, approvedAt, rechazo) | `(customer_id, wallet_public_key)` | `lib/seyf/kyc-state-store` · `/api/seyf/kyc/status` |
| `onboarding_sessions` | Mapa wallet Stellar → `{customerId, bankAccountId}` de Etherfuse | `wallet_public_key` | `lib/seyf/onboarding-session-store` |
| `kyc_agreements` | Aceptación de términos Etherfuse | `(customer_id, wallet_public_key)` | `lib/seyf/agreements-state-store` |
| `rate_limit_buckets` | Rate limiting server-side (hits, expira) | `bucket_key` | `lib/seyf/guards` |
| `advance_sessions` | Histórico: sesiones de un adelanto en MXN (monto, comisión, orden; payload jsonb). El adelanto actual vive en el contrato `seyf_advance` | `customer_id` | Ninguno: las funciones que la leían y escribían salieron en diciembre de 2026; la tabla se conserva |
| `onramp_locks` | Lock distribuido para evitar órdenes onramp concurrentes | `customer_id` | `/api/seyf/etherfuse/order/onramp` |

## Contador del rate limit

`bump_rate_limit(p_key, p_window_sec)` suma un intento en una sola sentencia y
devuelve `hits` y `expires_at`. La llama `bumpRateLimitBucket` en
`src/lib/supabase/db.ts`; solo `service_role` puede ejecutarla.

- **Proyecto que ya existe:** volver a ejecutar `schema.sql` crea la función sin
  tocar los datos. Mientras no exista, el servidor lee y luego escribe, y con
  solicitudes simultáneas puede perder intentos.
- **Si el contador falla** (sin Supabase, sin tabla o sin permisos), la solicitud
  pasa y el error queda en los registros con el prefijo `[rate-limit]`, sin la IP.

Para repetir la prueba de concurrencia en un Postgres desechable (nunca en producción):

```bash
psql "$URL" -c "create role anon; create role authenticated; create role service_role;"
psql "$URL" -f database/schema.sql
pgbench -n -c 20 -j 4 -t 50 -f database/tests/rate-limit-bump.sql "$URL"
psql "$URL" -c "select hits from public.rate_limit_buckets where bucket_key = 'pgbench'"   # 1000

# Comparación con el método anterior, leer y luego escribir:
psql "$URL" -c "insert into public.rate_limit_buckets values ('pgbench-anterior', 0, now() + interval '1 hour')"
pgbench -n -c 20 -j 4 -t 50 -f database/tests/rate-limit-leer-escribir.sql "$URL"
psql "$URL" -c "select hits from public.rate_limit_buckets where bucket_key = 'pgbench-anterior'" # menos de 1000
```

## Money timer (saldo que crece en pantalla)

La UI **no** escribe el saldo cada segundo. Guarda `vaults.balance` (saldo real) y
`vaults.updated_at` (ancla temporal); la pantalla deriva:

```
valor = balance + balance × (APY/100) × (ahora − updated_at)
```

Tras cada abono/retiro la app actualiza `balance` y `updated_at`.

## Migrar los DATOS (no solo el esquema)

`schema.sql` crea la **estructura**. Para llevar también los datos del Supabase actual:

- **Opción A (Supabase → Supabase):** en el proyecto viejo, Dashboard → Database →
  Backups / `pg_dump`; restaura en el nuevo con `pg_restore`/`psql`.
- **Opción B (`pg_dump` solo datos):**
  ```bash
  # 1) estructura en el server nuevo
  psql "$NUEVA_URL" -f database/schema.sql
  # 2) copia solo los datos del viejo al nuevo
  pg_dump "$VIEJA_URL" --data-only --schema=public \
    --table=public.profiles --table=public.deposit_clabes --table=public.bank_accounts \
    --table=public.vaults --table=public.bonus_claims --table=public.transactions \
    --table=public.conversions --table=public.monthly_limits \
    --table=public.kyc_state --table=public.onboarding_sessions --table=public.kyc_agreements \
    --table=public.rate_limit_buckets --table=public.advance_sessions --table=public.onramp_locks \
    | psql "$NUEVA_URL"
  ```
  (Respeta el orden por las FKs a `profiles`; `--data-only` de todas las tablas juntas lo maneja.)

> Las credenciales de las bases (URLs, keys) **no** están en el repo — viven en `.env`
> (no versionado). Consíguelas del dashboard de Supabase actual.
