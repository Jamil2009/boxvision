import { describe, expect, it } from 'vitest';
import { niceScale, ticks, timeStepSec } from './chartGeometry';
import { MESSAGES } from '../i18n/locales';
import { formatClock } from './format';

describe('niceScale', () => {
  it('rounds the axis up to a clean step', () => {
    expect(niceScale(13)).toEqual({ max: 15, step: 5 });
    expect(niceScale(6.2)).toEqual({ max: 8, step: 2 });
    expect(niceScale(0.9)).toEqual({ max: 1, step: 0.25 });
  });
  it('falls back to 0–1 for empty or invalid data', () => {
    expect(niceScale(0)).toEqual({ max: 1, step: 1 });
    expect(niceScale(Number.NaN)).toEqual({ max: 1, step: 1 });
  });
});

describe('timeStepSec', () => {
  it('picks clock-friendly steps', () => {
    expect(timeStepSec(10)).toBe(2);
    expect(timeStepSec(90)).toBe(15);
    expect(timeStepSec(180)).toBe(30);
  });
});

describe('ticks', () => {
  it('has no floating-point drift', () => {
    expect(ticks(0.6, 0.2)).toEqual([0, 0.2, 0.4, 0.6]);
  });
});

describe('format', () => {
  it('formats a round clock', () => {
    expect(formatClock(83_400)).toBe('1:23');
    expect(formatClock(-5)).toBe('0:00');
  });
  it('uses boxing names for straight punches', () => {
    const { name } = MESSAGES.en.punch;
    expect(name('lead', 'straight')).toBe('Jab');
    expect(name('rear', 'straight')).toBe('Cross');
    expect(name('rear', 'hook')).toBe('Rear hook');
    expect(MESSAGES.ru.punch.name('lead', 'straight')).toBe('Джеб');
    expect(MESSAGES.zh.punch.name('rear', 'uppercut')).toBe('后手上勾拳');
    expect(MESSAGES.az.punch.name('lead', 'hook')).toBe('Yan zərbə (qabaq əl)');
  });
});
