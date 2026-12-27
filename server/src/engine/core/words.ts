/** Turns names and sentences into comparable words: "ParkingSpots" becomes ["parking", "spot"]. */
export function toWords(text: string): string[] {
  return text
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map(singular);
}

/** Words of a sentence, with "sending" also as "send". Names do not need this; sentences do. */
export function toSentenceWords(text: string): string[] {
  return toWords(text).flatMap((word) => {
    const stem = word.replace(/(ing|ed)$/, "");
    return stem !== word && stem.length > 2 ? [word, stem] : [word];
  });
}

function singular(word: string): string {
  if (word.length > 4 && word.endsWith("ies")) return `${word.slice(0, -3)}y`;
  if (word.length > 3 && word.endsWith("s") && !/(ss|us|is)$/.test(word)) return word.slice(0, -1);
  return word;
}

/** Words that say how a type is written, not what it is. */
const AFFIXES = new Set(["impl", "interface", "entity", "model", "dto", "base", "abstract", "default", "i"]);

/**
 * English names put the main noun last: a SpotAllocator is an allocator, not a spot.
 * So a name means a concept only when it ends with one of the concept's phrases.
 * Returns the length of the longest matching phrase, or 0.
 */
export function endsWithPhrase(name: string, phrases: string[]): number {
  const words = toWords(name).filter((word) => !AFFIXES.has(word));
  let longest = 0;

  for (const phrase of phrases) {
    const expected = toWords(phrase);
    const tail = words.slice(-expected.length);
    if (expected.length <= words.length && expected.every((word, i) => word === tail[i])) {
      longest = Math.max(longest, expected.length);
    }
  }

  return longest;
}

/**
 * A pattern is groups of alternatives, separated by spaces: "calculate|compute fee|price".
 * Every group must match one of the words.
 */
export function matchesPattern(pattern: string, words: string[]): boolean {
  return groupsOf(pattern).every((group) => group.some((word) => words.includes(word)));
}

/**
 * Matches a method. The first group must match a word of the method name; the others may
 * also match the component's name, so FeeCalculator.calculate() counts as calculating a fee.
 * A pattern with one group must match the first word, so "pay" does not match getPayDate().
 */
export function matchesMethod(pattern: string, method: string, component: string): boolean {
  const [action = [], ...objects] = groupsOf(pattern);
  const methodWords = toWords(method);

  if (objects.length === 0) return action.includes(methodWords[0] ?? "");

  const allWords = [...methodWords, ...toWords(component)];
  return (
    action.some((word) => methodWords.includes(word)) &&
    objects.every((group) => group.some((word) => allWords.includes(word)))
  );
}

const cache = new Map<string, string[][]>();

function groupsOf(pattern: string): string[][] {
  let groups = cache.get(pattern);
  if (!groups) {
    groups = pattern.split(" ").map((group) => group.split("|").map((word) => singular(word)));
    cache.set(pattern, groups);
  }
  return groups;
}
