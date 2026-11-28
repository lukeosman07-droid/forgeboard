import type { Metadata } from "next";
import Link from "next/link";
import { HELP_ARTICLES, type HelpArticle } from "@/lib/help";

export const metadata: Metadata = {
  title: "Help – Forgeboard",
  description: "Short guides to setting up Forgeboard, inviting your team, RFIs and submittals, design reviews, billing and export.",
  alternates: { canonical: "/help" },
};

const GROUPS: HelpArticle["group"][] = ["Getting started", "Daily work", "Registers", "Account"];

export default function HelpIndex() {
  return (
    <>
      <p className="font-mono text-xs uppercase tracking-[0.14em] text-slate-500">Help</p>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-4xl">How to use Forgeboard</h1>
      <p className="mt-4 max-w-2xl leading-relaxed text-slate-400">
        Short guides to the things people ask about most. Can&apos;t find what you need?{" "}
        <Link href="/contact" className="text-orange-300 underline decoration-orange-300/30 underline-offset-4 hover:text-orange-200">
          Contact us
        </Link>
        .
      </p>

      <div className="mt-12 space-y-12">
        {GROUPS.map((group) => (
          <section key={group} aria-labelledby={`group-${group}`}>
            <h2 id={`group-${group}`} className="text-sm font-semibold text-slate-300">
              {group}
            </h2>
            <ul className="mt-4 grid gap-px overflow-hidden rounded-lg border border-white/[0.07] bg-white/[0.07] sm:grid-cols-2">
              {HELP_ARTICLES.filter((a) => a.group === group).map((a) => (
                <li key={a.slug} className="bg-slate-950 sm:last:odd:col-span-2">
                  <Link href={`/help/${a.slug}`} className="block h-full p-5 transition hover:bg-white/[0.03]">
                    <span className="font-medium text-white">{a.title}</span>
                    <span className="mt-1.5 block text-sm leading-relaxed text-slate-400">{a.summary}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
