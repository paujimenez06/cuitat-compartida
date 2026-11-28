# Tarea 026 — Avisos en cola con prioridad

**Estado:** Integrada (Codex)
**Ola:** 2 (después de integrar la **021**). En paralelo con 022, 023, 024, 025 y 027.
**Carpeta de trabajo:** `~/hackeps/cuitat-026` · **Rama:** `task/026-avisos`
**Carpetas permitidas:** `frontend/src/ui/notify/` (y su CSS y tests); en `frontend/src/app.ts` **solo** añadir el segundo argumento `{ priority }` a las llamadas `ui.notify(...)` existentes.
**No toques:** el resto de `app.ts` (024 y 027 tocan otros bloques), otras carpetas de `ui/`, `GameUI.ts`.

## Objetivo
Que ningún aviso importante se pierda tapado por otro.
IPO: **D5** (feedback; avisos en cola), **H2** (la recompensa de misión la tapa el aviso de construcción). GDD §15.1 (máximo 2 bocadillos a la vez).

## Qué hacer
1. **`Toasts`** (API de la 021: `push(text, { priority })`):
   - Prioridades: `conflict` > `reward` > `info` (por defecto `info`).
   - **Máximo 2 visibles** a la vez en PC, **1** en móvil (≤ 900 px), arriba en el centro bajo la barra de estado (UI-SPEC §2) o abajo a la izquierda en PC (como en la maqueta).
   - Cada uno dura **4 s**; uno de mayor prioridad se muestra antes que los de menor que esperan; uno igual a otro que ya está en cola no se repite (se fusiona con "×2").
   - Cola máxima de 6; si se llena, se descartan los `info` más viejos.
   - Tocar un aviso lo cierra; los de `conflict` llevan icono ⚠ y al tocarlos abren 🔔 (callback, sin tocar `NoticesPanel`).
   - `role="status"` + `aria-live="polite"`; los de conflicto `aria-live="assertive"`.
2. **`app.ts`:** pon `priority: 'reward'` a misión cumplida e hito alcanzado, y `'conflict'` a lo que avise de conflictos o desplazamientos. El resto se queda en `info`.

## Criterios de aceptación
- [x] `npm run build` y `npm test` pasan.
- [x] Tests puros de la cola (con reloj falso): orden por prioridad; máximo 2 (o 1 en móvil); 4 s; fusión de duplicados; descarte de `info` viejos.
- [x] Test: una recompensa seguida de 3 avisos `info` sigue visible sus 4 s completos.
- [x] `git diff main -- frontend/src/app.ts` solo contiene cambios en llamadas `ui.notify`.

---

## Informe de Codex
### Qué cambia

Los avisos pasan a una cola: dos visibles en PC y uno hasta 900 px, con cuatro
segundos íntegros de lectura. Los pendientes entran por prioridad conflicto,
recompensa e información; las construcciones ya no sustituyen una recompensa.
Los duplicados se agrupan con ×N y tocar un aviso lo cierra.

### Archivos

- `frontend/src/ui/notify/ToastQueue.ts` (nuevo): planificador puro sin DOM,
  reloj inyectable, prioridad/FIFO, límites, duplicados y limpieza de temporizadores.
- `frontend/src/ui/notify/Toasts.ts`: vista DOM estable, límite responsive,
  live regions y callback al tocar conflictos.
- `frontend/src/ui/notify/toasts.css`: tarjetas oscuras bajo la barra, toque/teclado,
  aviso con icono ⚠, colores por prioridad y reducción de movimiento.
- `frontend/src/ui/notify/ToastQueue.test.ts`, `Toasts.test.ts` (nuevos):
  22 casos nuevos, incluyendo conexión del clic al panel del juego.
- `frontend/src/ui/notify/README.md` (nuevo): API, decisiones y cómo probar.
- `frontend/src/app.ts`: exclusivamente segundo argumento `{ priority }` en
  seis llamadas existentes a `ui.notify`, sin alterar mensajes ni lógica exterior.
- `frontend/src/ui/GameUI.ts`: solo creación de Toasts con duración 4000 y
  callback, autorizado en COORDINACION.txt por Claude-021 a las 21:44.
- Este informe. No se editaron PanelHost, NoticesPanel, contratos, dependencias
  ni archivos de otras sesiones; los cambios de 027 llegaron únicamente vía merge.

### Validación y commits

