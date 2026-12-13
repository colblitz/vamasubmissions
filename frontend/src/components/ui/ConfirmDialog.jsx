import { useCallback, useRef, useState } from "react";
import Button from "./Button";
import { ConfirmContext } from "./confirmContext";

export function ConfirmProvider({ children }) {
  const [options, setOptions] = useState(null);
  const resolver = useRef(null);
  const dialog = useRef(null);

  const confirm = useCallback(
    (opts) =>
      new Promise((resolve) => {
        resolver.current = resolve;
        setOptions(opts);
      }),
    [],
  );

  const close = (answer) => {
    resolver.current?.(answer);
    resolver.current = null;
    setOptions(null);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {options && (
        <dialog
          ref={(el) => {
            dialog.current = el;
            if (el && !el.open) el.showModal();
          }}
          aria-labelledby="confirm-title"
          onCancel={(e) => {
            e.preventDefault();
            close(false);
          }}
          onClick={(e) => {
            if (e.target === dialog.current) close(false);
          }}
          className="m-auto w-[min(92vw,26rem)] rounded-xl p-0 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 shadow-xl backdrop:bg-black/50"
        >
          <div className="p-5">
            <h2 id="confirm-title" className="text-lg font-semibold">
              {options.title || "Are you sure?"}
            </h2>
            {options.message && (
              <p className="mt-2 text-sm text-gray-700 dark:text-gray-300">
                {options.message}
              </p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <Button
                variant="secondary"
                onClick={() => close(false)}
                autoFocus
              >
                {options.cancelLabel || "Cancel"}
              </Button>
              <Button
                variant={options.danger ? "danger" : "primary"}
                onClick={() => close(true)}
              >
                {options.confirmLabel || "OK"}
              </Button>
            </div>
          </div>
        </dialog>
      )}
    </ConfirmContext.Provider>
  );
}
