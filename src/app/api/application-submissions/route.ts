import { NextResponse } from "next/server";
import mongoose from "mongoose";
import connectToDatabase from "@/lib/mongodb";
import ApplicationForm from "@/lib/models/ApplicationForm";
import ApplicationSubmission from "@/lib/models/ApplicationSubmission";
import Club, { ClubLeader } from "@/lib/models/Club";
import Users from "@/lib/models/Users";
import { getApplicationUser } from "@/lib/applicationAuth";
import { validateSubmissionAnswers } from "@/lib/applicationSubmissions";
import type { FormQuestion } from "@/lib/applicationForms";
import { snapshotAnswers } from "@/lib/applicationHistory";

class SubmissionError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export async function POST(request: Request) {
  try {
    const auth = await getApplicationUser();
    if (!auth.user) return NextResponse.json({ error: auth.error }, { status: auth.status });
    let body;
    try {
      const text = await request.text();
      if (text.length > 1000000)
        return NextResponse.json({ error: "Application answers are too large." }, { status: 413 });
      body = JSON.parse(text);
    } catch {
      return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
    }
    if (!body || typeof body.formId !== "string" || !/^[a-f\d]{24}$/i.test(body.formId)) {
      return NextResponse.json({ error: "A valid form ID is required." }, { status: 400 });
    }
    await connectToDatabase();
    const applicant = await Users.findOne({ netid: auth.user.netid });
    if (!applicant) return NextResponse.json({ error: "Sign in again before applying." }, { status: 401 });
    // Ensure the unique index exists before accepting simultaneous requests.
    await ApplicationSubmission.init();
    const session = await mongoose.startSession();
    try {
      const result = await session.withTransaction(async () => {
        const now = new Date();
        const form = await ApplicationForm.findOneAndUpdate(
          { _id: body.formId, schemaVersion: 1, opensAt: { $lte: now }, closesAt: { $gt: now } },
          { $inc: { submissionCount: 1 } },
          { new: true, session },
        );
        if (!form) throw new SubmissionError("This application is not open for submissions.", 409);
        const parsed = validateSubmissionAnswers(body.answers, form.questions as FormQuestion[]);
        if (!parsed.answers) throw new SubmissionError(parsed.error, 400);
        const club = await Club.findById(form.clubId, "name", { session });
        if (!club) throw new SubmissionError("This club is no longer available.", 409);
        const [submission] = await ApplicationSubmission.create(
          [
            {
              formId: form._id,
              applicantId: applicant._id,
              applicantNetid: auth.user.netid,
              applicantEmail: auth.user.email,
              answers: parsed.answers,
              snapshot: {
                clubName: club.name,
                title: form.title,
                answers: snapshotAnswers(form.questions as FormQuestion[], parsed.answers),
              },
              submittedAt: now,
            },
          ],
          { session },
        );
        return { id: String(submission._id), submittedAt: submission.submittedAt };
      });
      return NextResponse.json(result, { status: 201 });
    } finally {
      await session.endSession();
    }
  } catch (error) {
    if (error instanceof SubmissionError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
      return NextResponse.json(
        { error: "You have already applied to this form.", alreadySubmitted: true },
        { status: 409 },
      );
    }
    console.error("Error saving application submission:", error);
    return NextResponse.json({ error: "Unable to submit your application. Please try again." }, { status: 500 });
  }
}

export async function GET(request: Request) {
  try {
    const auth = await getApplicationUser();
    if (!auth.user) return NextResponse.json({ error: auth.error }, { status: auth.status });
    const params = new URL(request.url).searchParams;
    const formId = params.get("formId");
    const before = params.get("before");
    if (!formId || !/^[a-f\d]{24}$/i.test(formId) || (before !== null && !/^[a-f\d]{24}$/i.test(before))) {
      return NextResponse.json({ error: "Invalid form ID or page cursor." }, { status: 400 });
    }
    await connectToDatabase();
    const form = await ApplicationForm.findOne({ _id: formId, schemaVersion: 1 });
    if (!form) return NextResponse.json({ error: "Application form not found." }, { status: 404 });
    const club = await Club.findById(form.clubId);
    if (
      !club ||
      (auth.user.role !== "admin" && !club.leaders.some((leader: ClubLeader) => leader.email === auth.user.email))
    ) {
      return NextResponse.json({ error: "Only this club's leaders can view its submissions." }, { status: 403 });
    }
    const results = await ApplicationSubmission.find({ formId, ...(before ? { _id: { $lt: before } } : {}) })
      .select("_id applicantNetid applicantEmail answers snapshot submittedAt decision decidedAt")
      .sort({ _id: -1 })
      .limit(21)
      .lean();
    const submissions = results.slice(0, 20);
    const total = await ApplicationSubmission.countDocuments({ formId });
    return NextResponse.json(
      {
        submissions,
        total,
        nextCursor: results.length > 20 ? String(submissions[submissions.length - 1]._id) : null,
      },
      { status: 200, headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    console.error("Error fetching application submissions:", error);
    return NextResponse.json({ error: "Unable to load submissions. Please try again." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await getApplicationUser();
    if (!auth.user) return NextResponse.json({ error: auth.error }, { status: auth.status });
    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
    }
    if (
      !body ||
      typeof body.submissionId !== "string" ||
      !/^[a-f\d]{24}$/i.test(body.submissionId) ||
      !["pending", "accepted", "declined"].includes(body.decision)
    ) {
      return NextResponse.json({ error: "A valid submission ID and decision are required." }, { status: 400 });
    }
    await connectToDatabase();
    const submission = await ApplicationSubmission.findById(body.submissionId);
    if (!submission) return NextResponse.json({ error: "Application not found." }, { status: 404 });
    const form = await ApplicationForm.findOne({ _id: submission.formId, schemaVersion: 1 });
    if (!form) return NextResponse.json({ error: "Application form not found." }, { status: 404 });
    const club = await Club.findById(form.clubId);
    if (
      !club ||
      (auth.user.role !== "admin" && !club.leaders.some((leader: ClubLeader) => leader.email === auth.user.email))
    ) {
      return NextResponse.json({ error: "Only this club's leaders can decide its applications." }, { status: 403 });
    }
    const updated = await ApplicationSubmission.findOneAndUpdate(
      { _id: submission._id, formId: form._id },
      { $set: { decision: body.decision, decidedAt: new Date(), decidedBy: auth.user.netid } },
      { new: true, runValidators: true },
    ).select("_id decision decidedAt");
    if (!updated) return NextResponse.json({ error: "Application not found." }, { status: 404 });
    return NextResponse.json(updated, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Error updating application decision:", error);
    return NextResponse.json({ error: "Unable to save the decision. Please try again." }, { status: 500 });
  }
}
