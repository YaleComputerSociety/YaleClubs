"use client";

import { useId, useState } from "react";
import { SlArrowDown, SlArrowRight } from "react-icons/sl";

interface Link {
  label: string;
  url: string;
}

interface DropdownProps {
  question: string;
  answer: string;
  links?: Link[];
}

// Turn each link label found in the answer into a link; external URLs open in a new tab.
const linkify = (answer: string, links: Link[]) => {
  let parts: (string | React.ReactElement)[] = [answer];
  links.forEach(({ label, url }) => {
    const external = /^https?:/.test(url);
    parts = parts.flatMap((part) => {
      if (typeof part !== "string") return [part];
      return part.split(new RegExp(`(${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "i")).map((piece, i) =>
        i % 2 === 1 ? (
          <a
            key={`${label}-${i}`}
            href={url}
            className="supporting-link"
            {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          >
            {piece}
          </a>
        ) : (
          piece
        ),
      );
    });
  });
  return parts;
};

export default function Dropdown({ question, answer, links = [] }: DropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const answerId = useId();

  return (
    <div className={`faq-item ${isOpen ? "open" : ""}`}>
      <button
        className="faq-question"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-controls={answerId}
      >
        <span>{question}</span>
        {isOpen ? <SlArrowDown aria-hidden="true" /> : <SlArrowRight aria-hidden="true" />}
      </button>
      <div id={answerId} className="faq-answer" hidden={!isOpen}>
        <p>{linkify(answer, links)}</p>
      </div>
    </div>
  );
}
