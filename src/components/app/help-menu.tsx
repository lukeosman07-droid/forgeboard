"use client";

import Link from "next/link";
import { Popover } from "@/components/work/ui";
import { HELP_ARTICLES } from "@/lib/help";

// The "?" button in the top bar: every help article, opened in a new tab so
// the work in progress stays put.
export default function HelpMenu() {
  return (
    <Popover
      align="right"
      trigger={({ toggle, open }) => (
        <button
          type="button"
          onClick={toggle}
          aria-label="Help"
          aria-expanded={open}
          className="grid h-9 w-9 place-items-center rounded-lg text-slate-400 hover:bg-white/5 hover:text-white"
        >
          <span aria-hidden className="grid h-5 w-5 place-items-center rounded-full border-[1.5px] border-current text-[11px] font-bold leading-none">
            ?
          </span>
        </button>
      )}
    >
      {(close) => (
        <nav aria-label="Help articles" className="w-72 max-w-[calc(100vw-2rem)] py-1">
          <p className="px-3 py-2 text-sm font-semibold text-white">Help</p>
          <ul className="max-h-80 overflow-y-auto">
            {HELP_ARTICLES.map((a) => (
              <li key={a.slug}>
                <Link
                  href={`/help/${a.slug}`}
                  target="_blank"
                  rel="noopener"
                  onClick={close}
                  className="block px-3 py-1.5 text-sm text-slate-300 hover:bg-white/5 hover:text-white"
                >
                  {a.title}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-1 flex justify-between border-t border-white/10 px-3 py-2 text-xs">
            <Link href="/help" target="_blank" rel="noopener" onClick={close} className="font-medium text-slate-300 hover:text-white">
              All articles
            </Link>
            <Link href="/contact" target="_blank" rel="noopener" onClick={close} className="font-medium text-slate-300 hover:text-white">
              Contact support
            </Link>
          </div>
        </nav>
      )}
    </Popover>
  );
}
