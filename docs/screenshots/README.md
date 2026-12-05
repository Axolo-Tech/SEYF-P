# Capturas

Capturas de la app y de la landing que usan el [README](../../README.md), el
[README en español](../../README.es.md) y el recorrido [`docs/how-it-works.md`](../how-it-works.md).
Son 18 JPG y todas tienen al menos un consumidor. Llegaron al repo el 26 de octubre de 2026
(commit `c88a0fe`).

## `app/`: pantallas de `/app`

Ancho de 780 px; el alto varía con la pantalla.

| Archivo | Pantalla | Lo usan |
|---|---|---|
| `01-home.jpg` | Inicio | READMEs, how-it-works §2 |
| `02-home-movimientos.jpg` | Inicio con movimientos | how-it-works §2 |
| `03-agregar.jpg` | Agregar dinero: dirección `G…` y QR para recibir USDC | how-it-works §3 |
| `04-enviar.jpg` | Enviar | READMEs, how-it-works §4 |
| `05-ahorro.jpg` | Ahorro: las bóvedas sobre el vault USDC | READMEs, how-it-works §5 |
| `06-ahorro-tasas.jpg` | Ahorro: tasas | how-it-works §5 |
| `07-nueva-boveda.jpg` | Crear una bóveda | how-it-works §5 |
| `09-adelanto.jpg` | Adelanto de rendimiento (`seyf_advance`) | READMEs, how-it-works §6 |

La numeración salta del `07` al `09`: no hay `08` en el repo.

## `landing/`: www.seyf.app

Escritorio a 1440 × 900 px; las dos `mobile-*` a 780 px de ancho. Todas aparecen en
how-it-works §8; `hero.jpg` además encabeza ambos README.

| Archivo | Sección |
|---|---|
| `hero.jpg`, `mobile-hero.jpg` | Hero |
| `earn-daily.jpg`, `mobile-earn-daily.jpg` | Rendimiento diario |
| `no-seed-phrase.jpg` | Sin seed phrase |
| `three-steps.jpg` | Tres pasos |
| `sovereign-bonds.jpg` | Bonos soberanos (visión, no está en mainnet) |
| `security-ecosystem.jpg` | Seguridad y ecosistema |
| `why-seyf.jpg` | Por qué SEYF |
| `faq.jpg` | Preguntas frecuentes |

## Para reemplazar o agregar una

- JPG con el mismo ancho que las demás de su carpeta, para que las tablas no se descuadren.
- Conserva el nombre del archivo; si cambia, actualiza los enlaces:
  `git grep -n "screenshots/"`.
- Toma la captura con la cuenta de demostración o con datos de testnet, nunca con la cuenta
  de un usuario. Revisa que no aparezcan correos, saldos ni direcciones de terceros.
