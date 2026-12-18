export const SIGNALING_URL = (import.meta.env.VITE_SIGNALING_URL || '').replace(/\/+$/, '');

export function apiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return SIGNALING_URL ? `${SIGNALING_URL}${normalized}` : normalized;
}
