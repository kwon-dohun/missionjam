import { test } from 'node:test'
import assert from 'node:assert/strict'
import { normalizeLink } from '../lib/formats'
test('Only canonical video and repository links are exposed', () => {
  assert.equal(
    normalizeLink('https://youtu.be/abcdefghijk?x=2', 'video'),
    'https://www.youtube.com/watch?v=abcdefghijk',
  )
  assert.equal(
    normalizeLink('https://github.com/example/art?raw=1', 'source'),
    'https://github.com/example/art',
  )
  assert.equal(
    normalizeLink('https://example.com/shorts/abcdefghijk', 'video'),
    '',
  )
  assert.equal(normalizeLink('javascript:alert(1)', 'web'), '')
  assert.equal(normalizeLink('https://user@example.com', 'web'), '')
})
