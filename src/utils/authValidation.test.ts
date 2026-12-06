import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluatePasswordStrength,
  getInitials,
  isValidEmail,
  validateAuthForm,
} from './authValidation';
import {
  authenticateLocalUser,
  registerLocalUser,
  revokeLocalToken,
  verifyLocalToken,
} from '../server/localAuth';

test('authValidation checks email, password strength, and form fields accurately', () => {
  assert.equal(isValidEmail('student@mit.edu'), true);
  assert.equal(isValidEmail('not-an-email'), false);

  assert.equal(evaluatePasswordStrength('').score, 0);
  assert.equal(evaluatePasswordStrength('short').label, 'Weak');
  assert.equal(evaluatePasswordStrength('StrongPass123!').score, 4);

  assert.equal(
    validateAuthForm({
      mode: 'register',
      displayName: 'A',
      email: 'student@mit.edu',
      password: 'ValidPassword1!',
    }),
    'Please enter your full name (at least 2 characters).',
  );

  assert.equal(
    validateAuthForm({
      mode: 'login',
      email: 'student@mit.edu',
      password: 'ValidPassword1!',
    }),
    null,
  );

  assert.equal(getInitials('Maya Chen'), 'MC');
  assert.equal(getInitials('Alex'), 'AL');
});

test('localAuth registers with scrypt hash, authenticates, verifies, and revokes Bearer tokens', () => {
  const email = `test_${Date.now()}@example.edu`;
  const registered = registerLocalUser({
    displayName: 'Jordan Lee',
    email,
    password: 'SecurePassword99!',
  });

  assert.equal(registered.user.email, email);
  assert.equal(registered.user.authProvider, 'local');
  assert.ok(registered.token.split('.').length === 3);

  const verified = verifyLocalToken(registered.token);
  assert.equal(verified?.uid, registered.user.uid);
  assert.equal(verified?.displayName, 'Jordan Lee');

  // Wrong password must reject
  assert.throws(
    () => authenticateLocalUser({ email, password: 'WrongPassword99!' }),
    /Invalid email or password/,
  );

  // Correct password returns fresh verified token
  const loggedIn = authenticateLocalUser({ email, password: 'SecurePassword99!' });
  assert.equal(verifyLocalToken(loggedIn.token)?.email, email);

  // Revocation invalidates token immediately
  revokeLocalToken(loggedIn.token);
  assert.equal(verifyLocalToken(loggedIn.token), null);
});
