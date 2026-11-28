// Task 029: "Accessibilitat" controls inside ☰ → Ajustos.
import { element } from '../common';
import { button } from '../shared';
import { ACCESSIBLE_MODE, DEFAULT_A11Y, applyA11y, isAccessibleMode, loadA11y, saveA11y, type A11ySettings, type TextScale } from './a11y';
import './settings.css';

/** Fill `container` with the accessibility settings; every change is applied and saved at once. */
export function fillAccessibility(container: HTMLElement): void {
  const section = element('section', 'a11y-settings');
  section.setAttribute('aria-label', 'Accessibilitat');
  const render = (): void => {
    const settings = loadA11y();
    const set = (next: A11ySettings): void => { saveA11y(next); applyA11y(next); render(); };
    const mode = button(isAccessibleMode(settings) ? '✓ Mode accessible activat' : 'Mode accessible (1 clic)', 'a11y-mode game-primary',
      () => set(isAccessibleMode(settings) ? { ...DEFAULT_A11Y } : { ...ACCESSIBLE_MODE }));
    mode.setAttribute('aria-pressed', String(isAccessibleMode(settings)));
    mode.title = 'Text més gran, alt contrast i menys moviment alhora';

    const sizes = element('div', 'a11y-sizes'); sizes.setAttribute('role', 'group'); sizes.setAttribute('aria-label', 'Mida del text');
    for (const size of [100, 115, 130] as TextScale[]) {
      const option = button(`${size} %`, '', () => set({ ...settings, text: size }));
      option.setAttribute('aria-pressed', String(settings.text === size));
      sizes.append(option);
    }
    const toggle = (label: string, key: 'contrast' | 'motion'): HTMLButtonElement => {
      const node = button(`${label}: ${settings[key] ? 'Sí' : 'No'}`, 'a11y-switch', () => set({ ...settings, [key]: !settings[key] }));
      node.setAttribute('role', 'switch'); node.setAttribute('aria-checked', String(settings[key]));
      return node;
    };
    section.replaceChildren(element('h3', '', 'Accessibilitat'), mode,
      element('p', 'a11y-label', 'Mida del text'), sizes, toggle('Alt contrast', 'contrast'), toggle('Reduir moviment', 'motion'),
      element('p', 'cc-note', 'Es desa en aquest dispositiu. «Reduir moviment» també s’activa sol si el sistema ho demana.'));
  };
  render();
  container.append(section);
}
