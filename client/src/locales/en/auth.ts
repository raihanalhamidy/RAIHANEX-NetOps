import type { authId } from '../id/auth';

export const authEn: Record<keyof typeof authId, string> = {
  'auth.verifyingSession': 'Verifying session...',
  'auth.consoleSubtitle': 'NOC Console',
  'auth.badge': 'AUTH',
  'auth.usernameLabel': 'Username',
  'auth.usernamePlaceholder': 'admin',
  'auth.passwordLabel': 'Password',
  'auth.passwordPlaceholder': '••••••••',
  'auth.showPassword': 'Show password',
  'auth.hidePassword': 'Hide password',
  'auth.submit': 'Sign In',
  'auth.submitting': 'Verifying...',
  'auth.validationRequired': 'Username and password are required.',
  'auth.loginSuccess': 'Signed in as {name}',
  'auth.loginFailed': 'Login failed. Please check your credentials.',
};
