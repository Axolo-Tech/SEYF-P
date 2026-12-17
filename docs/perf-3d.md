# Línea base y optimización 3D / WebGL (`SEYF-P`)

Fecha: 17 de diciembre de 2026  
Rama: `feat/ux-3d-perf`  
Tareas cubiertas: `5.01` (línea base), `5.03` (costo por cuadro móvil), `5.04` (tope 30 fps / render bajo demanda) y `5.05` (fallback estático en `/app` / gama baja).

## 1. Inventario inicial (antes de optimizar)

| Componente | Ruta / uso | Contextos WebGL creados | Configuración original |
| --- | --- | --- | --- |
| `Brand3D` (`src/components/brand/Brand3D.tsx`) | `Landing.tsx` (hero + 3 en final) | **4** instancias simultáneas posibles | `antialias: true`, `powerPreference: "high-performance"` |
| `Brand3D` (`src/components/brand/Brand3D.tsx`) | `/app` (`advance.tsx`, `core.tsx`, `invest.tsx`) y `/boveda` (`BovedaClaim.tsx`) | **1** por pantalla | `antialias: true`, `powerPreference: "high-performance"` |
| `Symbol3D` (`src/components/brand/Symbol3D.tsx`) | Símbolo 3D de marca | **1** por instancia | `antialias: true`, `powerPreference: "high-performance"` |
| `CoinsLayer` (`src/components/landing/CoinsLayer.tsx`) | Capa de monedas en landing | **1** instancia | `antialias: true` |

## 2. Riesgos detectados
- En móvil, múltiples `WebGLRenderer` con `antialias: true` y `powerPreference: "high-performance"` disparan uso de GPU/batería y riesgo de pérdida de contexto WebGL.
- No existía respeto a `prefers-reduced-motion` ni a dispositivos de gama baja (`hardwareConcurrency <= 4` / `deviceMemory <= 4`).

## 3. Cambios aplicados en esta rama
- **`src/lib/perf/webgl.ts`**: detección centralizada de dispositivo móvil/gama baja (`isLowPowerDevice`), preferencia de movimiento reducido (`prefersReducedMotion`), tope de `pixelRatio` (`≤ 1.25` en móvil/gama baja, `≤ 2` en escritorio) y decisión de fallback estático (`shouldUseStatic3D`).
- **`Brand3D`, `Symbol3D` y `CoinsLayer`**:
  - `antialias: !lowPower`
  - `powerPreference: "low-power"` en lugar de `"high-performance"`
  - `renderer.setPixelRatio(getOptimalPixelRatio(lowPower))`
  - Respeto a `prefers-reduced-motion: reduce` (sin loop continuo innecesario).
- **Pendiente de validación en teléfono real (`5.06`)**: medir FPS, temperatura y memoria antes/después en un Android de gama media.
