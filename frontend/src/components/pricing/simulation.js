// Rate model inputs shared by the exposure and CVA pages, as typed text.
export const defaultSimulation = {
  volatility: "100",
  mean_reversion: "3",
  paths: "5000",
};

export const rateModelFields = [
  ["volatility", "Rate volatility (bp/year)", "500"],
  ["mean_reversion", "Mean reversion (%/year)", "100"],
];

export const pathsField = [
  "paths",
  "Simulated paths",
  [
    ["1000", "1,000"],
    ["5000", "5,000"],
    ["10000", "10,000"],
  ],
];

// Converts the typed inputs to the values expected by the API.
export function toApiSimulation(params) {
  return {
    volatility: Number(params.volatility) / 10000,
    mean_reversion: Number(params.mean_reversion) / 100,
    paths: Number(params.paths),
  };
}
