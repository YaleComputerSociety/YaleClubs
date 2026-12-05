import { NextResponse } from "next/server";
import connectToDatabase from "@/lib/mongodb";
import Club, { ClubLeader } from "@/lib/models/Club";
import ApplicationForm from "@/lib/models/ApplicationForm";
import ApplicationSubmission from "@/lib/models/ApplicationSubmission";
import { parseApplicationForm } from "@/lib/applicationForms";
import { getApplicationUser } from "@/lib/applicationAuth";

export async function GET(request: Request) {
  try {
    const session = await getApplicationUser();
    if (!session.user) return NextResponse.json({ error: session.error }, { status: session.status });
    const { searchParams } = new URL(request.url);
    const clubId = searchParams.get("clubId");
    const before = searchParams.get("before");
    if (!clubId || !/^[a-f\d]{24}$/i.test(clubId) || (before !== null && !/^[a-f\d]{24}$/i.test(before))) {
      return NextResponse.json({ error: "Invalid club ID or page cursor." }, { status: 400 });
    }
    await connectToDatabase();
    const club = await Club.findById(clubId);
    if (!club) return NextResponse.json({ error: "Club not found." }, { status: 404 });
    if (
      session.user.role !== "admin" &&
      !club.leaders.some((leader: ClubLeader) => leader.email === session.user.email)
    ) {
      return NextResponse.json({ error: "Only this club's leaders can view its forms." }, { status: 403 });
    }
    const forms = await ApplicationForm.find({
      clubId,
      schemaVersion: 1,
      ...(before ? { _id: { $lt: before } } : {}),
    })
      .select("_id title opensAt closesAt questions createdAt submissionCount")
      .sort({ _id: -1 })
      .limit(21)
      .lean();
    const page = forms.slice(0, 20);
    // Counts shown to leaders come from the responses themselves, not a cached
    // counter that may be missing on forms created before submissions existed.
    const counts = page.length
      ? await ApplicationSubmission.aggregate([
          { $match: { formId: { $in: page.map((form) => form._id) } } },
          { $group: { _id: "$formId", count: { $sum: 1 } } },
        ])
      : [];
    const byForm = new Map(counts.map((row) => [String(row._id), Number(row.count)]));
    return NextResponse.json(
      {
        forms: page.map((form) => ({ ...form, submissionCount: byForm.get(String(form._id)) ?? 0 })),
        nextCursor: forms.length > 20 ? String(page[page.length - 1]._id) : null,
      },
      { status: 200, headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    console.error("Error fetching application forms:", error);
    return NextResponse.json({ error: "Unable to load applications. Please try again." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getApplicationUser();
    if (!session.user) return NextResponse.json({ error: session.error }, { status: session.status });
    const user = session.user;
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
    }
    const parsed = parseApplicationForm(body);
    if (!parsed.data) return NextResponse.json({ error: parsed.error }, { status: 400 });

    await connectToDatabase();
    const club = await Club.findById(parsed.data.clubId);
    if (!club) return NextResponse.json({ error: "Club not found." }, { status: 404 });
    if (user.role !== "admin" && !club.leaders.some((leader: ClubLeader) => leader.email === user.email)) {
      return NextResponse.json({ error: "Only this club's leaders can create its forms." }, { status: 403 });
    }
    const form = await ApplicationForm.create({ ...parsed.data, createdBy: user.netid });
    return NextResponse.json({ id: form._id.toString(), title: form.title }, { status: 201 });
  } catch (error) {
    console.error("Error creating application form:", error);
    return NextResponse.json({ error: "Unable to save the form. Please try again." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getApplicationUser();
    if (!session.user) return NextResponse.json({ error: session.error }, { status: session.status });
    const params = new URL(request.url).searchParams;
    const clubId = params.get("clubId");
    const formId = params.get("formId");
    if (!clubId || !formId || !/^[a-f\d]{24}$/i.test(clubId) || !/^[a-f\d]{24}$/i.test(formId)) {
      return NextResponse.json({ error: "A valid club ID and form ID are required." }, { status: 400 });
    }
    await connectToDatabase();
    const club = await Club.findById(clubId);
    if (!club) return NextResponse.json({ error: "Club not found." }, { status: 404 });
    if (
      session.user.role !== "admin" &&
      !club.leaders.some((leader: ClubLeader) => leader.email === session.user.email)
    ) {
      return NextResponse.json({ error: "Only this club's leaders can delete its forms." }, { status: 403 });
    }
    // A concurrent submission updates this same document inside its transaction.
    // Delete only forms without responses so submitted answers remain reviewable.
    const filter = { _id: formId, clubId, schemaVersion: 1 };
    if (await ApplicationSubmission.exists({ formId })) {
      return NextResponse.json({ error: "This application has submissions and cannot be deleted." }, { status: 409 });
    }
    const result = await ApplicationForm.deleteOne({ ...filter, submissionCount: { $not: { $gt: 0 } } });
    if (!result.deletedCount) {
      if (await ApplicationForm.exists(filter)) {
        return NextResponse.json({ error: "This application has submissions and cannot be deleted." }, { status: 409 });
      }
      return NextResponse.json({ error: "Application form not found for this club." }, { status: 404 });
    }
    return NextResponse.json({ deletedId: formId }, { status: 200 });
  } catch (error) {
    console.error("Error deleting application form:", error);
    return NextResponse.json({ error: "Unable to delete the application. Please try again." }, { status: 500 });
  }
}
