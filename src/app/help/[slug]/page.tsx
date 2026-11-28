import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HELP_ARTICLES, helpArticle, type HelpBlock } from "@/lib/help";

export function generateStaticParams() {
  return HELP_ARTICLES.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: PageProps<"/help/[slug]">): Promise<Metadata> {
  const article = helpArticle((await params).slug);
  if (!article) return { title: "Help – Forgeboard" };
  return {
    title: `${article.title} – Forgeboard Help`,
    description: article.summary,
    alternates: { canonical: `/help/${article.slug}` },
  };
}

export default async function HelpArticlePage({ params }: PageProps<"/help/[slug]">) {
  const article = helpArticle((await params).slug);
  if (!article) notFound();

  const index = HELP_ARTICLES.indexOf(article);
  const next = HELP_ARTICLES[index + 1];

  return (
    <article className="max-w-2xl">
      <nav aria-label="Breadcrumb" className="text-sm text-slate-500">
        <Link href="/help" className="hover:text-white">
          Help
        </Link>
        <span aria-hidden> / </span>
        <span>{article.group}</span>
      </nav>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">{article.title}</h1>
      <p className="mt-3 text-lg leading-relaxed text-slate-400">{article.summary}</p>

      <div className="mt-10 space-y-5 leading-relaxed text-slate-300">
        {article.body.map((block, i) => (
          <Block key={i} block={block} />
        ))}
      </div>

      <div className="mt-14 flex flex-col gap-4 border-t border-white/10 pt-6 text-sm sm:flex-row sm:justify-between">
        <Link href="/help" className="text-slate-400 hover:text-white">
          ← All help articles
        </Link>
        {next && (
          <Link href={`/help/${next.slug}`} className="text-slate-300 hover:text-white">
            Next: {next.title} →
          </Link>
        )}
      </div>
    </article>
  );
}

function Block({ block }: { block: HelpBlock }) {
  if ("h" in block) return <h2 className="!mt-10 text-xl font-semibold text-white">{block.h}</h2>;
  if ("p" in block) return <p>{block.p}</p>;
  if ("note" in block)
    return <p className="rounded-lg border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-slate-400">{block.note}</p>;
  if ("steps" in block)
    return (
      <ol className="list-decimal space-y-2 pl-6 marker:text-slate-500">
        {block.steps.map((s) => (
          <li key={s} className="pl-1">
            {s}
          </li>
        ))}
      </ol>
    );
  return (
    <ul className="list-disc space-y-2 pl-6 marker:text-slate-500">
      {block.list.map((s) => (
        <li key={s} className="pl-1">
          {s}
        </li>
      ))}
    </ul>
  );
}
