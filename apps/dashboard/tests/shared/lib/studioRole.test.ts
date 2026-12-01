import { describe, expect, it } from 'vitest';
import { canManageStudio } from '@/shared/lib/studioRole';

describe('canManageStudio', () => {
  it.each([
    ['Owner', true],
    ['Manager', true],
    ['2', true],
    ['Employee', false],
    [null, false],
    ['nieznana', false],
  ])('%s → %s', (role, expected) => {
    expect(canManageStudio(role)).toBe(expected);
  });
});
