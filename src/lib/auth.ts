export function isAllowedEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const list = (process.env.ALLOWED_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  // Sem lista configurada, ninguém entra: falha fechada.
  return list.length > 0 && list.includes(email.toLowerCase());
}
