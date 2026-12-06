"use client";

import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";

export default function BackToTop() {
  const [showBackToTop, setShowBackToTop] = useState(false);
  useEffect(() => {
    let previousY = window.scrollY;
    let upwardDistance = 0;
    const onScroll = () => {
      const y = window.scrollY;
      upwardDistance = y < previousY ? upwardDistance + previousY - y : 0;
      if (y < 300 || y > previousY) setShowBackToTop(false);
      else if (upwardDistance > 40) setShowBackToTop(true);
      previousY = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <>
      {showBackToTop && (
        <button
          className="browse-back-to-top"
          onClick={() => {
            window.scrollTo({
              top: 0,
              behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
            });
            setShowBackToTop(false);
          }}
        >
          <ArrowUp size={18} aria-hidden="true" />
          Back to top
        </button>
      )}
    </>
  );
}
