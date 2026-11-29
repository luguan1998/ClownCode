import { describe, expect, test } from 'bun:test'
import { parseJsonWithRepair, repairJsonText } from './jsonRepair.js'

describe('repairJsonText', () => {
  test('leaves valid JSON unchanged', () => {
    const raw = '{"command":"ls -la","n":1}'
    expect(repairJsonText(raw)).toBe(raw)
  })

  test('escapes raw newlines and tabs inside strings', () => {
    const raw = '{"command":"line1\nline2\tend"}'
    const repaired = repairJsonText(raw)
    expect(repaired).toBe('{"command":"line1\\nline2\\tend"}')
    expect(JSON.parse(repaired)).toEqual({ command: 'line1\nline2\tend' })
  })

  test('escapes other raw control characters as unicode', () => {
    const raw = '{"text":"a\u0001b"}'
    const repaired = repairJsonText(raw)
    expect(repaired).toBe('{"text":"a\\u0001b"}')
    expect(JSON.parse(repaired)).toEqual({ text: 'a\u0001b' })
  })

  test('doubles invalid escape characters', () => {
    const raw = '{"regex":"\\d+"}'
    const repaired = repairJsonText(raw)
    expect(repaired).toBe('{"regex":"\\\\d+"}')
    expect(JSON.parse(repaired)).toEqual({ regex: '\\d+' })
  })

  test('preserves valid escapes and unicode escapes', () => {
    const raw = '{"a":"\\u0041\\n\\"\\\\"}'
    expect(repairJsonText(raw)).toBe(raw)
  })

  test('does not touch control characters outside strings', () => {
    const raw = '{\n  "a": 1\n}'
    expect(repairJsonText(raw)).toBe(raw)
  })

  test('escapes a lone trailing backslash', () => {
    const raw = '{"a":"x\\'
    expect(repairJsonText(raw)).toBe('{"a":"x\\\\')
  })
})

describe('parseJsonWithRepair', () => {
  test('parses valid JSON directly', () => {
    const result = parseJsonWithRepair('{"a":1}')
    expect(result).toEqual({ ok: true, value: { a: 1 } })
  })

  test('parses JSON after repairing raw control characters', () => {
    const result = parseJsonWithRepair('{"command":"echo hi\nls"}')
    expect(result).toEqual({ ok: true, value: { command: 'echo hi\nls' } })
  })

  test('parses JSON after repairing invalid escapes', () => {
    const result = parseJsonWithRepair('{"pattern":"\\d+"}')
    expect(result).toEqual({ ok: true, value: { pattern: '\\d+' } })
  })

  test('distinguishes valid null from parse failure', () => {
    expect(parseJsonWithRepair('null')).toEqual({ ok: true, value: null })
    expect(parseJsonWithRepair('{"a":')).toEqual({ ok: false })
  })

  test('does not invent missing structure', () => {
    expect(parseJsonWithRepair('{"a":1')).toEqual({ ok: false })
  })
})
