import { NextResponse } from "next/server";
import connectToDatabase from "@/lib/mongodb";
import ApplicationForm from "@/lib/models/ApplicationForm";
import ApplicationSubmission from "@/lib/models/ApplicationSubmission";
import { getApplicationUser } from "@/lib/applicationAuth";

export async function GET(request: Request) {
  try {
    const clubId = new URL(request.url).searchParams.get("clubId");
    if (!clubId || !/^[a-f\d]{24}$/i.test(clubId)) {
      return NextResponse.json({ error: "A valid club ID is required." }, { status: 400 });
    }
    await connectToDatabase();
    const now = new Date();
    const forms = await ApplicationForm.find({
      clubId,
      schemaVersion: 1,
      opensAt: { $lte: now },
      closesAt: { $gt: now },
    })
      .select("_id title opensAt closesAt questions")
      .sort({ closesAt: 1, _id: 1 })
      .lean();
    const session = await getApplicationUser();
    const submissions =
      session.user && forms.length
        ? await ApplicationSubmission.find({
            applicantNetid: session.user.netid,
            formId: { $in: forms.map((form) => form._id) },
          })
            .select("formId")
            .lean()
        : [];
    return NextResponse.json(
      {
        forms,
        submittedFormIds: submissions.map((submission) => String(submission.formId)),
        authenticated: Boolean(session.user),
      },
      { status: 200, headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    console.error("Error fetching open application forms:", error);
    return NextResponse.json({ error: "Unable to load applications. Please try again." }, { status: 500 });
  }
}
