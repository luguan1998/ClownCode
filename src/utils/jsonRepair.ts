/**
 * Best-effort JSON repair for model-generated tool arguments.
 *
 * Weak models sometimes emit string literals containing raw control
 * characters (literal newlines/tabs) or invalid escape sequences. Strict
 * JSON.parse rejects both, which would otherwise turn a usable tool call
 * into `{}` and fail the tool. This repair pass mirrors the approach used
 * by pi's `repairJson`:
 *
 *   - escape raw control characters inside strings
 *   - double backslashes before invalid escape characters
 *
 * It is intentionally conservative: it only touches characters that are
 * illegal in JSON strings and never invents missing structure. Callers that
 * need truncated-JSON recovery should layer their own suffix repair on top.
 */

const VALID_JSON_ESCAPES = new Set(['"', '\\', '/', 'b', 'f', 'n', 'r', 't', 'u'])

function isControlCharacter(char: string): boolean {
  const codePoint = char.codePointAt(0)
  return codePoint !== undefined && codePoint >= 0x00 && codePoint <= 0x1f
}

function escapeControlCharacter(char: string): string {
  switch (char) {
    case '\b':
      return '\\b'
    case '\f':
      return '\\f'
    case '\n':
      return '\\n'
    case '\r':
      return '\\r'
    case '\t':
      return '\\t'
    default:
      return `\\u${char.codePointAt(0)?.toString(16).padStart(4, '0') ?? '0000'}`
  }
}

/**
 * Repair raw control characters and invalid escapes inside JSON strings.
 * Text outside string literals is left untouched. Returns the input
 * unchanged when it is already well-formed.
 */
export function repairJsonText(raw: string): string {
  let repaired = ''
  let inString = false

  for (let index = 0; index < raw.length; index++) {
    const char = raw[index]

    if (!inString) {
      repaired += char
      if (char === '"') {
        inString = true
      }
      continue
    }

    if (char === '"') {
      repaired += char
      inString = false
      continue
    }

    if (char === '\\') {
      const nextChar = raw[index + 1]
      if (nextChar === undefined) {
        // Lone trailing backslash — escape it so the string can still close.
        repaired += '\\\\'
        continue
      }

      if (nextChar === 'u') {
        const unicodeDigits = raw.slice(index + 2, index + 6)
        if (/^[0-9a-fA-F]{4}$/.test(unicodeDigits)) {
          repaired += `\\u${unicodeDigits}`
          index += 5
          continue
        }
      }

      if (VALID_JSON_ESCAPES.has(nextChar)) {
        repaired += `\\${nextChar}`
        index += 1
        continue
      }

      repaired += '\\\\'
      continue
    }

    repaired += isControlCharacter(char) ? escapeControlCharacter(char) : char
  }

  return repaired
}

export type JsonRepairResult<T> =
  | { ok: true; value: T }
  | { ok: false }

/**
 * Parse JSON, falling back to {@link repairJsonText} once. Returns a
 * result object so a legitimate `null` can be distinguished from failure.
 */
export function parseJsonWithRepair<T = unknown>(
  raw: string,
): JsonRepairResult<T> {
  try {
    return { ok: true, value: JSON.parse(raw) as T }
  } catch {
    const repaired = repairJsonText(raw)
    if (repaired !== raw) {
      try {
        return { ok: true, value: JSON.parse(repaired) as T }
      } catch {
        // fall through
      }
    }
    return { ok: false }
  }
}
