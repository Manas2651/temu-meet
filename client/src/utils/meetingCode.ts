const CODE_REGEX = /^[a-z]{3}-[a-z]{4}-[a-z]{3}$/;

export function normalizeMeetingCode(input: string): string {
  const trimmed = input.trim().toLowerCase();
  // Support pasting a full invite URL like http://localhost:5173/abc-defg-hij or ?room=abc-defg-hij
  try {
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      const url = new URL(trimmed);
      const fromQuery = url.searchParams.get('room');
      if (fromQuery) return fromQuery.trim().toLowerCase();
      const parts = url.pathname.split('/').filter(Boolean);
      if (parts.length > 0) return parts[parts.length - 1].toLowerCase();
    }
  } catch {
    // Ignore URL parse errors and treat as raw code
  }
  return trimmed.replace(/^\//, '');
}

export function isValidMeetingCode(code: string): boolean {
  return CODE_REGEX.test(code);
}

export function generateLocalMeetingCode(): string {
  const seg = (len: number) => {
    const chars = 'abcdefghijklmnopqrstuvwxyz';
    let out = '';
    for (let i = 0; i < len; i++) {
      out += chars[Math.floor(Math.random() * chars.length)];
    }
    return out;
  };
  return `${seg(3)}-${seg(4)}-${seg(3)}`;
}

export function formatDuration(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) {
    return `${hrs}h ${mins}m ${secs}s`;
  }
  if (mins > 0) {
    return `${mins}m ${secs}s`;
  }
  return `${secs}s`;
}
