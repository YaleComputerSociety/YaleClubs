import "@/app/display.css";
import "@/app/supporting-pages.css";
import React from "react";
import Image from "next/image";
import "./about.css";
import MemberCard from "@/components/about/MemberCard";

const AboutPage: React.FC = () => {
  return (
    <div className="club-display supporting-page about-page">
      <main className="supporting-content">
        <div className="about-intro">
          <h1 className="supporting-title">
            Welcome to{" "}
            <span className="about-wordmark">
              <Image src="/assets/logo.svg" alt="" width={64} height={66} />
              YaleClubs
            </span>
          </h1>
          <div className="about-intro-columns">
            <div className="about-overview">
              <p className="about-description">
                YaleClubs provides a streamlined platform to explore student organizations at Yale University. Whether
                you are a first-year seeking your niche or looking for activities to balance academics, YaleClubs
                connects you to student reviews, organization descriptions, and club details—all in one place.
              </p>
              <p className="about-description">
                YaleClubs is a project of the{" "}
                <a
                  href={"https://yalecomputersociety.org/"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="supporting-link"
                >
                  Yale Computer Society
                </a>
              </p>
            </div>
            <div className="about-benefits">
              <div>
                <h2>Why use Yale Clubs as a Club Member?</h2>
                <p>Discover organizations, read student reviews, and follow clubs that interest you.</p>
              </div>
              <div>
                <h2>Why use Yale Clubs as a Club Leader?</h2>
                <p>Share your club’s activities and help students find your community.</p>
              </div>
            </div>
          </div>
        </div>

        <div className="about-team">
          <h2 className="supporting-section-title">Our Team</h2>
          <div className="team-grid">
            {teamMembers.map((member) => (
              <div key={member.name} className="team-card">
                <MemberCard member={member}></MemberCard>
              </div>
            ))}
          </div>
        </div>

        <div className="about-team">
          <h2 className="supporting-section-title">YaleClubs Alumni</h2>
          <div className="team-grid">
            {previousTeamMembers.map((member) => (
              <div key={member.name} className="team-card">
                <MemberCard member={member}></MemberCard>
              </div>
            ))}
          </div>
        </div>
        <p className="about-thanks">Thank you for visiting YaleClubs!</p>
      </main>
    </div>
  );
};

const teamMembers = [
  {
    name: "Francis Fan",
    role: "Team Lead",
    headshot: "/assets/people/francis.jpg",
    website: "https://francis-fan05.onrender.com/",
    linkedin: "https://www.linkedin.com/in/francis-fan-51293a236/",
    github: "https://github.com/francisfan0",
  },
  {
    name: "Grady Yu",
    role: "Team Lead",
    headshot: "/assets/people/grady.jpg",
    website: "https://gradyyu.dev/",
    linkedin: "https://www.linkedin.com/in/gradyyu/",
    github: "https://github.com/Ragyudy",
  },
  {
    name: "Helen Huang",
    role: "Product Designer",
    headshot: "/assets/people/helen.jpg",
    website: "https://www.helens.design/",
    linkedin: "https://www.linkedin.com/in/hailuen",
  },
  {
    name: "Milind Kapadiya",
    role: "Developer",
    headshot: "/assets/people/milind.jpg",
    website: "https://milindkapadiya.com",
    linkedin: "https://www.linkedin.com/in/milind-kapadiya/",
    github: "https://github.com/milindkapadiya-ctrl",
  },
  {
    name: "Enisse Ndikumana",
    role: "Developer",
    headshot: "/assets/people/enisse.jpg",
  },
  {
    name: "Sophia Chen",
    role: "Developer",
    headshot: "/assets/people/sophia.png",
    linkedin: "https://www.linkedin.com/in/sophiachen3666/",
  },
  {
    name: "Steven Breger",
    role: "Developer",
    headshot: "/assets/people/steven.png",
    linkedin: "https://www.linkedin.com/in/steven-breger/",
    github: "https://github.com/sbreger11",
  },
  {
    name: "Vihaan Sondhi",
    role: "Developer",
    headshot: "/assets/people/vihaan.jpg",
  },
];

const previousTeamMembers = [
  {
    name: "Addison Goolsbee",
    role: "Team Lead",
    website: "https://addisongoolsbee.com",
    headshot: "/assets/people/addison.jpg",
    linkedin: "https://www.linkedin.com/in/addisongoolsbee/",
    github: "https://github.com/addisongoolsbee",
  },
  {
    name: "Lauren Lee",
    role: "Developer",
    headshot: "/assets/people/lauren.jpg",
    linkedin: "https://www.linkedin.com/in/laurenwylee/",
    github: "https://github.com/laurenwylee",
  },
  {
    name: "Ethan Mathieu",
    role: "Developer",
    headshot: "/assets/people/ethan.jpg",
    website: "https://ethanmathieu.com/",
    linkedin: "https://www.linkedin.com/in/ethan-mathieu/",
    github: "https://github.com/emath12",
  },
  {
    name: "Alyssa Quarles",
    role: "Developer",
    headshot: "/assets/people/alyssa.png",
    linkedin: "https://www.linkedin.com/in/alyssa-quarles-65735b316/",
    github: "https://github.com/AlyssaQuarles1",
  },
  {
    name: "Lucas Huang",
    role: "Developer",
    headshot: "/assets/people/lucas.jpg",
    website: "https://lucashua.ng/",
    linkedin: "https://www.linkedin.com/in/huangl16/",
    github: "https://github.com/Quintec",
  },
  {
    name: "Koray Akduman",
    role: "Developer",
    headshot: "/assets/people/koray.jpg",
    website: "https://korayakduman.com",
    linkedin: "https://www.linkedin.com/in/korayakduman/",
    github: "https://github.com/kakduman",
  },
  // {
  //   name: "Marie Bong",
  //   role: "Marketing Lead",
  //   headshot: "/assets/people/marie.jpg",
  //   linkedin: "https://www.linkedin.com/in/mariebong/",
  // },
  // {
  //   name: "Michelle Zheng",
  //   role: "Marketing",
  //   headshot: "/assets/people/michy.jpg",
  //   linkedin: "https://www.linkedin.com/in/mzheng8/",
  // },
  // {
  //   name: "Amanda Huang",
  //   role: "Marketing",
  //   headshot: "/assets/people/amanda.jpg",
  //   linkedin: "https://linkedin.com/in/amandaminhuang/",
  // },
  // {
  //   name: "Lily Lin",
  //   role: "UX Designer",
  //   headshot: "/assets/people/lily.jpg",
  //   linkedin: "https://linkedin.com/in/zhiyu-lily-lin/",
  // },
  // {
  //   name: "Matteo Balbarin",
  //   role: "Marketing Ops",
  //   headshot: "/assets/people/matteo.jpg",
  //   linkedin: "https://linkedin.com/in/mateo-balbarin-849395237/",
  //   github: "https://github.com/mateo1442/",
  // },
  // {
  //   name: "Michael Chu",
  //   role: "Ideas Man",
  //   headshot: "/assets/people/michael.jpg",
  //   linkedin: "https://linkedin.com/in/michael-chu-a28034203/",
  // },
];

export default AboutPage;
