import { env } from "../config/env.js";

const TAVILY_ENDPOINT = "https://api.tavily.com/search";
const SEARCH_TIMEOUT_MS = 15000;

export async function webSearch(query, { signal = null } = {}) {
  if (!env.TAVILY_API_KEY) {
    return {
      error: "TAVILY_API_KEY is not configured in backend/.env",
    };
  }

  const timeoutSignal = AbortSignal.timeout(SEARCH_TIMEOUT_MS);
  const combinedSignal = signal
    ? AbortSignal.any([signal, timeoutSignal])
    : timeoutSignal;

  const res = await fetch(TAVILY_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      api_key: env.TAVILY_API_KEY,
      query,
      search_depth: "basic",
      max_results: 5,
      include_answer: true,
    }),
    signal: combinedSignal,
  });

  if (!res.ok) {
    const bodyText = await res.text().catch(() => "");
    throw new Error(`Tavily search failed (${res.status}): ${bodyText || res.statusText}`);
  }

  const data = await res.json();
  return {
    answer: data.answer || null,
    results: Array.isArray(data.results)
      ? data.results.map((r) => ({
          title: r.title,
          url: r.url,
          content: r.content?.slice(0, 350) || "",
        }))
      : [],
  };
}

