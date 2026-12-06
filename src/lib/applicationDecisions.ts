export type ApplicationDecision = "pending" | "accepted" | "declined";

export const decisionLabels: Record<ApplicationDecision, string> = {
  pending: "Pending review",
  accepted: "Accepted",
  declined: "Declined",
};

export const decisionStyles: Record<ApplicationDecision, string> = {
  pending: "bg-amber-50 text-amber-800",
  accepted: "bg-green-50 text-green-700",
  declined: "bg-red-50 text-red-700",
};
