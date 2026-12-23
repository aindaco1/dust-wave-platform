import assert from 'node:assert/strict';
import test from 'node:test';
import { GOAL, TICKS, act, fresh, row, step } from '../src/round.ts';

function advance(game, count = TICKS) {
  for (let i = 0; i < count; i++) step(game);
}

test('wait for input, clamp the lanes and stay paused after focus loss', () => {
  const game = fresh();
  advance(game);
  assert.deepEqual(game, fresh());
  act(game, 'left');
  act(game, 'left');
  assert.equal(game.lane, -1);
  advance(game, 10);
  act(game, 'suspend');
  const frozen = { ...game };
  act(game, 'suspend');
  advance(game);
  assert.deepEqual(game, frozen);
  assert.equal(game.mode, 'paused');
  act(game, 'pause');
  assert.equal(game.mode, 'running');
});

test('score once on crossing, win by steering and start a fresh run', () => {
  const game = fresh();
  act(game, 'confirm');
  for (let i = 0; i < GOAL; i++) {
    const { star, wall } = row(i);
    assert.notEqual(star, wall);
    for (let n = 0; n < 2 && game.lane !== star; n++) act(game, game.lane < star ? 'right' : 'left');
    advance(game, TICKS - 1);
    assert.equal(game.score, i);
    step(game);
    assert.equal(game.score, i + 1);
  }
  assert.equal(game.mode, 'won');
  act(game, 'confirm');
  assert.deepEqual(game, { ...fresh(), mode: 'running' });
});

test('hitting a barrier ends the run and stops the clock', () => {
  const game = fresh();
  act(game, 'confirm');
  game.lane = row(0).wall;
  advance(game);
  assert.equal(game.mode, 'crashed');
  const finished = { ...game };
  advance(game);
  assert.deepEqual(game, finished);
});
