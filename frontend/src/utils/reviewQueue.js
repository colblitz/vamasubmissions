// Posts skipped in this browser tab while working through the Review queue.
const KEY = "reviewSkipped";

export function getSkipped() {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) || "[]");
  } catch {
    return [];
  }
}

export function setSkipped(ids) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    // storage unavailable: skipped posts may come back
  }
}