- Antes del commit: `npm run build` correcto y `npm test`: **296 pasan**, una
  omitida previa, en 36 archivos. También pasan los tests heredados de la 021,
  incluido el constructor con duración configurable para pruebas.
- Commit de implementación: `0039a0a` (`ui: queue notices by priority with full visibility timers`).
- `git merge main`: correcto, sin conflictos, merge `2b0f3bb`. Incorpora main
  `5538918`, incluyendo la 027; se conservaron sus cambios de app.ts y GameUI.ts.
- Después del merge: `npm run build` correcto y `npm test`: **311 pasan**,
  **1 omitida previa**, en 38 archivos (2,81 s en la ejecución registrada).
- Build conserva el aviso previo del bundle mayor de 500 kB; no impide compilar.
- `git diff --check`: correcto.
- `git diff main -- frontend/src/app.ts`: solo seis opciones priority añadidas.
  Se comprobó además por script: quitarlas reproduce el archivo de main
  exactamente, byte a byte. Sin cambios de rama ni commits en main.
- El enlace local `frontend/node_modules` ya existía al empezar y queda fuera
  del commit; no se instalaron dependencias nuevas.

### Cobertura y decisiones

- Los cuatro segundos empiezan al entrar en un hueco visible. La prioridad ordena
  los pendientes y nunca interrumpe un aviso en pantalla. La regresión de recompensa
  seguida de tres info pasa tanto con uno como con dos huecos: visible a 3999 ms,
  expirada a 4000 ms. También se comprueban vencimientos escalonados.
- Máximo seis **pendientes**, además de los uno/dos visibles. Al desbordar se
  descarta primero el info pendiente más antiguo. Si todos son importantes, se
  descarta el pendiente más antiguo de menor prioridad; un info entrante nunca
  desplaza una recompensa o conflicto. Los visibles nunca se descartan por exceso.
- Texto idéntico en cola o visible se fusiona con ×N sin reiniciar el reloj.
  Una repetición con prioridad superior promociona la entrada; nunca la degrada.
- Al pasar a móvil se pausa el aviso sobrante y se conserva su tiempo restante;
  el tiempo esperando no cuenta como leído. Volver a PC llena el hueco disponible.
- `role=status`, `aria-live=polite` para info/reward y assertive para conflict;
  botón accesible, icono ⚠ y callback. Se comprueban cierre, fusión sin reemplazar
  nodos, texto seguro con textContent y limpieza de timers/listeners.
- Misiones e hitos usan reward. Interrupción por conflicto, nuevo conflicto,
  protesta, desplazamiento de hogares y demolición que deja casas sin acceso
  usan conflict. El resto conserva info, incluidos errores de validación ordinarios
  recibidos desde convivencia.

### Coordinación y límites

Inicio y consulta anotados al final de `~/hackeps/COORDINACION.txt`. El integrador
respondió a las 21:44 autorizando solo el cableado de Toasts en GameUI.ts y pidió
abrir temporalmente `city.show(ctx, 'conflicts', 'Conflictes')`, con comentario
`TODO(022): this.showNotices()`. Ese callback está implementado y probado.
**Al integrar la 022, Claude-021 sustituye esa llamada por `showNotices()` para
abrir el hub 🔔**, tal como indicó; esta tarea no modifica el panel de otra sesión.

Se intentó comprobación visual con el navegador local, pero la herramienta informó
que no está disponible en este chat. No se generaron capturas ni se afirma QA
visual; los criterios solicitados se comprobaron con pruebas puras de reloj falso,
pruebas DOM happy-dom y build real. El fixture temporal se retiró y el servidor
local de prueba se detuvo. README e informe quedan actualizados para revisión.

## Revisión del supervisor
Revisada e integrada por Claude-021.
- Código correcto: cola pura con reloj inyectable; `app.ts` solo cambia el segundo argumento de `ui.notify`. Nota: en `convivencia` la prioridad se deduce del texto («Nou conflicte:», «📣»); funciona, pero si cambian esos textos hay que revisar esa línea de `app.ts`.
- Comprobado en `main` con `?demo`: tras Terrassa → nit, cola «Terrassa construït» (info), «Brossa…» (info), «⚠ Nou conflicte: Soroll a la plaça de nit» (conflict), «Excrements…» (info); como mucho 2 a la vez y ninguno tapa al otro.
- Pendiente al integrar la 022: cambiar el `TODO(022)` del callback por `this.showNotices()`.
