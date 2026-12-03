import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["src/**/*.test.ts"],
    // Las suites reemplazan `fetch`, `setTimeout` y variables de entorno:
    // se restauran entre pruebas.
    unstubGlobals: true,
    unstubEnvs: true,
  },
});
