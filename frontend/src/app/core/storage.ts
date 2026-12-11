// Only non-sensitive preferences go to browser storage. Storage may be blocked, so failures are ignored.
export function readPreference(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writePreference(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // The preference then lasts only for this visit.
  }
}
