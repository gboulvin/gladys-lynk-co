import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults, with empty credentials', () => {
  assert.deepEqual(normalizeConfig(), { ...DEFAULT_CONFIG, email: '', password: '' });
});

test('normalizeConfig trims the e-mail and keeps the password untouched', () => {
  const config = normalizeConfig({ email: ' me@example.com ', password: ' p ' });
  assert.equal(config.email, 'me@example.com');
  assert.equal(config.password, ' p ');
});

test('normalizeConfig coerces the interval and never goes under a minute', () => {
  assert.equal(normalizeConfig({ poll_frequency: '600' }).poll_frequency, 600);
  assert.equal(normalizeConfig({ poll_frequency: 10 }).poll_frequency, 60);
  assert.equal(normalizeConfig({ poll_frequency: 'abc' }).poll_frequency, 300);
});
