// The search state lives in the URL, so a search can be shared, reloaded and reached with Back.
//   /search?q=nurse&character=Rem&xtag=1boy&no=series&reviewed=false&from=2026-01-01&to=2026-01-31&page=2&sort=date-asc
// "view=browse" shows the Browse tab instead of the filters.

export const PAGE_SIZE = 20;

export const DEFAULTS = {
  query: "",
  characters: [],
  series: [],
  tags: [],
  excludeCharacters: [],
  excludeSeries: [],
  excludeTags: [],
  noCharacters: false,
  noSeries: false,
  noTags: false,
  reviewed: "", // "" | "true" | "false"
  dateFrom: "",
  dateTo: "",
  page: 1,
  sort: "date-desc",
  view: "search", // "search" | "browse"
};

const LISTS = {
  characters: "character",
  series: "series",
  tags: "tag",
  excludeCharacters: "xcharacter",
  excludeSeries: "xseries",
  excludeTags: "xtag",
};
const NO_FLAGS = {
  noCharacters: "characters",
  noSeries: "series",
  noTags: "tags",
};
const SORTS = ["date-desc", "date-asc"];

export function parseSearch(sp) {
  const params = { ...DEFAULTS };
  params.query = sp.get("q") || "";
  for (const [key, name] of Object.entries(LISTS)) {
    params[key] = sp.getAll(name).filter(Boolean);
  }
  const no = (sp.get("no") || "").split(",");
  for (const [key, name] of Object.entries(NO_FLAGS)) {
    params[key] = no.includes(name);
  }
  const reviewed = sp.get("reviewed");
  params.reviewed = reviewed === "true" || reviewed === "false" ? reviewed : "";
  params.dateFrom = sp.get("from") || "";
  params.dateTo = sp.get("to") || "";
  const page = parseInt(sp.get("page"), 10);
  params.page = page >= 1 ? page : 1;
  params.sort = SORTS.includes(sp.get("sort")) ? sp.get("sort") : DEFAULTS.sort;
  params.view = sp.get("view") === "browse" ? "browse" : "search";
  return params;
}

export function toQueryString(params, { withView = true } = {}) {
  const sp = new URLSearchParams();
  if (params.query?.trim()) sp.set("q", params.query.trim());
  for (const [key, name] of Object.entries(LISTS)) {
    for (const value of params[key]) sp.append(name, value);
  }
  const no = Object.entries(NO_FLAGS)
    .filter(([key]) => params[key])
    .map(([, name]) => name);
  if (no.length) sp.set("no", no.join(","));
  if (params.reviewed) sp.set("reviewed", params.reviewed);
  if (params.dateFrom) sp.set("from", params.dateFrom);
  if (params.dateTo) sp.set("to", params.dateTo);
  if (params.page > 1) sp.set("page", String(params.page));
  if (params.sort !== DEFAULTS.sort) sp.set("sort", params.sort);
  if (withView && params.view === "browse") sp.set("view", "browse");
  return sp.toString();
}

export function toApiParams(params, limit = PAGE_SIZE) {
  const [sortBy, sortOrder] = params.sort.split("-");
  const api = {
    page: params.page,
    limit,
    sort_by: sortBy,
    sort_order: sortOrder,
  };
  if (params.query.trim()) api.q = params.query.trim();
  if (params.characters.length) api.characters = params.characters.join(",");
  if (params.series.length) api.series = params.series.join(",");
  if (params.tags.length) api.tags = params.tags.join(",");
  if (params.excludeCharacters.length)
    api.exclude_characters = params.excludeCharacters.join(",");
  if (params.excludeSeries.length)
    api.exclude_series = params.excludeSeries.join(",");
  if (params.excludeTags.length)
    api.exclude_tags = params.excludeTags.join(",");
  if (params.noCharacters) api.no_characters = true;
  if (params.noSeries) api.no_series = true;
  if (params.noTags) api.no_tags = true;
  if (params.reviewed) api.reviewed = params.reviewed === "true";
  if (params.dateFrom) api.date_from = params.dateFrom;
  if (params.dateTo) api.date_to = params.dateTo;
  return api;
}

export function filterCount(params) {
  return (
    params.characters.length +
    params.series.length +
    params.tags.length +
    params.excludeCharacters.length +
    params.excludeSeries.length +
    params.excludeTags.length +
    Object.keys(NO_FLAGS).filter((k) => params[k]).length +
    (params.reviewed ? 1 : 0) +
    (params.dateFrom || params.dateTo ? 1 : 0)
  );
}

export function hasAnyFilter(params) {
  return filterCount(params) > 0 || params.query.trim() !== "";
}
