import Dropdown from "@/components/faq/Dropdown";
import { FEEDBACK_FORM_URL } from "@/lib/links";
import "@/app/display.css";
import "@/app/supporting-pages.css";

const sections = [
  {
    title: "About Us",
    faqs: [
      {
        question: "What is YaleClubs?",
        answer: "YaleClubs is a platform for Yale students to learn more about the clubs and organizations on campus.",
      },
      {
        question: "Who runs YaleClubs?",
        answer: "YaleClubs is run by a small team of volunteers within the Yale Computer Society.",
        links: [
          { label: "Team", url: "/about" },
          { label: "Yale Computer Society", url: "https://yalecomputersociety.org/" },
        ],
      },
      {
        question: "What is the problem with club finding currently / Why YaleClubs?",
        answer: "Other resources are difficult to traverse and lack updated information for unofficial clubs at Yale.",
      },
    ],
  },
  {
    title: "Using YaleClubs",
    faqs: [
      {
        question: "Who can use YaleClubs?",
        answer:
          "The YaleClubs catalog of organizations is publicly accessible; however, only Yale students can view the associated events.",
      },
      {
        question: "Where can I submit feedback or bugs?",
        answer:
          "If you have a suggestion or find a bug, please submit our General Feedback Form. We'll be in touch as soon as possible.",
        links: [{ label: "General Feedback Form", url: FEEDBACK_FORM_URL }],
      },
      {
        question: "How can I contribute?",
        answer:
          "The YaleClubs website is open-source and available at our GitHub Repository. If you'd like to join the team, apply to the Yale Computer Society.",
        links: [
          { label: "GitHub Repository", url: "https://github.com/YaleComputerSociety/yaleclubs" },
          { label: "Yale Computer Society", url: "https://yalecomputersociety.org/join" },
        ],
      },
      {
        question: "Do you have a privacy policy?",
        answer: "You can find our Privacy Policy here.",
        links: [{ label: "Privacy Policy", url: "/privacy-policy" }],
      },
    ],
  },
];

export default function FAQ() {
  return (
    <div className="club-display supporting-page info-page">
      <main className="supporting-content">
        <header className="info-intro">
          <h1 className="info-title">Frequently Asked Questions</h1>
          <p className="info-lede">
            Have another question?{" "}
            <a className="supporting-link" href={FEEDBACK_FORM_URL} target="_blank" rel="noopener noreferrer">
              Contact us
            </a>
            .
          </p>
        </header>
        {sections.map((section) => (
          <section key={section.title} className="info-section">
            <h2 className="info-section-title">{section.title}</h2>
            <div className="faq-list">
              {section.faqs.map((faq) => (
                <Dropdown key={faq.question} question={faq.question} answer={faq.answer} links={faq.links || []} />
              ))}
            </div>
          </section>
        ))}
      </main>
    </div>
  );
}
