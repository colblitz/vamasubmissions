/**
 * A set of chip buttons that is one stop in the tab order: Tab enters the group, the arrow keys move
 * between the chips (a result card can have a dozen of them, and a page has twenty cards).
 * The chips must be <button data-chip>; they are made unfocusable by Tab except the first.
 */
export default function ChipGroup({ label, className = "", children }) {
  const onKeyDown = (e) => {
    const keys = [
      "ArrowRight",
      "ArrowLeft",
      "ArrowDown",
      "ArrowUp",
      "Home",
      "End",
    ];
    if (!keys.includes(e.key)) return;
    const chips = [...e.currentTarget.querySelectorAll("[data-chip]")];
    const i = chips.indexOf(document.activeElement);
    if (i < 0) return;
    let next = i;
    if (e.key === "Home") next = 0;
    else if (e.key === "End") next = chips.length - 1;
    else if (e.key === "ArrowRight" || e.key === "ArrowDown")
      next = Math.min(i + 1, chips.length - 1);
    else next = Math.max(i - 1, 0);
    e.preventDefault();
    chips[next]?.focus();
  };
  return (
    <div
      role="group"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={className}
    >
      {children}
    </div>
  );
}
