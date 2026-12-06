export function trackRecommendationOpen(clubId: string) {
  fetch("/api/analytics/event", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clubId, eventType: "recommendation_open" }),
    keepalive: true,
  }).catch(() => {});
}
