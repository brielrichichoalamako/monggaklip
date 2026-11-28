// Akses terpusat ke variabel .env. Error jelas jika variabel wajib belum diisi.

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value || value.trim() === "") {
    throw new Error(`Variabel lingkungan ${name} belum diisi di .env`);
  }
  return value;
}

export function optionalEnv(name: string): string | undefined {
  const value = process.env[name];
  return value && value.trim() !== "" ? value : undefined;
}

export function getAppUrl(): string {
  return (optionalEnv("AUTH_URL") ?? "http://localhost:3000").replace(/\/$/, "");
}

export function getMediaRoot(): string {
  return requireEnv("MEDIA_ROOT");
}
