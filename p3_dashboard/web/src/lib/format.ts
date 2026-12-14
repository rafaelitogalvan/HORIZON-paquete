const cache = new Map<number, Intl.NumberFormat>();

export function fmt(n: number | null | undefined, dec = 2): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—';
  let nf = cache.get(dec);
  if (!nf) {
    nf = new Intl.NumberFormat('es-CO', {
      minimumFractionDigits: dec,
      maximumFractionDigits: dec,
    });
    cache.set(dec, nf);
  }
  return nf.format(n);
}

export function fmtExp(n: number | null | undefined, sig = 2): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—';
  return n.toExponential(sig).replace('.', ',');
}
