# Inventario WebGL y configuración del renderer (`SEYF-P`)

Fecha: 17 de diciembre de 2026
Rama: `feat/ux-3d-perf`
Alcance: **5.03 parcial (configuración del renderer)**.

## 1. Inventario inicial de contextos WebGL

| Componente | Ruta / uso | Contextos WebGL creados | Configuración original |
| --- | --- | --- | --- |
| `Brand3D` (`src/components/brand/Brand3D.tsx`) | `Landing.tsx` (hero + 3 en final) | **4** instancias simultáneas posibles | `antialias: true`, `powerPreference: "high-performance"` |
| `Brand3D` (`src/components/brand/Brand3D.tsx`) | `/app` (`advance.tsx`, `core.tsx`, `invest.tsx`) y `/boveda` (`BovedaClaim.tsx`) | **1** por pantalla | `antialias: true`, `powerPreference: "high-performance"` |
| `Symbol3D` (`src/components/brand/Symbol3D.tsx`) | Símbolo 3D de marca | **1** por instancia | `antialias: true`, `powerPreference: "high-performance"` |
| `CoinsLayer` (`src/components/landing/CoinsLayer.tsx`) | Capa de monedas en landing | **1** instancia | `antialias: true` |

## 2. Cambios aplicados en este PR
- **`src/lib/perf/webgl.ts`**: utilidades de detección (`isLowPowerDevice`, `prefersReducedMotion`, `getOptimalPixelRatio`, `getTargetFrameIntervalMs`, `shouldUseStatic3D`) con tests unitarios en `src/lib/perf/__tests__/webgl.test.ts` (`2/2`).
- **`Brand3D.tsx`**: `antialias: !lite`, `powerPreference: lite ? "low-power" : "default"` y `renderer.setPixelRatio(getOptimalPixelRatio(lite))` (`≤ 1.25` en móvil/gama baja, `≤ 2` en escritorio).
- **`Symbol3D.tsx` y `CoinsLayer.tsx`**: `antialias: !lowPower` y `powerPreference: lowPower ? "low-power" : "default"`.
