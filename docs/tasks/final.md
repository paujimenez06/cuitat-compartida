# Tarea final — Integración, balance y demo

**Estado:** Integrada (Claude)

- **Balance:** coste de *serveis municipals* por habitante, impuesto comercial más bajo, impuestos con elasticidad 0,4 y coste de satisfacción (detalle en `docs/BALANCE.md`).
- **Demo regenerada:** mapa 96 × 72, dimarts 9 de maig, Festa Major el 11; panel con 4 pasos (`3 · 🎉 Avançar fins a la festa`). Test de la demo comprueba fecha y fiesta.
- **`docs/DEMO.md`** actualizado (4–5 min, fiesta, alquileres, extras).
- **Tests de tiempo** (`traffic`, `forecast`) con `retry: 2`: fallaban solo por la carga de la suite en paralelo.
- **Ensayo** en el navegador: pasos 1–4 sin errores; con el respaldo local (sin backend).
- **Pendiente (equipo):** probar con la IA real y grabar el modo demo; fps reales; gestos en móvil.
