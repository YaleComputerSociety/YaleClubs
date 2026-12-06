"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Calendar, Compass, Info, UserCircle } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { casSignInHref } from "@/lib/devLogin";
import { yalemojiBackgroundStyle } from "@/lib/yalemojiCache";
import YaleMojiIdentity from "@/components/yalemoji/YaleMojiIdentity";
import { useYaleMoji } from "@/components/yalemoji/useYaleMoji";
import { HeaderSlotTarget } from "./HeaderSlots";

/** The site header, rendered once by the root layout. Pages add controls through <HeaderSlot>. */
export default function DisplayHeader() {
  const { isLoggedIn, logout, user } = useAuth();
  const { avatar, showPrompt, hideAvatar } = useYaleMoji(isLoggedIn ? user?.netid : undefined);
  const pathname = usePathname();
  const profileMenuRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const closeOutside = (event: PointerEvent) => {
      const menu = profileMenuRef.current;
      if (menu && !menu.contains(event.target as Node)) menu.open = false;
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      const menu = profileMenuRef.current;
      if (event.key === "Escape" && menu?.open) {
        menu.open = false;
        menu.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);
  return (
    <div className="nav-spacer">
      <header className="nav">
        <div className="nav-inner">
          <nav className="nav-left" aria-label="Primary">
            <Link className="nav-logo" href="/" aria-label="YaleClubs home">
              <Image className="nav-brand-mark" src="/assets/logo.svg" alt="" width={22} height={23} unoptimized />
            </Link>
            <HeaderSlotTarget name="nav" />
            <Link
              className={`nav-link ${pathname === "/" ? "active" : ""}`}
              href="/"
              aria-label="Discover"
              aria-current={pathname === "/" ? "page" : undefined}
            >
              <Compass size={16} />
              <span className="nav-label">Discover</span>
            </Link>
            <Link
              className={`nav-link ${pathname.startsWith("/Events") ? "active" : ""}`}
              href="/Events"
              aria-label="Events"
              aria-current={pathname.startsWith("/Events") ? "page" : undefined}
            >
              <Calendar size={16} />
              <span className="nav-label">Events</span>
            </Link>
            {/* Mobile tab row only; desktop keeps About on the right. */}
            <Link
              className={`nav-link mobile-tab ${pathname === "/about" ? "active" : ""}`}
              href="/about"
              aria-current={pathname === "/about" ? "page" : undefined}
            >
              <Info size={16} />
              <span className="nav-label">About</span>
            </Link>
          </nav>
          <nav className="nav-right" aria-label="Account">
            {isLoggedIn && (
              <Link
                className={`nav-link secondary-link ${pathname === "/analytics" ? "active" : ""}`}
                href="/analytics"
                aria-current={pathname === "/analytics" ? "page" : undefined}
              >
                Analytics
              </Link>
            )}
            <Link
              className={`nav-link secondary-link ${pathname === "/about" ? "active" : ""}`}
              href="/about"
              aria-current={pathname === "/about" ? "page" : undefined}
            >
              About
            </Link>
            <HeaderSlotTarget name="actions" />
            {isLoggedIn ? (
              <details className="profile-menu" ref={profileMenuRef}>
                <summary className="icon-btn profile-avatar-button" aria-label="Profile menu">
                  {avatar ? (
                    // The Yalemoji's colored square, with the face zoomed in to fill it (the face image has
                    // empty space around it).
                    <span className="profile-avatar" style={yalemojiBackgroundStyle(avatar.background_url, 32)}>
                      <Image
                        src={avatar.png_url}
                        alt="Your Yalemoji"
                        width={32}
                        height={32}
                        unoptimized
                        onError={hideAvatar}
                      />
                    </span>
                  ) : (
                    <UserCircle className="profile-avatar" />
                  )}
                </summary>
                <div className="profile-menu-items">
                  <YaleMojiIdentity variant="menu" avatar={avatar} showPrompt={showPrompt} onError={hideAvatar} />
                  <Link
                    href="/Profile"
                    onClick={() => {
                      if (profileMenuRef.current) profileMenuRef.current.open = false;
                    }}
                  >
                    Profile
                  </Link>
                  <Link
                    href="/my-apps"
                    onClick={() => {
                      if (profileMenuRef.current) profileMenuRef.current.open = false;
                    }}
                  >
                    My Apps
                  </Link>
                  <button
                    onClick={async () => {
                      if (profileMenuRef.current) profileMenuRef.current.open = false;
                      await logout();
                    }}
                  >
                    Sign Out
                  </button>
                </div>
              </details>
            ) : (
              <a className="nav-link" href={casSignInHref(pathname)}>
                Sign In
              </a>
            )}
          </nav>
        </div>
      </header>
    </div>
  );
}
