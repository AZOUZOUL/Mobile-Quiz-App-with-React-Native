// Affiche un montant lisible : 15000 → "15 000 F CFA"
export function formatPrice(amount: number | null, currency: string | null): string {
  if (amount == null) return "Prix à définir";

  // XOF est le code de la base, on l'affiche "F CFA"
  const symbol = !currency || currency === "XOF" ? "F CFA" : currency;

  // Séparateur de milliers : un espace
  const digits = Math.round(amount).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");

  return `${digits} ${symbol}`;
}