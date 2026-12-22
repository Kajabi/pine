import { readFileSync } from 'fs';
import { resolve } from 'path';

// Pins the Pine-local motion tokens so a stray revert to the old Material curves fails here
// rather than only showing up as softer motion in review.
const MOTION_SCSS = readFileSync(resolve(__dirname, '../../global/styles/_motion.scss'), 'utf8');

const tokenValue = (name: string) => MOTION_SCSS.match(new RegExp(`--pine-motion-${name}:\\s*([^;]+);`))?.[1].trim();

describe('motion tokens', () => {
  it.each([
    ['easing-out', 'cubic-bezier(0.23, 1, 0.32, 1)'],
    ['easing-in', 'cubic-bezier(0.4, 0, 1, 1)'],
    ['easing-in-out', 'cubic-bezier(0.77, 0, 0.175, 1)'],
    ['duration-fast', '120ms'],
    ['duration-base', '200ms'],
    ['duration-slow', '300ms'],
  ])('sets --pine-motion-%s to %s', (name, value) => {
    expect(tokenValue(name)).toBe(value);
  });
});
