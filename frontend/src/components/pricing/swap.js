// Swap inputs are kept as typed text, with the fixed rate in percent.
export const defaultSwap = {
  notional: "1000000",
  fixed_rate: "3",
  maturity: "5",
  fixed_frequency: "1",
  floating_frequency: "2",
  position: "payer",
};

// Converts the typed inputs to the values expected by the API.
export function toApiSwap(params) {
  return {
    notional: Number(params.notional),
    fixed_rate: Number(params.fixed_rate) / 100,
    maturity: Number(params.maturity),
    fixed_frequency: Number(params.fixed_frequency),
    floating_frequency: Number(params.floating_frequency),
    position: params.position,
  };
}
