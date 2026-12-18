const encoder = new TextEncoder();

export async function fingerprintFile(file: File, relativePath: string) {
  const metadata = encoder.encode(`${relativePath}\0${file.size}\0${file.lastModified}\0`);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const input = new Uint8Array(metadata.length + bytes.length);
  input.set(metadata);
  input.set(bytes, metadata.length);
  const digest = await crypto.subtle.digest("SHA-256", input);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
