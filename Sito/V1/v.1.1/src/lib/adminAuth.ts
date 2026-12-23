const ADMIN_SESSION_KEY = 'kinevalis_admin_session_v1';
const ADMIN_HASH_SALT = 'kinevalis-admin-v1:';
// SHA-256 digest of `${ADMIN_HASH_SALT}0000`
const EXPECTED_ADMIN_DIGEST_HEX =
  '883ff87a8202eeb2cfa46d29fb020da3e2ee7918f9658471198ff9b6a405a0df';

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function sha256Hex(value: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(value);
  const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function verifyAdminPasscode(input: string): Promise<boolean> {
  const normalized = input.trim();
  if (!normalized) return false;
  const computedHex = await sha256Hex(`${ADMIN_HASH_SALT}${normalized}`);
  return timingSafeEqualHex(computedHex, EXPECTED_ADMIN_DIGEST_HEX);
}

export function isAdminSessionUnlocked(): boolean {
  try {
    return window.sessionStorage.getItem(ADMIN_SESSION_KEY) === 'unlocked';
  } catch {
    return false;
  }
}

export function markAdminSessionUnlocked(): void {
  try {
    window.sessionStorage.setItem(ADMIN_SESSION_KEY, 'unlocked');
  } catch {
    // Ignore storage errors
  }
}

export function clearAdminSession(): void {
  try {
    window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
}
