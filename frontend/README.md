Vite + strict TypeScript + Three.js scaffold. Use Node 22.12+, 24 or 26+ (Vitest 5 requirement). Run `npm install`, `npm run dev -- --host`, `npm run build`, and `npm test`. `src/main.ts` is only a green-plane smoke scene; no game simulation is implemented.


## Tests de interfaz en navegador (tarea 032)
Miden las métricas de `docs/ipo/IPO.md` §5 en un navegador real (tamaños, solapes, área visible del mapa).

```bash
npm run test:e2e
```

- Usa el **Chrome instalado** (`channel: 'chrome'`); arranca Vite solo en el puerto 5199.
- Sin Chrome: `npx playwright install chromium` y `PW_CHANNEL=chromium npm run test:e2e`.
- Capturas de cada test en `e2e/__screenshots__/` (no se suben a git). `npm test` (Vitest) no los ejecuta.
