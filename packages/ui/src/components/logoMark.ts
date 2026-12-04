/**
 * The Detaileed mark, a polishing pad in motion: a ring with a spiral inside, drawn as strokes on a 24×24 grid.
 * Strokes take the given colour, so the mark works on any background. Below {@link MARK_DETAIL_MIN_SIZE} px the
 * innermost turn is left out, so the small mark (favicons, footers) stays legible.
 */
const MARK_SHAPES = {
  strokeWidth: 2,
  ring: { cx: 12, cy: 12, r: 9.5 },
  spiral: 'M12 6.5a5.5 5.5 0 1 1-5.5 5.5',
  core: 'M12 9.5a2.5 2.5 0 1 1-2.5 2.5',
} as const;

/** Smallest size in px that still draws the innermost turn of the spiral. */
const MARK_DETAIL_MIN_SIZE = 20;

export { MARK_SHAPES, MARK_DETAIL_MIN_SIZE };

/**
 * The small mark as a standalone SVG document, e.g. for a favicon (`data:image/svg+xml,…` or a file in `public/`).
 * `color` is any CSS colour; `currentColor` (the default) is black in most favicon renderers.
 */
export function logoMarkSvg(color = 'currentColor'): string {
  const { strokeWidth, ring, spiral } = MARK_SHAPES;
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">' +
    `<g fill="none" stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round">` +
    `<circle cx="${ring.cx}" cy="${ring.cy}" r="${ring.r}"/>` +
    `<path d="${spiral}"/>` +
    '</g></svg>'
  );
}
