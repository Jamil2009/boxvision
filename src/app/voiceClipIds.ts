/**
 * Names of the pre-recorded coach clips (public/voice/<locale>/<id>.mp3). Shared by the app
 * and scripts/voice-phrases.ts, so a phrase the app asks for is a phrase that was recorded.
 */
export const clipIds = {
  number: (n: number) => `n${n}`,
  combo: (combo: readonly number[]) => `combo-${combo.join('-')}`,
  handsUp: (i: number) => `hands-${i}`,
  round: (n: number) => `round-${n}`,
  lastRound: 'round-last',
  rest: 'rest',
  tenSeconds: 'ten-seconds',
  done: 'done',
  test: 'test',
} as const;
