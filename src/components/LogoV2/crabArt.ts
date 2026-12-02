/**
 * Purple cat-eared crab — the ClownCode startup mascot.
 *
 * Drawn the same way the original Claude Code crab is: a fine pixel grid
 * composited 2x2 per terminal cell with quadrant block characters
 * (▘▝▖▗▙▛▜▟▀▄▐▌█). That keeps the crab compact (9 cols x 4 rows incl. ears)
 * and gives it the same silhouette as the original.
 *
 * Cat ears are right triangles in the fine grid, with the right angle on the
 * outer-bottom corner and the inner-top quadrant cut away. Because the crab
 * is 17 fine pixels wide (odd), the right ear sits half a cell right of a cell
 * boundary; it is mirrored exactly from the left ear, so it renders as a
 * two-cell composite (▗▌) instead of a single ▟.
 *
 * CRAB_PIXELS holds fine pixels (17 cols x 8 rows), '.' is transparent.
 *   p = purple body and ears, k = eyes
 */

export type Rgb = [number, number, number]

export const CRAB_COLORS: Record<string, Rgb> = {
  p: [168, 85, 247], // purple body and ears
  k: [26, 26, 26], // eyes
}

const CRAB_PIXELS = [
  '..p...........p..', // ear tips
  '..pp.........pp..', // ear bases
  '..ppppppppppppp..', // head top
  '..ppkpppppppkpp..', // eyes
  'ppppppppppppppppp', // arms
  '..ppppppppppppp..', // body
  '..p.p.......p.p..', // feet
  '.................',
]

/** Quadrant char by bitmask: bit0 TL, bit1 TR, bit2 BL, bit3 BR. */
const QUADRANT_CHARS = [
  ' ', '▘', '▝', '▀',
  '▖', '▌', '▞', '▛',
  '▗', '▚', '▐', '▜',
  '▄', '▙', '▟', '█',
]

export const CRAB_PIXEL_WIDTH = CRAB_PIXELS[0]!.length
export const CRAB_PIXEL_HEIGHT = CRAB_PIXELS.length
export const CRAB_COLS = Math.ceil(CRAB_PIXEL_WIDTH / 2)
export const CRAB_ROWS = Math.ceil(CRAB_PIXEL_HEIGHT / 2)

export type CrabCell = {
  /** Quadrant block character for this cell. */
  char: string
  /** Foreground color for the filled quadrants. */
  fg?: Rgb
  /** Background color for the empty quadrants (two-tone cells only). */
  bg?: Rgb
}

function pixelColor(row: number, col: number): Rgb | undefined {
  const key = CRAB_PIXELS[row]?.[col]
  return key ? CRAB_COLORS[key] : undefined
}

/**
 * One terminal cell: the 2x2 fine-pixel block at (row, col). Cells carry at
 * most two colors, so one char + fg/bg fully describes them.
 */
export function crabCell(row: number, col: number): CrabCell {
  const colors = [
    pixelColor(row * 2, col * 2), // TL
    pixelColor(row * 2, col * 2 + 1), // TR
    pixelColor(row * 2 + 1, col * 2), // BL
    pixelColor(row * 2 + 1, col * 2 + 1), // BR
  ]
  const defined = colors.filter((c): c is Rgb => c !== undefined)
  if (defined.length === 0) return { char: ' ' }

  // Prefer the body color as foreground so two-tone cells split cleanly.
  const fg = defined.includes(CRAB_COLORS.p!) ? CRAB_COLORS.p! : defined[0]!
  let mask = 0
  for (let q = 0; q < 4; q++) {
    if (colors[q] === fg) mask |= 1 << q
  }
  const bg = defined.find(c => c !== fg)
  return { char: QUADRANT_CHARS[mask]!, fg, bg }
}

export function rgbToHex([r, g, b]: Rgb): string {
  return `#${[r, g, b].map(v => v.toString(16).padStart(2, '0')).join('')}`
}
