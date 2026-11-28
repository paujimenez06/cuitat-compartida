# Instrucciones para Codex

Eres un agente de programación en el proyecto **Ciutat Compartida** (HackEPS 2026).
Otro agente (Claude) hace de **integrador y supervisor**: escribe las tareas, revisa tu trabajo y decide qué se integra.

## Antes de empezar cualquier tarea
1. Lee `CLAUDE.md`: son las reglas del proyecto y **también se aplican a ti** (stack, estructura, reglas de trabajo).
2. Lee `docs/GDD.md`: es la especificación completa del juego.
3. Lee el archivo de la tarea que te han pedido en `docs/tasks/` (por ejemplo `docs/tasks/001-contratos-y-esqueleto.md`).

## Cómo trabajar
- Haz **solo** lo que pide la tarea, y **solo** en las carpetas que la tarea indica. Si ves algo mejorable fuera de la tarea, anótalo en el informe, no lo cambies.
- Si la tarea es ambigua, elige la opción más sencilla que cumpla el GDD y explica la decisión en el informe.
- No cambies `frontend/src/core/` ni `backend/app/schemas.py` salvo que la tarea lo pida explícitamente. Si necesitas un cambio de contrato, escríbelo en `docs/CONTRACT_REQUESTS.md` y sigue con un mock.
- No añadas dependencias que no estén en `CLAUDE.md` o en la tarea sin justificarlo en el informe.
- Nunca escribas claves de API en el código ni en git. La clave solo va en `backend/.env` (que está en `.gitignore`).
- Código y comentarios en inglés. Textos del juego en catalán.

## Al terminar
1. Comprueba los **criterios de aceptación** de la tarea uno por uno (`npm run build`, `pytest`, etc.).
2. Rellena la sección **"Informe de Codex"** al final del archivo de la tarea:
   - qué has hecho (lista de archivos creados o cambiados);
   - qué comandos has ejecutado y su resultado;
   - decisiones que has tomado y por qué;
   - qué no has podido hacer o dudas.
3. **No hagas commit en `main`.** Trabaja en una rama `task/NNN-nombre-corto` (o, si trabajas en la nube, abre un pull request con el título `task NNN: …`). El supervisor revisa el diff y lo integra.
