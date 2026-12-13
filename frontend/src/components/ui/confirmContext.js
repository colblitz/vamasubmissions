import { createContext, useContext } from "react";

export const ConfirmContext = createContext(() => Promise.resolve(false));

/** const confirm = useConfirm(); if (await confirm({ title, message, confirmLabel, danger })) ... */
export function useConfirm() {
  return useContext(ConfirmContext);
}
