import { Suspense } from "react";
import Footer from "@/components/Footer";
import NavAuth, { NavAuthFallback } from "@/components/NavAuth";
import Navbar from "@/components/Navbar";

// Frame for the help center: /help and /help/<article>.
export default function HelpLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Navbar
        auth={
          <Suspense fallback={<NavAuthFallback />}>
            <NavAuth />
          </Suspense>
        }
        mobileAuth={
          <Suspense fallback={<NavAuthFallback mobile />}>
            <NavAuth mobile />
          </Suspense>
        }
      />
      <main className="flex-1">
        <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 sm:py-20">{children}</div>
      </main>
      <Footer />
    </>
  );
}
