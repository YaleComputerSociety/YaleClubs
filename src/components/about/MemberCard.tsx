import Image from "next/image";
import { Globe, Github, Linkedin } from "lucide-react";

interface MemberCardProps {
  member: Member;
}

type Member = {
  name: string;
  role: string;
  website?: string | undefined;
  linkedin?: string;
  github?: string;
  headshot?: string;
};

const MemberCard = ({ member }: MemberCardProps) => {
  if (!member) {
    return null;
  }

  return (
    <article className="member-card">
      {member.headshot && (
        <Image
          src={member.headshot}
          alt={`${member.name} headshot`}
          className="member-portrait"
          width={300}
          height={377}
          sizes="(max-width: 600px) calc(100vw - 32px), (max-width: 1100px) 45vw, 300px"
        />
      )}
      <div className="member-details">
        <h3>{member.name}</h3>
        <div className="member-role-row">
          <p>{member.role}</p>
          <div className="member-links">
            {member.website && (
              <a href={member.website} target="_blank" rel="noopener noreferrer" aria-label={`${member.name} website`}>
                <Globe size={14} aria-hidden="true" />
              </a>
            )}
            {member.github && (
              <a href={member.github} target="_blank" rel="noopener noreferrer" aria-label={`${member.name} GitHub`}>
                <Github size={14} aria-hidden="true" />
              </a>
            )}
            {member.linkedin && (
              <a
                href={member.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${member.name} LinkedIn`}
              >
                <Linkedin size={14} aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </div>
    </article>
  );
};

export default MemberCard;
