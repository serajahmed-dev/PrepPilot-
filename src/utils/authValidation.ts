export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Empty' | 'Weak' | 'Fair' | 'Strong' | 'Very Strong';
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  return trimmed.length >= 5 && trimmed.length <= 160 && EMAIL_PATTERN.test(trimmed);
}

export function evaluatePasswordStrength(password: string): PasswordStrength {
  if (!password) return { score: 0, label: 'Empty' };

  let points = 0;
  if (password.length >= 8) points += 1;
  if (password.length >= 12) points += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) points += 1;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) points += 1;

  if (password.length < 8) {
    return { score: 1, label: 'Weak' };
  }

  if (points <= 1) return { score: 1, label: 'Weak' };
  if (points === 2) return { score: 2, label: 'Fair' };
  if (points === 3) return { score: 3, label: 'Strong' };
  return { score: 4, label: 'Very Strong' };
}

export function validateAuthForm(input: {
  mode: 'login' | 'register';
  displayName?: string;
  email: string;
  password: string;
}): string | null {
  if (input.mode === 'register') {
    const name = (input.displayName ?? '').trim();
    if (name.length < 2) return 'Please enter your full name (at least 2 characters).';
    if (name.length > 80) return 'Display name must be 80 characters or fewer.';
  }

  if (!isValidEmail(input.email)) {
    return 'Please enter a valid email address.';
  }

  if (input.password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }

  if (input.password.length > 128) {
    return 'Password must be 128 characters or fewer.';
  }

  return null;
}

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'PP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
