// Pure booking logic (no DOM). Fictional clinic, fictional doctors.
export const TIME = '09:30';

export const SLOTS = [
  { id: 'kim-0930', time: TIME, doctor: 'Dr. Kim' },
  { id: 'park-0930', time: TIME, doctor: 'Dr. Park' },
];

/**
 * Accessible label of a slot choice.
 * Default (fixed design): time AND doctor, so same-time choices are distinguishable.
 * Ghost Mode (intentionally broken demo): time only, so same-time choices collide.
 */
export function slotLabel(slot, ghost = false) {
  return ghost ? slot.time : `${slot.time} with ${slot.doctor}`;
}

export function slotLabels(slots, ghost = false) {
  return slots.map((s) => slotLabel(s, ghost));
}

export const MESSAGES = {
  name: 'Enter your full name (at least 2 characters).',
  emailMissing: 'Enter your email address.',
  emailInvalid: 'Enter an email address like name@example.com.',
  slot: 'Choose an appointment time.',
};

export function isValidEmail(value) {
  if (typeof value !== 'string' || value.length > 254) return false;
  return /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(value);
}

/** Returns an object with an error message per invalid field. Empty object means valid. */
export function validateBooking({ name = '', email = '', slot = '' } = {}) {
  const errors = {};
  if (name.trim().length < 2) errors.name = MESSAGES.name;
  if (email.trim() === '') errors.email = MESSAGES.emailMissing;
  else if (!isValidEmail(email.trim())) errors.email = MESSAGES.emailInvalid;
  if (!SLOTS.some((s) => s.id === slot)) errors.slot = MESSAGES.slot;
  return errors;
}

/** Field keys with errors, in page (DOM) order. */
export function errorOrder(errors) {
  return ['name', 'email', 'slot'].filter((k) => k in errors);
}

export function problemsHeading(count) {
  return count === 1 ? 'There is 1 problem with your booking' : `There are ${count} problems with your booking`;
}
