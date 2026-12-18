import { dayEnd, dayOf, dayStart } from './coupon-dialog';

describe('coupon days', () => {
  it('starts at the first moment of the first day and ends at the last of the last', () => {
    expect(dayStart('2027-01-05')).toBe('2027-01-05T00:00:00Z');
    expect(dayEnd('2027-01-31')).toBe('2027-01-31T23:59:59Z');
  });

  it('reads the day back from what the server stored', () => {
    expect(dayOf('2027-01-05T00:00:00Z')).toBe('2027-01-05');
    expect(dayOf('2027-01-31T23:59:59.9990000Z')).toBe('2027-01-31');
  });
});
