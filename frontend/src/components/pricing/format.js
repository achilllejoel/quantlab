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

export function formatDuration(months) {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const parts = [];
  if (years) parts.push(`${years} ${years === 1 ? "year" : "years"}`);
  if (rest || !years) parts.push(`${rest} ${rest === 1 ? "month" : "months"}`);
  return parts.join(" ");
}

export function formatWhole(value) {
  // Adding zero turns -0 into 0.
  return formatNumber(Math.round(value) + 0, 0);
}

export function formatDate(isoDate) {
  // Noon avoids a shift to the previous day in some time zones.
  return new Date(`${isoDate}T12:00:00`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
