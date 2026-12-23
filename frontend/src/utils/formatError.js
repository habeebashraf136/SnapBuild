function extractNestedMessage(raw) {
  if (!raw) return "";
  if (typeof raw !== "string") {
    return raw.message || String(raw);
  }

  const trimmed = raw.trim();
  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed);
      return (
        parsed?.error?.message ||
        parsed?.message ||
        parsed?.error ||
        trimmed
      );
    } catch {
      return trimmed;
    }
  }
  return trimmed;
}

export function formatErrorMessage(input, status = null) {
  const message = extractNestedMessage(input);
  const lower = message.toLowerCase();

  // Network / backend down
  if (
    lower.includes("failed to fetch") ||
    lower.includes("networkerror") ||
    lower.includes("econnrefused") ||
    lower.includes("econnreset")
  ) {
    return "Cannot connect to the Snap Build server. Please make sure the backend is running and try again.";
  }

  // Payload / context too large (413)
  if (status === 413 || lower.includes("413") || lower.includes("request too large")) {
    return "The conversation context grew too large for this AI model. Please start a new project or switch to Gemini.";
  }

  // LLM / API rate limits
  if (
    status === 429 ||
    lower.includes("429") ||
    lower.includes("rate limit") ||
    lower.includes("tokens per minute") ||
    lower.includes("resource_exhausted") ||
    lower.includes("too many")
  ) {
    return "The AI model has reached its rate limit. Please wait a few seconds and try again.";
  }

  // Peak demand / 503
  if (
    status === 503 ||
    lower.includes("503") ||
    lower.includes("high demand") ||
    lower.includes("unavailable") ||
    lower.includes("overloaded")
  ) {
    return "The AI service is currently at peak demand. Please try again in a moment.";
  }

  // Tool call / model formatting issues
  if (
    lower.includes("tool call validation failed") ||
    lower.includes("failed to parse tool call") ||
    lower.includes("parse tool call arguments") ||
    lower.includes("parsing failed") ||
    lower.includes("failed_generation") ||
    lower.includes("could not be parsed") ||
    lower.includes("tool_use_failed") ||
    lower.includes("json_validate_failed") ||
    lower.includes("invalid json") ||
    lower.includes("malformed tool") ||
    lower.includes("thought_signature")
  ) {
    return "The AI model had a temporary tool-formatting hiccup. Please send your prompt again.";
  }

  // Timeouts
  if (lower.includes("timed out") || lower.includes("timeout")) {
    return "The request took too long to respond. Please try again.";
  }

  // Database connectivity
  if (lower.includes("enotfound") || lower.includes("postgresql")) {
    return "The database is temporarily unreachable. Please check your connection and try again.";
  }

  // Generic 500s
  if (
    status === 500 ||
    lower === "request failed (500)" ||
    lower === "internal server error" ||
    lower.includes("500 internal server error")
  ) {
    return "Something went wrong on the server. Please try again in a moment.";
  }

  // Auth / session errors
  if (lower.includes("authentication required") || lower.includes("token has been revoked") || lower.includes("invalid or expired token")) {
    return "Your session has expired. Please sign in again.";
  }

  if (lower.includes("invalid email or password")) {
    return "Incorrect email or password. Please check your credentials and try again.";
  }

  return message || "Something unexpected happened. Please try again.";
}

