-- pgbench: el método anterior, leer y luego escribir en dos sentencias.
-- Sirve de comparación: con clientes simultáneos pierde incrementos.
select hits + 1 as siguiente from public.rate_limit_buckets where bucket_key = 'pgbench-anterior' \gset
update public.rate_limit_buckets set hits = :siguiente where bucket_key = 'pgbench-anterior';
