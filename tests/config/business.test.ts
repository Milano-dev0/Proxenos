// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { BUSINESS, isPlaceholder, missingBusinessDetails } from '../../src/config/business';

describe('business details', () => {
  it('lists every field that still holds a placeholder', () => {
    expect(missingBusinessDetails()).toEqual(['name', 'address', 'email', 'phone', 'kvk', 'vatId', 'donationUrl']);
  });

  it('drops a field once it is filled in', () => {
    expect(missingBusinessDetails({ ...BUSINESS, kvk: '12345678' })).not.toContain('kvk');
  });

  it('recognises a {{…}} placeholder', () => {
    expect(isPlaceholder('{{X}}')).toBe(true);
    expect(isPlaceholder('info@proxenos.xyz')).toBe(false);
  });
});
