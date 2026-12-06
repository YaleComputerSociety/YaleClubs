import { NextResponse } from "next/server";
import connectToDatabase from "@/lib/mongodb";
import { ClubAnalyticsEvent } from "@/lib/models/ClubAnalyticsEvent";
import { getAuthenticatedNetId } from "@/lib/serverUtils";

export async function GET() {
  const userId = await getAuthenticatedNetId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    await connectToDatabase();
    const clubIds = await ClubAnalyticsEvent.distinct("clubId", { userId, eventType: "recommendation_open" });
    return NextResponse.json({ clubIds: clubIds.map(String) });
  } catch (error) {
    console.error("Failed to load recommendation opens:", error);
    return NextResponse.json({ error: "Failed to load recommendation opens" }, { status: 500 });
  }
}
