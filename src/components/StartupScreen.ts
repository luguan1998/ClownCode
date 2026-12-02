/**
 * OpenClaude startup screen — purple cat-eared crab mascot, tagline and
 * provider info box. Called once at CLI startup before the Ink UI renders.
 *
 * Addresses: https://github.com/Gitlawb/openclaude/issues/55
 */

import { isLocalProviderUrl, resolveProviderRequest } from '../services/api/providerConfig.js'
import { getLocalOpenAICompatibleProviderLabel } from '../utils/providerDiscovery.js'
import { getSettings_DEPRECATED } from '../utils/settings/settings.js'
import { parseUserSpecifiedModel } from '../utils/model/model.js'
import { isOpenAIShimEnabled } from '../utils/model/providers.js'
import { CRAB_COLS, CRAB_ROWS, crabCell, type Rgb } from './LogoV2/crabArt.js'

declare const MACRO: { VERSION: string; DISPLAY_VERSION?: string }

const ESC = '\x1b['
const RESET = `${ESC}0m`
const DIM = `${ESC}2m`

type RGB = [number, number, number]
const rgb = (r: number, g: number, b: number) => `${ESC}38;2;${r};${g};${b}m`
const ansiFg = ([r, g, b]: Rgb) => `${ESC}38;2;${r};${g};${b}m`
const ansiBg = ([r, g, b]: Rgb) => `${ESC}48;2;${r};${g};${b}m`

// ─── Colors ───────────────────────────────────────────────────────────────────

const ACCENT: RGB = [168, 85, 247]
const CREAM: RGB = [220, 195, 170]
const DIMCOL: RGB = [120, 100, 82]
const BORDER: RGB = [100, 80, 65]

// ─── Startup mascot ───────────────────────────────────────────────────────────

/** One terminal line of the purple cat-eared crab, painted with ANSI SGR. */
function paintCrabLine(row: number): string {
  let out = ''
  for (let col = 0; col < CRAB_COLS; col++) {
    const { char, fg, bg } = crabCell(row, col)
    // Reset before every cell: a background set for a two-tone cell must not
    // bleed into the next (transparent) cell.
    out += RESET
    if (char === ' ') {
      out += ' '
      continue
    }
    out += ansiFg(fg!)
    if (bg) out += ansiBg(bg)
    out += char
  }
  return out + RESET
}

// ─── Provider detection ───────────────────────────────────────────────────────

export function detectProvider(modelOverride?: string): { name: string; model: string; baseUrl: string; isLocal: boolean } {
  // OpenClaude: the OpenAI-compatible shim is the default transport.
  if (isOpenAIShimEnabled()) {
    const rawModel =
      modelOverride ||
      process.env.OPENAI_MODEL ||
      process.env.ANTHROPIC_MODEL ||
      'gpt-4o'
    const resolvedRequest = resolveProviderRequest({ model: rawModel })
    const baseUrl = resolvedRequest.baseUrl
    const isLocal = isLocalProviderUrl(baseUrl)
    let displayModel = resolvedRequest.resolvedModel
    if (resolvedRequest.reasoning?.effort) {
      displayModel = `${displayModel} (${resolvedRequest.reasoning.effort})`
    }
    return {
      name: isLocal
        ? getLocalOpenAICompatibleProviderLabel(baseUrl)
        : 'OpenAI-compatible',
      model: displayModel,
      baseUrl,
      isLocal,
    }
  }

  // Native Anthropic SDK path (CLAUDE_CODE_USE_OPENAI=0).
  const settings = getSettings_DEPRECATED() || {}
  const modelSetting =
    modelOverride ||
    settings.model ||
    process.env.ANTHROPIC_MODEL ||
    process.env.CLAUDE_MODEL ||
    'claude-sonnet-4-6'
  const resolvedModel = parseUserSpecifiedModel(modelSetting)
  const baseUrl = process.env.ANTHROPIC_BASE_URL ?? ''
  const isLocal = isLocalProviderUrl(baseUrl)
  return { name: 'Anthropic-compatible', model: resolvedModel, baseUrl, isLocal }
}

// ─── Box drawing ──────────────────────────────────────────────────────────────

function boxRow(content: string, width: number, rawLen: number): string {
  const pad = Math.max(0, width - 2 - rawLen)
  return `${rgb(...BORDER)}\u2502${RESET}${content}${' '.repeat(pad)}${rgb(...BORDER)}\u2502${RESET}`
}

// ─── Main ─────────────────────────────────────────────────────────────────────

export function printStartupScreen(modelOverride?: string): void {
  // Skip in non-interactive / CI / print mode
  if (process.env.CI || !process.stdout.isTTY) return

  const p = detectProvider(modelOverride)
  const W = 62
  const out: string[] = []

  out.push('')

  // Purple cat-eared crab mascot
  for (let i = 0; i < CRAB_ROWS; i++) {
    out.push(`  ${paintCrabLine(i)}`)
  }

  out.push('')

  // Tagline
  out.push(`  ${rgb(...ACCENT)}\u2726${RESET} ${rgb(...CREAM)}Any model. Every tool. Zero limits.${RESET} ${rgb(...ACCENT)}\u2726${RESET}`)
  out.push('')

  // Provider info box
  out.push(`${rgb(...BORDER)}\u2554${'\u2550'.repeat(W - 2)}\u2557${RESET}`)

  const lbl = (k: string, v: string, c: RGB = CREAM): [string, number] => {
    const padK = k.padEnd(9)
    return [` ${DIM}${rgb(...DIMCOL)}${padK}${RESET} ${rgb(...c)}${v}${RESET}`, ` ${padK} ${v}`.length]
  }

  const provC: RGB = p.isLocal ? [130, 175, 130] : ACCENT
  let [r, l] = lbl('Provider', p.name, provC)
  out.push(boxRow(r, W, l))
  ;[r, l] = lbl('Model', p.model)
  out.push(boxRow(r, W, l))
  const ep = p.baseUrl.length > 38 ? p.baseUrl.slice(0, 35) + '...' : p.baseUrl
  ;[r, l] = lbl('Endpoint', ep)
  out.push(boxRow(r, W, l))

  out.push(`${rgb(...BORDER)}\u2560${'\u2550'.repeat(W - 2)}\u2563${RESET}`)

  const sC: RGB = p.isLocal ? [130, 175, 130] : ACCENT
  const sL = p.isLocal ? 'local' : 'cloud'
  const sRow = ` ${rgb(...sC)}\u25cf${RESET} ${DIM}${rgb(...DIMCOL)}${sL}${RESET}    ${DIM}${rgb(...DIMCOL)}Ready \u2014 type ${RESET}${rgb(...ACCENT)}/help${RESET}${DIM}${rgb(...DIMCOL)} to begin${RESET}`
  const sLen = ` \u25cf ${sL}    Ready \u2014 type /help to begin`.length
  out.push(boxRow(sRow, W, sLen))

  out.push(`${rgb(...BORDER)}\u255a${'\u2550'.repeat(W - 2)}\u255d${RESET}`)
  out.push(`  ${DIM}${rgb(...DIMCOL)}openclaude ${RESET}${rgb(...ACCENT)}v${MACRO.DISPLAY_VERSION ?? MACRO.VERSION}${RESET}`)
  out.push('')

  process.stdout.write(out.join('\n') + '\n')
}
