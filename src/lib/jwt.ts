export function getJwtExpiryMs(token: string): number {
  const payload = token.split('.')[1];
  const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { exp?: number };
  return decoded.exp ? decoded.exp * 1000 : Date.now() + 15 * 60_000;
}
