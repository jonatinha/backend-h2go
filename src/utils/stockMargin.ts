/** Margem de venda: 0 vende o estoque inteiro. Negativa segura unidades. Positiva é ignorada. */
export function normalizeSaleMargin(raw: number): number {
  if (!Number.isFinite(raw)) return 0;
  const truncated = Math.trunc(raw);
  return truncated > 0 ? 0 : truncated;
}

export function sellableFromStock(stock: number, margin: number): number {
  const quantity = Math.floor(Number(stock) || 0);
  return Math.max(0, quantity + normalizeSaleMargin(margin));
}

/** Aviso no painel: estoque zerado, ou saldo dentro da margem negativa (vendas congeladas). */
export function isLowStock(stock: number, margin: number): boolean {
  const quantity = Math.floor(Number(stock) || 0);
  const hold = normalizeSaleMargin(margin);
  if (quantity <= 0) return true;
  if (hold < 0 && quantity <= Math.abs(hold)) return true;
  return false;
}
