import { render, screen } from "@testing-library/react";

jest.mock("next/link", () => {
  return ({ href, children, ...props }: any) => (
    <a href={typeof href === "string" ? href : href?.pathname} {...props}>
      {children}
    </a>
  );
});

jest.mock("next/image", () => {
  return (props: any) => {
    const src = typeof props.src === "string" ? props.src : (props.src?.src ?? "");
    return <img alt={props.alt} src={src} width={props.width} height={props.height} />;
  };
});

import Footer from "../src/components/Footer";

describe("Footer", () => {
  it("renders the logo, tagline, and YaleClubs wordmark", () => {
    render(<Footer />);
    expect(screen.getByAltText("Logo")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Find your community" })).toBeInTheDocument();
    expect(screen.getByAltText("YaleClubs")).toHaveAttribute("src", "/assets/yaleclubs-wordmark.svg");
  });

  it("renders the logo link pointing to home", () => {
    render(<Footer />);
    expect(screen.getByRole("link", { name: "YaleClubs home" })).toHaveAttribute("href", "/");
  });

  it("renders the Yale Computer Society link", () => {
    render(<Footer />);
    const ycsLink = screen.getByText("yale computer society (y/cs)");
    expect(ycsLink).toHaveAttribute("href", "https://yalecomputersociety.org/");
    expect(ycsLink).toHaveAttribute("target", "_blank");
  });

  it("renders the Design at Yale link", () => {
    render(<Footer />);
    const dayLink = screen.getByText("design at yale (day)");
    expect(dayLink).toHaveAttribute("href", "https://designatyale.com/");
  });

  it("renders the current year in the copyright notice", () => {
    render(<Footer />);
    const year = new Date().getFullYear().toString();
    expect(screen.getByText(`© ${year} YaleClubs`)).toBeInTheDocument();
  });

  it("renders Explore section with Browse, Events, and Analytics links", () => {
    render(<Footer />);
    expect(screen.getByRole("heading", { name: "Explore" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Events" })).toHaveAttribute("href", "/Events");
    expect(screen.getByRole("link", { name: "Analytics" })).toHaveAttribute("href", "/analytics");
  });

  it("renders Support section with FAQ, Privacy Policy, and Feedback links", () => {
    render(<Footer />);
    expect(screen.getByRole("heading", { name: "Support" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "FAQ" })).toHaveAttribute("href", "/faq");
    expect(screen.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy-policy");
    expect(screen.getByRole("link", { name: "Feedback" })).toHaveAttribute(
      "href",
      "https://docs.google.com/forms/d/e/1FAIpQLScB-lHALXGdxMAiKmNXcKmvKvsm1a771UO3Yxg8R6yzdcS1jg/viewform?usp=dialog",
    );
  });

  it("renders About section with Team, Release Notes, and GitHub links", () => {
    render(<Footer />);
    expect(screen.getByRole("heading", { name: "About" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Team" })).toHaveAttribute("href", "/about");
    expect(screen.getByRole("link", { name: "Release Notes" })).toHaveAttribute("href", "/release-notes");
    const githubLink = screen.getByRole("link", { name: "GitHub" });
    expect(githubLink).toHaveAttribute("href", "https://github.com/YaleComputerSociety/yaleclubs");
    expect(githubLink).toHaveAttribute("target", "_blank");
  });
});
