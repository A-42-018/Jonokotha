/** "On this page" links for long pages: a card at the side on wide screens (it stays in view), above the text on phones. */
export default function Toc({ label, items }: { label: string; items: { id: string; label: string }[] }) {
  return (
    <nav aria-label={label} className="jk-card rounded-2xl p-3 lg:sticky lg:top-20">
      <p className="px-2 pb-1 text-sm font-semibold text-muted">{label}</p>
      <ol className="flex flex-wrap gap-1 lg:flex-col">
        {items.map((x) => (
          <li key={x.id}>
            <a href={`#${x.id}`} className="flex min-h-11 items-center rounded-xl px-2 text-sm font-medium text-civic hover:underline focus-visible:outline-2 focus-visible:outline-civic">{x.label}</a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
