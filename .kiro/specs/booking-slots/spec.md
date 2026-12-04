# Spec: accessible skeleton + 09:30 slot choices

## Requirements
1. Page skeleton: lang, title, one h1, main landmark.
2. Single feature: two native radio inputs for appointments at 09:30, grouped in a fieldset with legend "Appointment times at 09:30".
3. Names identify doctor and time independently: "09:30 with Dr. Kim", "09:30 with Dr. Park". Names are unique.
4. DOM order: Kim, then Park.
5. No redundant ARIA; native labels supply names.

## Out of scope
Booking submission, error handling UI, other features, Ghost X-ray, baselines.

## Severity (pre-existing documentation)
1 serious, 2 moderate, 3 minor, 4 informational. Pre-existing issues are documented, not fixed.

## Test
tests/slots.spec.js: unique names and toMatchAriaSnapshot of role/name/order.

## Tasks
- [x] Contract and test written first
- [x] RED on minimal skeleton (no options)
- [x] GREEN after adding slot choices
