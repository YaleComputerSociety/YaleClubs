import Link from "next/link";
import Image from "next/image";
import "@/app/display.css";
import "@/app/supporting-pages.css";

export default function NotFound() {
  return (
    <div className="club-display supporting-page info-page">
      <main className="supporting-content status-content">
        <Image src="/assets/logo.svg" alt="" width={72} height={74} className="status-mark" unoptimized />
        <p className="status-code">404</p>
        <h1 className="info-title">Page not found</h1>
        <p className="info-lede">The page you’re looking for doesn’t exist or may have moved.</p>
        <div className="status-actions">
          <Link href="/" className="status-button primary">
            Browse clubs
          </Link>
          <Link href="/Events" className="status-button">
            See events
          </Link>
        </div>
      </main>
    </div>
  );
}
