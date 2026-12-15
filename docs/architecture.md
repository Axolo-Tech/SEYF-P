# Arquitectura de la app: web, Seyf-API y Android

Decisiones de diciembre de 2026 para el sprint del Instaward (tarea 2.00). El
diagnóstico de fondo y el roadmap móvil están en `docs/ARQUITECTURA.md` del repo
Seyf-API (v0.2, agosto de 2026). Este documento lo actualiza donde cambió algo:
la wallet y el reparto en tres repos.

## Qué vive dónde

```mermaid
flowchart LR
  subgraph Clientes
    W["www.seyf.app<br/>(SEYF-P, Next.js)"]
    M["App Android<br/>(seyf-mobile, Expo)"]
  end
  subgraph Servidor
    API["Seyf-API<br/>(Fastify, /v1, OpenAPI)"]
  end
  subgraph Stellar
    SA["seyf_advance"]
    V["Vault DeFindex propio<br/>(Blend)"]
  end
  CM["Crossmint<br/>(login y Smart Wallet)"]
  W -- "hoy: rutas propias /api/*" --> Stellar
  W -. "después de 2.08" .-> API
  M --> API
  M -- "login y firma" --> CM
  W -- "login y firma" --> CM
  API -- "arma, simula y patrocina" --> Stellar
```

| Pieza | Repo | Visibilidad | Qué hace |
| --- | --- | --- | --- |
| Web | `SEYF-P` | pública | Landing y onboarding. Mantiene la app completa en `/app` hasta que la app de Android sea pública en Google Play. |
| API | `Seyf-API` | privada | Backend único para web y móvil: sesión, armado y simulación de transacciones, fee-bump del sponsor, adelanto y vault. |
| Android | `seyf-mobile` | privada | Expo con TypeScript. No guarda secretos: solo la llave pública de Crossmint. |

## Decisiones

1. **Un solo backend.** La lógica de dinero (sponsor, adelanto, vault) se porta
   a Seyf-API desde `src/lib/*` y `src/app/api/*` de este repo; no se reescribe.
   La web conserva sus rutas hasta que Seyf-API esté en producción y probado
   (tareas 2.04 y 2.08). Después las llama y se borran las internas.
2. **Wallet: Crossmint en lugar de Pollar.** Smart Wallets de Stellar (cuentas
   `C…`) con login por correo o Google, en web (`@crossmint/client-sdk-react-ui`)
   y en Android (`@crossmint/client-sdk-react-native-ui`, que pide Expo 58).
   Cambia lo comprometido en el SOW (D3 decía Pollar). El cambio se notifica por
   escrito.
3. **Cómo se firma.** El servidor arma y simula la transacción. La wallet la firma
   (Crossmint acepta el XDR armado: `{ transaction, contractId }`). El servidor la
   envuelve en el fee-bump del sponsor y la envía. El cliente nunca arma llamadas
   al contrato por su cuenta.
4. **Sesión.** El JWT de Crossmint se valida en el servidor contra su JWKS,
   fijando emisor, audiencia y algoritmo. Las cuentas `C…` se autentican con
   SEP-45, no con SEP-10, que es para cuentas `G…`.
5. **Dónde viven las llaves.**

   | Llave | Dónde |
   | --- | --- |
   | Sponsor, firma de challenges, secreto del JWT, Supabase, DeFindex | solo en el servidor (Seyf-API; mientras tanto, también en el servidor de la web) |
   | Admin de `seyf_advance` | fuera de cualquier servidor |
   | Manager del vault propio | cuenta multifirma 3 de 3 del equipo |
   | Keeper | secreto de GitHub Actions |
   | Llave pública de Crossmint (`ck_…`) | clientes; nunca una `sk_…` |

## Pendiente de decidir

- Si la web mantiene Pollar en paralelo durante la transición, para que las
  cuentas `G…` actuales sigan pudiendo retirar de Meru (tarea 1.17).
- Quién paga las comisiones con Crossmint: el sponsor propio (fee-bump) o
  Crossmint. El SOW pide patrocinio de comisiones desde Seyf-API (2.02).
- Cómo amplía el sponsor su lista de operaciones permitidas a cuentas `C…`, que
  no tienen trustlines: los envíos de USDC pasan por el contrato del activo (SAC).
- Hosting de Seyf-API: Railway o Fly.io (tarea P6).
