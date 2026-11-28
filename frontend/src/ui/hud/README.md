# Status bar (task 022)

`StatusBar.ts` draws the always-visible city information in a dark glass row: current milestone and progress, money/income (tax panel), population, happiness, date/period (festival panel), four speed buttons, notices count and menu. `status-bar.css` fixes the border-box height at 44px, or 40px at viewport widths up to 900px. The date shortens to `Dt 9/5` on mobile; its accessible name and tooltip keep the period and full date. Only active festivals or those within seven days receive 🎉.

Milestones use `engine/milestones.ts`, including the real configured next population threshold. Demand remains an optional ignored update argument for call compatibility, while task 023 mounts it in the Zones drawer. `PanelTabs.ts` remains available as a legacy module, but GameUI no longer mounts it.

At mobile widths the milestone lives in its panel, accessible from the menu footer. Population hides before the date as width decreases. A measured overflow fallback drops milestone, population and date in that order when long numbers need space; money, happiness, notices, menu and speed remain. Resizing updates the date and recalculates fit; destruction removes the resize listener.

GameUI only wires components and providers. New panels use `PanelContext.open(kind, title, { icon, subtitle })`, which delegates to the existing single `PanelHost`:

- `../panels/MenuPanel.ts`: eight primary actions (mandate, indicators, exploratory walk, skip to night/morning, save, new game, settings, help). Settings contains the existing graphics-quality action; help documents UI-SPEC keyboard/mouse and touch controls. New game still uses the existing confirmation panel. An optional aiHelp callback can add the task 031 «Com funciona la IA» link inside Help when GameUI.showAiHelp() is integrated. Progress and a temporary layers shortcut are separate footer links.
- `../panels/NoticesPanel.ts`: combines the existing `conflicts` provider (including incidents and petitions) and the `feed` provider below it. `noticeCount` counts active conflicts, active incidents and unaddressed petitions. Open content refreshes on civic-state changes or `feedPosted`, without reopening the host. `GameUI.showNotices()` is the public entry for bell clicks and task 026 conflict toasts.
- `../panels/MilestonePanel.ts`: shows the next target, required happiness balance and blocking groups from the engine, the configured unlocks and incoming neighbours. It refreshes while open without awarding milestones.

`status-bar.test.ts` runs in happy-dom. Run `npm run build` and `npm test` from `frontend/`. Real Chrome viewport checks, geometry measurements and screenshots are recorded in `docs/tasks/022-barra-estado-menu-avisos.md`. No dependencies or shared contracts are added.
