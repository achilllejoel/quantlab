
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "";

export async function calculateBlackScholes(params) {
  const response = await fetch(
    `${API_BASE_URL}/api/pricing/black-scholes/`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(params),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(JSON.stringify(data));
  }

  return data;
}


export async function calculateSensitivities(params) {
  const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "";

  const response = await fetch(
    `${API_BASE_URL}/api/pricing/black-scholes/sensitivities/`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(params),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.error || JSON.stringify(data)
    );
  }

  return data;
}

// Turns the API's nested validation errors into one readable line.
function describeError(data, label = "") {
  if (data === null || data === undefined) return "";
  if (typeof data !== "object") return label ? `${label}: ${data}` : `${data}`;
  if (Array.isArray(data)) {
    return data
      .map((item, index) =>
        typeof item === "object"
          ? describeError(item, `${label} point ${index + 1}`.trim())
          : describeError(item, label)
      )
      .filter(Boolean)
      .join(" ");
  }
  return Object.entries(data)
    .map(([key, value]) =>
      describeError(
        value,
        ["error", "detail", "non_field_errors"].includes(key)
          ? label
          : `${label} ${key.replaceAll("_", " ")}`.trim()
      )
    )
    .filter(Boolean)
    .join(" ");
}


async function postPricing(path, params, fallbackMessage) {
  const response = await fetch(`${API_BASE_URL}/api/pricing/${path}/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(params),
  });

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error("The pricing server did not return a valid response.");
  }

  if (!response.ok) {
    throw new Error(describeError(data) || fallbackMessage);
  }

  return data;
}


export function calculateBond(params) {
  return postPricing("bonds", params, "Unable to price the bond.");
}


export function calculateSwap(params) {
  return postPricing("swaps", params, "Unable to price the swap.");
}


export function calculateSwapExposure(params) {
  return postPricing(
    "swaps/exposure",
    params,
    "Unable to simulate the exposure."
  );
}


export function calculateSwapCva(params) {
  return postPricing("swaps/cva", params, "Unable to calculate the CVA.");
}


export function calculateMortgage(params) {
  return postPricing(
    "mortgage",
    params,
    "Unable to calculate the mortgage."
  );
}


export function calculateBuyVsRent(params) {
  return postPricing(
    "mortgage/buy-vs-rent",
    params,
    "Unable to compare buying and renting."
  );
}


// The rates change once a day, so one request per visit is enough.
let marketRatesRequest = null;

async function requestMarketRates() {
  const response = await fetch(`${API_BASE_URL}/api/pricing/market-rates/`);

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error("The pricing server did not return a valid response.");
  }

  if (!response.ok) {
    throw new Error(describeError(data) || "Unable to load the ECB rates.");
  }

  return data;
}


export function fetchMarketRates() {
  if (!marketRatesRequest) {
    marketRatesRequest = requestMarketRates().catch((error) => {
      marketRatesRequest = null; // allow another try
      throw error;
    });
  }
  return marketRatesRequest;
}
