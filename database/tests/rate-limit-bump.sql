-- pgbench: cada transacción suma un intento con la función del esquema.
select hits from public.bump_rate_limit('pgbench', 3600);
