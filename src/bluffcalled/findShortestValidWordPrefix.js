export async function findShortestValidWordPrefix(word, minimumLength) {
  for (let length = Math.max(1, minimumLength); length <= word.length; length += 1) {
    const prefix = word.slice(0, length);
    const response = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(prefix)}`,
    );
    if (response.status === 404) {
      continue;
    }
    if (!response.ok) {
      throw new Error(`Dictionary lookup failed with status ${response.status}`);
    }

    const entries = await response.json();
    if (Array.isArray(entries) && entries.length > 0) {
      return prefix;
    }
  }

  return null;
}
