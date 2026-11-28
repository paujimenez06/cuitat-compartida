import type { ColectivoId, IndicatorId, NeedId } from '../core/contracts';

export const GROUP_LABELS: Record<ColectivoId, string> = {
  joves: 'Joves', gent_gran: 'Gent gran', families: 'Famílies', comerciants: 'Comerciants',
  dones_nit: 'Dones de nit', mobilitat_reduida: 'Mobilitat reduïda', nouvinguts: 'Nouvinguts', estudiants: 'Estudiants',
};
export const INDICATOR_LABELS: Record<IndicatorId, string> = {
  coexistence: 'Convivència', perceivedSafety: 'Seguretat percebuda', noise: 'Soroll', cleanliness: 'Neteja',
  mobility: 'Mobilitat', inclusion: 'Inclusió', publicSpaceUse: "Ús de l'espai públic", activity: 'Activitat', cost: 'Cost',
};
export const NEED_LABELS: Record<NeedId, string> = {
  quiet: 'Tranquil·litat', safety: 'Seguretat', activity: 'Activitat', accessibility: 'Accessibilitat', cleanliness: 'Neteja', mobility: 'Mobilitat',
};
