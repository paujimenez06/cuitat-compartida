# Prompts para Codex — tanda IPO (021–033)

Lista de tareas, olas y archivos de cada una: [`docs/tasks/README.md`](tasks/README.md).

## 1. Preparar la carpeta de cada tarea (Pau, en la terminal)
Una carpeta (worktree) y una rama por tarea, siempre desde `main` actualizado:

```bash
cd ~/hackeps/cuitat-compartida && git pull
```

```bash
git worktree add -b task/021-ui-componentes ~/hackeps/cuitat-021 main
```

Para compilar sin reinstalar (todas **menos 021 y 032**, que cambian dependencias y hacen `npm install` de verdad):

```bash
ln -sfn ../../cuitat-compartida/frontend/node_modules ~/hackeps/cuitat-021/frontend/node_modules
```

Ramas: `task/021-ui-componentes`, `task/022-barra-estado`, `task/023-herramientas`, `task/024-capas`, `task/025-paneles`, `task/026-avisos`, `task/027-camara`, `task/028-mapa-luz`, `task/029-accesibilitat`, `task/030-ritme`, `task/031-ia-transparent`, `task/032-tests-ui`, `task/033-rendiment`.

## 2. Prompt para pegar en Codex (uno por tarea)
Abre Codex **en la carpeta de la tarea** (`~/hackeps/cuitat-NNN`) y pega, cambiando `NNN-…`:

> Haz la tarea `docs/tasks/NNN-….md` siguiendo `AGENTS.md` y `CLAUDE.md`. Estás en la carpeta `~/hackeps/cuitat-NNN`, en la rama `task/NNN-…`: no cambies de rama ni hagas commit en `main`. Toca solo las carpetas permitidas de la tarea; si necesitas algo de fuera, anótalo en el informe. Cuando acabes, comprueba los criterios de aceptación uno a uno (`npm run build` y `npm test` en `frontend/`), rellena la sección "Informe de Codex" del archivo de la tarea y haz commit en la rama con mensajes cortos (`ui: …`, `render: …`).

## 3. Orden recomendado

| Ola | Lanzar a la vez | Esperar a |
|---|---|---|
| **1** | **021** y **028** | — |
| **2** | **022, 023, 024, 025, 026, 027** | 021 y 028 integradas en `main` |
| **3** | **030** y **031** | toda la ola 2 integrada |
| **4** | **029** y **033** (+ **032**, que se escribe ya pero se integra la última) | ola 3 integrada |

- Si no hay tantas sesiones de Codex a la vez, prioridad dentro de la ola 2: **025 → 024 → 022 → 023 → 026 → 027** (las que más arreglan hallazgos graves: H4, H1).
- En la ola 2, integrar las que tocan `app.ts` en este orden: **024 → 026 → 027**.

## 4. Después de cada tarea
Avisa a Claude: *"Codex ha acabado la NNN en `~/hackeps/cuitat-NNN`"*. Claude revisa el diff, ejecuta los criterios, escribe la revisión y la integra en `main` (o pide cambios en el mismo archivo de la tarea, y vuelves a lanzar el prompt del punto 2 añadiendo *"Atiende la sección «Cambios pedidos»"*).
Si Codex dice que no hay cambios, mira en `/private/tmp/...`: a veces trabaja en una copia temporal.
