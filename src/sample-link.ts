export function isPublicSampleLink(value: string): boolean {
  if (!/^https:\/\/[^/\\?#]/i.test(value) || /[\s\\]/.test(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}
