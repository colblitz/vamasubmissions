// Character and series names look the same everywhere (search cards, post page, name editor).
const BASE = "rounded text-xs";
export const CHARACTER_CHIP = `${BASE} bg-[hsl(0deg_75%_36%)] text-white dark:bg-[hsl(0deg_60%_40%)]`;
export const SERIES_CHIP = `${BASE} bg-[hsl(19deg_33%_90%)] text-[hsl(19deg_33%_20%)] dark:bg-[hsl(19deg_22%_26%)] dark:text-[hsl(19deg_40%_90%)]`;
export const NAME_CHIP = { characters: CHARACTER_CHIP, series: SERIES_CHIP };
