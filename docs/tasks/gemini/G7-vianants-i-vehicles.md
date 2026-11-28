# G7 — Peatones, bicis, coches y buses con más gracia

**Archivos:** crea `frontend/src/render/agents.ts` (nuevo) y cambia **solo** la función `agentParts` de `frontend/src/render/models.ts` para que delegue en la tuya (igual que hiciste en G5 con los landmarks). Nada más.

## Problema
Los agentes son un cilindro con una bola (peatón) o una caja (coche/bus). Se ven pobres al acercar la cámara.

## Qué hacer
- **Peatón:** piernas (2 cajas finas), cuerpo con el color de su colectivo (`GROUP_COLORS`, como ahora), cabeza, brazos. Variedad por `agent.id` (hash): algunos con mochila, bolsa de la compra o paraguas cerrado; tonos de piel y de pelo variados (sin asociar ninguno a un colectivo).
- **Bici:** dos ruedas (cilindros finos de canto), cuadro, ciclista.
- **Coche:** carrocería, cabina con cristales, 4 ruedas; 5–6 colores según `agent.id`.
- **Bus urbano:** largo, con franja de color, ventanas en fila, puertas y ruedas. Que se distinga claramente de un coche.
- Siguen mirando hacia `agent.heading` y respetan la altura del puente (mira cómo lo hace el código actual).
- **Rendimiento:** son hasta 150 agentes con `InstancedMesh`. Máximo **8 piezas por peatón, 8 por bici, 10 por coche y 14 por bus**.

## Cómo probar
`npm run dev -- --port 5190 --bypass-lock` → `http://localhost:5190/?demo`, velocidad ▶▶▶ y acerca la cámara a una calle con gente. También `http://localhost:5190/?fixture=city&n=400` para ver muchos agentes a la vez. `npm run build` y `npm test` sin errores. Captura en `docs/tasks/img/G7-agents.png`.

## Informe
*(Rellenar al terminar.)*
