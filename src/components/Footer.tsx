import Link from "next/link";
import Image from "next/image";
import { FEEDBACK_FORM_URL } from "@/lib/links";

const LINK_GROUPS: { title: string; links: { label: string; href: string; external?: boolean }[] }[] = [
  {
    title: "Explore",
    links: [
      { label: "Browse", href: "/" },
      { label: "Events", href: "/Events" },
      { label: "Analytics", href: "/analytics" },
    ],
  },
  {
    title: "Support",
    links: [
      { label: "FAQ", href: "/faq" },
      { label: "Privacy Policy", href: "/privacy-policy" },
      { label: "Feedback", href: FEEDBACK_FORM_URL, external: true },
    ],
  },
  {
    title: "About",
    links: [
      { label: "Team", href: "/about" },
      { label: "Release Notes", href: "/release-notes" },
      { label: "GitHub", href: "https://github.com/YaleComputerSociety/yaleclubs", external: true },
    ],
  },
];

export default function Footer() {
  return (
    <footer className="global-footer">
      <div className="global-footer-inner">
        <div className="global-footer-top">
          <div className="global-footer-brand">
            <Link href="/" className="global-footer-brand-link" aria-label="YaleClubs home">
              <Image src="/assets/logo.svg" alt="Logo" width={40} height={40} unoptimized />
            </Link>
            <div className="global-footer-brand-text">
              <h2 className="global-footer-tagline">Find your community</h2>
              <p className="global-footer-credit">
                a{" "}
                <a href="https://yalecomputersociety.org/" target="_blank" rel="noreferrer">
                  yale computer society (y/cs)
                </a>{" "}
                and{" "}
                <a href="https://designatyale.com/" target="_blank" rel="noreferrer">
                  design at yale (day)
                </a>{" "}
                product
              </p>
            </div>
          </div>

          <nav className="global-footer-links" aria-label="Footer">
            {LINK_GROUPS.map((group) => (
              <div key={group.title} className="global-footer-link-group">
                <h3>{group.title}</h3>
                <ul>
                  {group.links.map((link) => (
                    <li key={link.label}>
                      {link.external ? (
                        <a href={link.href} target="_blank" rel="noreferrer">
                          {link.label}
                        </a>
                      ) : (
                        <Link href={link.href}>{link.label}</Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className="global-footer-bottom">
          <p className="global-footer-copyright">© {new Date().getFullYear()} YaleClubs</p>
          {/* A plain <img>: the SVG scales with the footer, which next/image's fixed-size checks flag in dev. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/assets/yaleclubs-wordmark.svg"
            alt="YaleClubs"
            width={1268}
            height={189}
            className="global-footer-wordmark"
            loading="lazy"
          />
        </div>
      </div>
    </footer>
  );
}
