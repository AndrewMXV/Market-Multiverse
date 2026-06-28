export interface Preset {
  id: string;
  label: string;
  query: string;
  emoji: string;
  tag: string;
}

export const PRESETS: Preset[] = [
  { id: "nvda", label: "Analyze NVIDIA", emoji: "🟢", tag: "Equity", query: "Analyze NVIDIA. Should I buy NVDA?" },
  { id: "tsla", label: "Should I buy Tesla?", emoji: "🚗", tag: "Equity", query: "Should I buy Tesla (TSLA)?" },
  { id: "aapl", label: "Analyze Apple", emoji: "🍎", tag: "Equity", query: "Analyze Apple (AAPL)." },
  { id: "btc", label: "Analyze Bitcoin", emoji: "₿", tag: "Crypto", query: "Analyze Bitcoin (BTC)." },
  { id: "fed", label: "Fed cuts rates", emoji: "🏛️", tag: "Macro", query: "What happens if the Fed cuts rates?" },
  { id: "oil", label: "Oil hits $150", emoji: "🛢️", tag: "Commodity", query: "What happens if oil reaches $150?" },
  { id: "taiwan", label: "Taiwan conflict", emoji: "🌏", tag: "Geopolitical", query: "How would a Taiwan conflict affect markets?" },
];
