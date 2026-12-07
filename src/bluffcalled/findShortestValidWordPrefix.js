async function isDictionaryWord(word) {
  const response = await fetch(
    `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`,
  );
  if (response.status === 404) {
    return false;
  }
  if (!response.ok) {
    throw new Error(`Dictionary lookup failed with status ${response.status}`);
  }

  const entries = await response.json();
  return Array.isArray(entries) && entries.length > 0;
}

export async function findShortestValidWordPrefix(word, minimumLength) {
  if (!(await isDictionaryWord(word))) {
    return null;
  }

  for (let length = Math.max(1, minimumLength); length < word.length; length += 1) {
    const prefix = word.slice(0, length);
    if (await isDictionaryWord(prefix)) {
      return prefix;
    }
  }

  return word;
}
