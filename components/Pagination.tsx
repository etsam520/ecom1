import Link from "next/link";

function hrefFor(
  basePath: string,
  searchParams: Record<string, string | undefined>,
  page: number,
): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams)) {
    if (value && key !== "page") params.set(key, value);
  }
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `${basePath}?${query}` : basePath;
}

function pageWindow(page: number, totalPages: number): (number | "gap")[] {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, index) => index + 1);
  const pages = new Set<number>([1, totalPages, page - 1, page, page + 1]);
  if (page <= 3) [2, 3, 4].forEach((value) => pages.add(value));
  if (page >= totalPages - 2) [totalPages - 3, totalPages - 2, totalPages - 1].forEach((value) => pages.add(value));
  const sorted = [...pages].filter((value) => value >= 1 && value <= totalPages).sort((a, b) => a - b);
  const output: (number | "gap")[] = [];
  let previous = 0;
  for (const value of sorted) {
    if (previous && value - previous > 1) output.push("gap");
    output.push(value);
    previous = value;
  }
  return output;
}

export default function Pagination({
  page,
  totalPages,
  basePath,
  searchParams = {},
}: {
  page: number;
  totalPages: number;
  basePath: string;
  searchParams?: Record<string, string | undefined>;
}) {
  if (totalPages <= 1) return null;
  const items = pageWindow(page, totalPages);
  return (
    <nav className="mt-8 flex flex-wrap items-center justify-center gap-1.5" aria-label="Pagination">
      {page > 1 ? (
        <Link href={hrefFor(basePath, searchParams, page - 1)} className="btn btn-outline btn-sm">
          ← Previous
        </Link>
      ) : (
        <span className="btn btn-outline btn-sm pointer-events-none opacity-40">← Previous</span>
      )}
      {items.map((item, index) =>
        item === "gap" ? (
          <span key={`gap-${index}`} className="px-1 text-ink-soft">
            …
          </span>
        ) : (
          <Link
            key={item}
            href={hrefFor(basePath, searchParams, item)}
            aria-current={item === page ? "page" : undefined}
            className={`inline-flex h-9 min-w-9 items-center justify-center rounded-lg border px-2 text-sm font-semibold transition-colors ${
              item === page
                ? "border-ink bg-ink text-white"
                : "border-rule-strong bg-white text-ink hover:border-ink"
            }`}
          >
            {item}
          </Link>
        ),
      )}
      {page < totalPages ? (
        <Link href={hrefFor(basePath, searchParams, page + 1)} className="btn btn-outline btn-sm">
          Next →
        </Link>
      ) : (
        <span className="btn btn-outline btn-sm pointer-events-none opacity-40">Next →</span>
      )}
    </nav>
  );
}
