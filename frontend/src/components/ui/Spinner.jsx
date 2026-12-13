/** A centred spinner for a page or panel that is loading. */
export default function Spinner({ label = "Loading", className = "py-24" }) {
  return (
    <div className={`text-center ${className}`} role="status">
      <div
        className="inline-block animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600 dark:border-blue-400"
        aria-hidden="true"
      />
      <span className="sr-only">{label}</span>
    </div>
  );
}
