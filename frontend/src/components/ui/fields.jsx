import { useId } from "react";

export const inputClass =
  "w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-500 dark:placeholder-gray-400 min-h-[44px] focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60";

export function Input({ className = "", ...props }) {
  return <input className={`${inputClass} ${className}`} {...props} />;
}

export function Select({ className = "", ...props }) {
  return <select className={`${inputClass} ${className}`} {...props} />;
}

export function Textarea({ className = "", ...props }) {
  return <textarea className={`${inputClass} ${className}`} {...props} />;
}

/** A label tied to its control. `children` is a render function: (id) => control. */
export function Field({ label, help, className = "", children }) {
  const id = useId();
  return (
    <div className={className}>
      <label
        htmlFor={id}
        className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
      >
        {label}
      </label>
      {children(id)}
      {help && (
        <p className="mt-1 text-xs text-gray-600 dark:text-gray-400">{help}</p>
      )}
    </div>
  );
}
