export function formatNumber(value, digits = 4) {
  return value.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function formatPercent(value) {
  return `${formatNumber(value * 100, 3)}%`;
}

export function formatAmount(value) {
  // Avoids showing "-0.00" for a value rounded to zero.
  return formatNumber(Math.abs(value) < 0.005 ? 0 : value, 2);
}
