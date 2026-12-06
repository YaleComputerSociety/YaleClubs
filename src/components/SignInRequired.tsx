"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Lock } from "lucide-react";
import { casSignInHref } from "@/lib/devLogin";
import "@/app/display.css";
import "@/app/supporting-pages.css";

/** Shown in place of a page that needs a Yale sign-in. Signing in returns to the same page. */
export default function SignInRequired({ title, description }: { title: string; description: string }) {
  const pathname = usePathname();
  // Keep the query (e.g. ?clubId=…) so signing in returns to the exact page. Read after mount to stay SSR-safe.
  const [returnPath, setReturnPath] = useState(pathname);
  useEffect(() => setReturnPath(window.location.pathname + window.location.search), [pathname]);
  return (
    <div className="club-display supporting-page info-page">
      <main className="supporting-content status-content">
        <div className="status-icon" aria-hidden="true">
          <Lock size={26} />
        </div>
        <h1 className="info-title">{title}</h1>
        <p className="info-lede">{description}</p>
        <div className="status-actions">
          <a href={casSignInHref(returnPath)} className="status-button primary">
            Sign in with Yale
          </a>
          <Link href="/" className="status-button">
            Browse clubs
          </Link>
        </div>
      </main>
    </div>
  );
}
