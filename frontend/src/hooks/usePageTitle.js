import { useEffect } from "react";

const SITE = "VAMA Posts";

/** Puts the page's name in the browser tab: "Search · VAMA Posts". */
export default function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · ${SITE}` : SITE;
    return () => {
      document.title = SITE;
    };
  }, [title]);
}
