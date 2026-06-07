import dotenv from 'dotenv';

/** Build `access_token_web=...` from ENV (reload-safe for session refresh). */
export function buildAnaGoldCookie(): string {
  dotenv.config({ override: true });

  const fullCookie = process.env.ANA_GOLD_COOKIE?.trim();
  if (fullCookie) {
    return fullCookie;
  }

  const token = process.env.ANA_GOLD_ACCESS_TOKEN?.trim().replace(/^["']|["']$/g, '');
  if (!token) {
    return '';
  }

  const cookieName = process.env.ANA_GOLD_COOKIE_NAME?.trim() || 'access_token_web';
  return `${cookieName}=${token}`;
}
