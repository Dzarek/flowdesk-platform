import { searchDestinations, type SearchDestination } from "./search-config";

export type SearchResult = {
  destination: SearchDestination;
  score: number;
};

export function normalizeSearchText(value: string): string {
  return value
    .toLocaleLowerCase("pl-PL")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ł/g, "l")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function getMatchScore(query: string, destination: SearchDestination): number {
  const normalizedTitle = normalizeSearchText(destination.title);
  const normalizedKeywords = destination.keywords.map(normalizeSearchText);

  const terms = [normalizedTitle, ...normalizedKeywords];

  let bestScore = 0;

  for (const term of terms) {
    if (query === term) {
      bestScore = Math.max(bestScore, 1000 + term.length);
    } else if (term.startsWith(query)) {
      bestScore = Math.max(bestScore, 700 + term.length);
    } else if (query.startsWith(term)) {
      bestScore = Math.max(bestScore, 600 + term.length);
    } else if (term.includes(query)) {
      bestScore = Math.max(bestScore, 500 + query.length);
    } else if (query.includes(term)) {
      bestScore = Math.max(bestScore, 400 + term.length);
    }
  }

  return bestScore;
}

export function searchNavigation(query: string): SearchResult[] {
  const normalizedQuery = normalizeSearchText(query);

  if (normalizedQuery.length < 2) {
    return [];
  }

  return searchDestinations
    .map((destination) => ({
      destination,
      score: getMatchScore(normalizedQuery, destination),
    }))
    .filter((result) => result.score > 0)
    .sort((a, b) => b.score - a.score);
}
