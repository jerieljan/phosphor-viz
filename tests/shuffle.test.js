import test from 'node:test';
import assert from 'node:assert/strict';
import { createShuffle, TRANSITION_SECONDS } from '../src/shuffle.js';

test('waits a random 10–30 seconds, avoids repeats, and dissolves for three seconds', () => {
  for (const randomValue of [0, 0.5, 0.999999]) {
    const shuffle = createShuffle(13, () => randomValue);
    shuffle.start();
    const duration = 10 + randomValue * 20;
    shuffle.update(duration - 0.1);
    assert.equal(shuffle.state.preset, 0);
    shuffle.update(0.101);
    assert.notEqual(shuffle.state.preset, 0);
    assert.equal(shuffle.state.previousPreset, 0);
    assert.ok(shuffle.state.transition < 0.001);
    shuffle.update(TRANSITION_SECONDS / 2);
    assert.ok(Math.abs(shuffle.state.transition - 0.5) < 0.001);
    shuffle.update(TRANSITION_SECONDS / 2);
    assert.equal(shuffle.state.transition, 1);
  }
});

test('starts with random values and drifts smoothly by a relative percentage', () => {
  const shuffle = createShuffle(13, () => 0.5);
  shuffle.start();
  const { intensity, tempo } = shuffle.state;
  assert.equal(intensity, 0.55);
  assert.equal(tempo, 112.5);
  shuffle.update(0.01);
  assert.ok(shuffle.state.intensity - intensity < 0.000001);
  shuffle.update(9.99);
  assert.ok(Math.abs(shuffle.state.intensity - intensity * 1.0875) < 1e-10);
  assert.ok(Math.abs(shuffle.state.tempo - tempo * 1.0875) < 1e-10);
  shuffle.update(10);
  assert.ok(Math.abs(shuffle.state.intensity - intensity * 1.175) < 1e-10);
  assert.ok(Math.abs(shuffle.state.tempo - tempo * 1.175) < 1e-10);
});

test('values stay within slider limits across many intervals and both drift directions', () => {
  for (const randomValue of [0, 0.4, 0.6, 0.999999]) {
    const shuffle = createShuffle(13, () => randomValue);
    shuffle.start();
    for (let i = 0; i < 500; i++) {
      const previous = shuffle.state.preset;
      shuffle.update(10 + randomValue * 20);
      assert.notEqual(shuffle.state.preset, previous);
      assert.ok(shuffle.state.intensity >= 0 && shuffle.state.intensity <= 1);
      assert.ok(shuffle.state.tempo >= 60 && shuffle.state.tempo <= 180);
    }
  }
});

test('stopping preserves settings while an existing dissolve finishes', () => {
  const shuffle = createShuffle(13, () => 0.5);
  shuffle.start();
  shuffle.update(21);
  shuffle.stop();
  const frozen = { ...shuffle.state };
  shuffle.update(120);
  assert.deepEqual(shuffle.state, { ...frozen, transition: 1 });
});

test('manual selection cancels shuffle and its transition; restarting resets its timer', () => {
  const shuffle = createShuffle(13, () => 0.5);
  shuffle.start();
  shuffle.update(21);
  shuffle.select(4);
  shuffle.update(60);
  assert.equal(shuffle.state.enabled, false);
  assert.equal(shuffle.state.preset, 4);
  assert.equal(shuffle.state.previousPreset, 4);
  assert.equal(shuffle.state.transition, 1);
  shuffle.start();
  shuffle.update(19);
  assert.equal(shuffle.state.preset, 4);
  shuffle.update(1);
  assert.notEqual(shuffle.state.preset, 4);
});

test('a delayed frame advances the clock correctly across interval boundaries', () => {
  const shuffle = createShuffle(13, () => 0.5);
  shuffle.start();
  shuffle.update(41.5);
  assert.equal(shuffle.state.previousPreset, 7);
  assert.equal(shuffle.state.preset, 1);
  assert.equal(shuffle.state.transition, 0.5);
});
