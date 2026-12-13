/** A white (dark: gray) panel with a hairline ring. */
export default function Card({
  as = "div",
  padding = "p-4",
  className = "",
  ...props
}) {
  const Tag = as;
  return (
    <Tag
      className={`bg-white dark:bg-gray-800 rounded-lg ring-1 ring-gray-200 dark:ring-gray-700 ${padding} ${className}`}
      {...props}
    />
  );
}
