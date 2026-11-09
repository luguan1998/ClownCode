import { afterEach, expect, test } from 'bun:test'
import { getToolSearchMode } from './toolSearch.js'

const TOUCHED_ENV = [
  'CLAUDE_CODE_USE_OPENAI',
  'CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS',
  'ENABLE_TOOL_SEARCH',
] as const

const originalEnv = Object.fromEntries(
  TOUCHED_ENV.map(key => [key, process.env[key]]),
)

afterEach(() => {
  for (const key of TOUCHED_ENV) {
    const value = originalEnv[key]
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
})

test('OpenAI shim always disables tool search, even when betas are opted in', () => {
  process.env.CLAUDE_CODE_USE_OPENAI = '1'
  process.env.CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS = 'false'
  process.env.ENABLE_TOOL_SEARCH = 'true'

  expect(getToolSearchMode()).toBe('standard')
})

test('OpenAI shim stays standard when ENABLE_TOOL_SEARCH is auto', () => {
  process.env.CLAUDE_CODE_USE_OPENAI = '1'
  process.env.CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS = 'false'
  process.env.ENABLE_TOOL_SEARCH = 'auto'

  expect(getToolSearchMode()).toBe('standard')
})

test('native Anthropic path still honours tool search', () => {
  process.env.CLAUDE_CODE_USE_OPENAI = '0'
  process.env.CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS = 'false'
  delete process.env.ENABLE_TOOL_SEARCH

  expect(getToolSearchMode()).toBe('tst')
})
