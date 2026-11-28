// Line icons for the build dock (24 × 24, stroke = currentColor). Original drawings, decorative only:
// every button that shows one also has a visible or aria label.

const PATHS: Record<string, string> = {
  // Road seen from above: two kerbs and a dashed centre line.
  roads: '<path d="M4 3v18M20 3v18"/><path d="M12 4v3M12 10.5v3M12 17v3"/>',
  // Zoning grid: three painted plots.
  zones: '<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="8" rx="1" fill="currentColor" fill-opacity=".35"/><rect x="3" y="13" width="8" height="8" rx="1" fill="currentColor" fill-opacity=".35"/><rect x="13" y="13" width="8" height="8" rx="1"/>',
  // Public building with columns.
  services: '<path d="M3 9 12 4l9 5"/><path d="M4 20h16M5 9.5v8M9.7 9.5v8M14.3 9.5v8M19 9.5v8"/>',
  // Bench and a tree: street furniture.
  furniture: '<path d="M3 14h10M4 14v5M12 14v5M3 11h10"/><circle cx="18" cy="8" r="3.2"/><path d="M18 11.2V20"/>',
  // Bus front.
  transport: '<rect x="5" y="3" width="14" height="15" rx="2.5"/><path d="M5 11h14M8 18v2.5M16 18v2.5"/><circle cx="8.5" cy="14.5" r=".9" fill="currentColor"/><circle cx="15.5" cy="14.5" r=".9" fill="currentColor"/>',
  // Bell tower (monuments).
  monuments: '<path d="M9 21V9l3-5 3 5v12M6 21h12"/><path d="M9 13h6"/><path d="M12 9.5v1"/>',
  // Document with lines (policies).
  policies: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 11h7M9 14.5h7M9 18h4"/>',
  // Bulldozer blade (demolish).
  demolish: '<path d="M3 17h11v-5H7l-2 3"/><circle cx="6" cy="19" r="1.6"/><circle cx="12" cy="19" r="1.6"/><path d="M14 13l4-4 3 1-1 9h-3"/>',
  // Counter-clockwise arrow (undo).
  undo: '<path d="M9 7H4V2"/><path d="M4.5 7A8 8 0 1 1 6 17.5"/>',
};

/** An inline SVG icon, or null if there is no drawing for this id. */
export function toolIcon(id: string): SVGSVGElement | null {
  const paths = PATHS[id];
  if (!paths) return null;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = paths;
  return svg;
}
