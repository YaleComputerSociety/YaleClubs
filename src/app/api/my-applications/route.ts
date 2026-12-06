import { NextResponse } from "next/server";
import connectToDatabase from "@/lib/mongodb";
import { getApplicationUser } from "@/lib/applicationAuth";
import ApplicationSubmission from "@/lib/models/ApplicationSubmission";
import ApplicationForm from "@/lib/models/ApplicationForm";
import Club from "@/lib/models/Club";

export async function GET(request: Request) {
  try {
    const auth = await getApplicationUser();
    if (!auth.user) return NextResponse.json({ error: auth.error }, { status: auth.status });
    const before = new URL(request.url).searchParams.get("before");
    if (before !== null && !/^[a-f\d]{24}$/i.test(before)) {
      return NextResponse.json({ error: "Invalid page cursor." }, { status: 400 });
    }
    await connectToDatabase();
    const results = await ApplicationSubmission.find({
      applicantNetid: auth.user.netid,
      ...(before ? { _id: { $lt: before } } : {}),
    })
      .select("_id formId answers snapshot submittedAt decision decidedAt")
      .sort({ _id: -1 })
      .limit(21)
      .populate({
        path: "formId",
        model: ApplicationForm,
        select: "title closesAt questions clubId",
        populate: { path: "clubId", model: Club, select: "name" },
      })
      .lean();
    const submissions = results.slice(0, 20);
    return NextResponse.json(
      {
        submissions,
        nextCursor: results.length > 20 ? String(submissions[submissions.length - 1]._id) : null,
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    console.error("Error fetching your applications:", error);
    return NextResponse.json({ error: "Unable to load your applications. Please try again." }, { status: 500 });
  }
}
