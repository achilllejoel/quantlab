// Curve points are kept as typed text, with rates in percent.
export const defaultCurve = [
  { id: 1, maturity: "0.5", rate: "2.4" },
  { id: 2, maturity: "1", rate: "2.5" },
  { id: 3, maturity: "2", rate: "2.7" },
  { id: 4, maturity: "5", rate: "3.0" },
  { id: 5, maturity: "10", rate: "3.4" },
  { id: 6, maturity: "30", rate: "3.8" },
];

export const MAX_CURVE_POINTS = 30;

// Converts the typed points to the decimals expected by the API.
export function toApiCurve(points) {
  return points.map(({ maturity, rate }) => ({
    maturity: Number(maturity),
    rate: Number(rate) / 100,
  }));
}

// Converts a curve from the API to editable points, in percent.
export function fromApiCurve(points) {
  return points.map(({ maturity, rate }, index) => ({
    id: index + 1,
    maturity: String(maturity),
    rate: String(Number((rate * 100).toFixed(3))),
  }));
}
