import { test, expect } from '@playwright/test';
import fc from 'fast-check';
import { SLOTS, slotLabel, slotLabels, validateBooking, errorOrder, isValidEmail, TIME } from '../apps/clinic-booking/logic.js';

const nameArb = fc
  .tuple(fc.stringMatching(/^[A-Za-z]{2,12}$/), fc.stringMatching(/^[A-Za-z]{1,12}$/))
  .map(([a, b]) => `${a} ${b}`);
const emailArb = fc
  .tuple(fc.stringMatching(/^[a-z0-9]{1,10}$/), fc.stringMatching(/^[a-z0-9]{1,10}$/), fc.stringMatching(/^[a-z]{2,6}$/))
  .map(([l, d, t]) => `${l}@${d}.${t}`);
const slotArb = fc.constantFrom(...SLOTS.map((s) => s.id));

test.describe('clinic invariants (property-based)', () => {
  test('there are exactly two same-time slots, Kim then Park', () => {
    expect(SLOTS).toHaveLength(2);
    expect(SLOTS.every((s) => s.time === '09:30' && s.time === TIME)).toBe(true);
    expect(SLOTS.map((s) => s.doctor)).toEqual(['Dr. Kim', 'Dr. Park']);
  });

  test('default labels are distinct and contain time and doctor', () => {
    fc.assert(
      fc.property(fc.constant(false), (ghost) => {
        const labels = slotLabels(SLOTS, ghost);
        expect(labels).toHaveLength(2);
        expect(new Set(labels).size).toBe(2);
        labels.forEach((l, i) => {
          expect(l).toContain(SLOTS[i].time);
          expect(l).toContain(SLOTS[i].doctor);
        });
        expect(slotLabel(SLOTS[0], false)).toBe('09:30 with Dr. Kim');
        expect(slotLabel(SLOTS[1], false)).toBe('09:30 with Dr. Park');
      }),
    );
  });

  test('for any set of same-time doctors, default labels are pairwise distinct', () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.stringMatching(/^Dr\. [A-Z][a-z]{2,8}$/), { minLength: 2, maxLength: 8 }),
        fc.constantFrom('08:00', '09:30', '16:45'),
        (doctors, time) => {
          const slots = doctors.map((doctor, i) => ({ id: `s${i}`, time, doctor }));
          const labels = slotLabels(slots, false);
          expect(new Set(labels).size).toBe(slots.length);
          labels.forEach((l, i) => {
            expect(l).toContain(time);
            expect(l).toContain(doctors[i]);
          });
        },
      ),
    );
  });

  test('ghost labels collide by design (intentional demo, not a baseline)', () => {
    const labels = slotLabels(SLOTS, true);
    expect(new Set(labels).size).toBe(1);
    expect(labels).toEqual(['09:30', '09:30']);
  });

  test('labels depend only on the final mode after any toggle sequence', () => {
    fc.assert(
      fc.property(fc.array(fc.boolean(), { maxLength: 30 }), (toggles) => {
        let mode = false;
        for (const t of toggles) mode = t ? !mode : mode;
        // Apply modes step by step, as the UI does, and compare to a fresh computation.
        let labels = slotLabels(SLOTS, false);
        let m = false;
        for (const t of toggles) {
          if (t) m = !m;
          labels = slotLabels(SLOTS, m);
        }
        expect(labels).toEqual(slotLabels(SLOTS, mode));
        // Turning ghost off always restores the default names.
        expect(slotLabels(SLOTS, false)).toEqual(['09:30 with Dr. Kim', '09:30 with Dr. Park']);
      }),
    );
  });

  test('valid input produces no errors', () => {
    fc.assert(
      fc.property(nameArb, emailArb, slotArb, (name, email, slot) => {
        expect(validateBooking({ name, email, slot })).toEqual({});
      }),
    );
  });

  test('each missing or invalid field yields exactly its own error, in DOM order', () => {
    fc.assert(
      fc.property(nameArb, emailArb, slotArb, fc.boolean(), fc.boolean(), fc.boolean(), (name, email, slot, noName, noEmail, noSlot) => {
        const input = { name: noName ? '   ' : name, email: noEmail ? 'not-an-email' : email, slot: noSlot ? '' : slot };
        const errors = validateBooking(input);
        const expected = [noName && 'name', noEmail && 'email', noSlot && 'slot'].filter(Boolean);
        expect(Object.keys(errors).sort()).toEqual([...expected].sort());
        expect(errorOrder(errors)).toEqual(expected); // name, email, slot
        for (const k of expected) expect(errors[k].length).toBeGreaterThan(0);
      }),
    );
  });

  test('slots outside the two choices are rejected', () => {
    fc.assert(
      fc.property(
        fc.string().filter((s) => !SLOTS.some((x) => x.id === s)),
        (slot) => {
          expect(validateBooking({ name: 'Ada Lovelace', email: 'ada@example.com', slot })).toHaveProperty('slot');
        },
      ),
    );
  });

  test('email: no "@" or any whitespace is rejected; local@domain.tld accepted', () => {
    fc.assert(fc.property(fc.string().filter((s) => !s.includes('@')), (s) => expect(isValidEmail(s)).toBe(false)));
    fc.assert(
      fc.property(emailArb, fc.constantFrom(' ', '\t', '\n'), fc.nat(), (e, ws, at) => {
        const i = at % (e.length + 1);
        expect(isValidEmail(e.slice(0, i) + ws + e.slice(i))).toBe(false);
        expect(isValidEmail(e)).toBe(true);
      }),
    );
  });

  test('names that are blank or a single character are rejected', () => {
    fc.assert(
      fc.property(fc.constantFrom('', ' ', '   ', '\t', 'A', ' B '), (name) => {
        expect(validateBooking({ name, email: 'a@b.co', slot: 'kim-0930' })).toHaveProperty('name');
      }),
    );
  });
});
