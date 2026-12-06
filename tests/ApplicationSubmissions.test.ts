/** @jest-environment node */
import { GET, POST, PATCH } from "@/app/api/application-submissions/route";
import { GET as openForms } from "@/app/api/application-forms/open/route";
import { validateSubmissionAnswers } from "@/lib/applicationSubmissions";
import { getApplicationUser } from "@/lib/applicationAuth";
import ApplicationForm from "@/lib/models/ApplicationForm";
import ApplicationSubmission from "@/lib/models/ApplicationSubmission";
import Club from "@/lib/models/Club";
import Users from "@/lib/models/Users";
import mongoose from "mongoose";
import type { FormQuestion } from "@/lib/applicationForms";

jest.mock("@/lib/applicationAuth", () => ({ getApplicationUser: jest.fn() }));
jest.mock("@/lib/mongodb", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("mongoose", () => ({ __esModule: true, default: { startSession: jest.fn() } }));
jest.mock("@/lib/models/ApplicationForm", () => ({
  __esModule: true,
  default: { findOneAndUpdate: jest.fn(), findOne: jest.fn(), find: jest.fn() },
}));
jest.mock("@/lib/models/ApplicationSubmission", () => ({
  __esModule: true,
  default: {
    init: jest.fn(),
    create: jest.fn(),
    find: jest.fn(),
    countDocuments: jest.fn(),
    findById: jest.fn(),
    findOneAndUpdate: jest.fn(),
  },
}));
jest.mock("@/lib/models/Club", () => ({ __esModule: true, default: { findById: jest.fn() } }));
jest.mock("@/lib/models/Users", () => ({ __esModule: true, default: { findOne: jest.fn() } }));

const clubId = "507f1f77bcf86cd799439011";
const formId = "507f1f77bcf86cd799439012";
const questions: FormQuestion[] = [
  { id: "q1", type: "short-answer", prompt: "Why join?", wordLimit: 3 },
  {
    id: "q2",
    type: "multiple-choice",
    prompt: "Which team?",
    options: [
      { id: "a", text: "Events" },
      { id: "b", text: "Outreach" },
    ],
  },
];
const answers = [
  { questionId: "q1", text: "To learn" },
  { questionId: "q2", selectedOptionId: "a" },
];
const transaction = {
  withTransaction: jest.fn(async (callback: () => Promise<unknown>) => callback()),
  endSession: jest.fn(),
};
function query(result: unknown[]) {
  return {
    select: jest.fn().mockReturnThis(),
    sort: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    lean: jest.fn().mockResolvedValue(result),
  };
}
function post(body: unknown = { formId, answers }) {
  return POST(
    new Request("http://localhost:3000/api/application-submissions", { method: "POST", body: JSON.stringify(body) }),
  );
}
beforeEach(() => {
  jest.clearAllMocks();
  (getApplicationUser as jest.Mock).mockResolvedValue({
    user: { netid: "student1", email: "student@example.com", role: "user" },
  });
  (mongoose.startSession as jest.Mock).mockResolvedValue(transaction);
  (Users.findOne as jest.Mock).mockResolvedValue({ _id: "user1" });
  (ApplicationForm.findOneAndUpdate as jest.Mock).mockResolvedValue({
    _id: formId,
    clubId,
    title: "Fall Application",
    questions,
  });
  (ApplicationForm.findOne as jest.Mock).mockResolvedValue({ _id: formId, clubId, questions, submissionCount: 1 });
  (ApplicationSubmission.init as jest.Mock).mockResolvedValue(undefined);
  (ApplicationSubmission.countDocuments as jest.Mock).mockResolvedValue(1);
  (ApplicationSubmission.create as jest.Mock).mockResolvedValue([{ _id: "submission1", submittedAt: new Date() }]);
  (ApplicationSubmission.find as jest.Mock).mockReturnValue(query([]));
  (Club.findById as jest.Mock).mockResolvedValue({ name: "Test Club", leaders: [{ email: "leader@example.com" }] });
  (ApplicationSubmission.findById as jest.Mock).mockResolvedValue({ _id: "507f1f77bcf86cd799439013", formId });
  (ApplicationSubmission.findOneAndUpdate as jest.Mock).mockReturnValue({
    select: jest.fn().mockResolvedValue({ _id: "507f1f77bcf86cd799439013", decision: "accepted" }),
  });
});

function decide(decision = "accepted") {
  return PATCH(
    new Request("http://localhost/api/application-submissions", {
      method: "PATCH",
      body: JSON.stringify({ submissionId: "507f1f77bcf86cd799439013", decision }),
    }),
  );
}

it("blocks students and unrelated leaders from deciding an application", async () => {
  expect((await decide()).status).toBe(403);
  expect(ApplicationSubmission.findOneAndUpdate).not.toHaveBeenCalled();
});

it.each(["accepted", "declined", "pending"])(
  "lets the club leader save %s and records the reviewer",
  async (decision) => {
    (getApplicationUser as jest.Mock).mockResolvedValue({
      user: { netid: "leader", email: "leader@example.com", role: "user" },
    });
    expect((await decide(decision)).status).toBe(200);
    expect(ApplicationSubmission.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: "507f1f77bcf86cd799439013", formId },
      { $set: { decision, decidedAt: expect.any(Date), decidedBy: "leader" } },
      { new: true, runValidators: true },
    );
  },
);

it("saves answers with the authenticated applicant and form IDs inside a transaction", async () => {
  const response = await post({
    formId,
    answers,
    applicantId: "forged",
    applicantEmail: "forged@example.com",
    snapshot: { clubName: "Forged club" },
  });
  expect(response.status).toBe(201);
  expect(ApplicationSubmission.create).toHaveBeenCalledWith(
    [
      expect.objectContaining({
        formId,
        applicantId: "user1",
        applicantNetid: "student1",
        applicantEmail: "student@example.com",
        snapshot: {
          clubName: "Test Club",
          title: "Fall Application",
          answers: [
            { questionId: "q1", prompt: "Why join?", text: "To learn" },
            { questionId: "q2", prompt: "Which team?", text: "Events" },
          ],
        },
        answers: [
          { questionId: "q1", type: "short-answer", text: "To learn" },
          { questionId: "q2", type: "multiple-choice", selectedOptionId: "a" },
        ],
      }),
    ],
    { session: transaction },
  );
  expect(ApplicationForm.findOneAndUpdate).toHaveBeenCalledWith(
    { _id: formId, schemaVersion: 1, opensAt: { $lte: expect.any(Date) }, closesAt: { $gt: expect.any(Date) } },
    { $inc: { submissionCount: 1 } },
    { new: true, session: transaction },
  );
  expect(transaction.endSession).toHaveBeenCalled();
});

it("rejects unauthenticated submissions", async () => {
  (getApplicationUser as jest.Mock).mockResolvedValue({ error: "Sign in", status: 401 });
  expect((await post()).status).toBe(401);
  expect(ApplicationSubmission.create).not.toHaveBeenCalled();
});

it("rejects closed, future or deleted forms", async () => {
  (ApplicationForm.findOneAndUpdate as jest.Mock).mockResolvedValue(null);
  expect((await post()).status).toBe(409);
  expect(ApplicationSubmission.create).not.toHaveBeenCalled();
});

it("returns a useful result for duplicate submissions", async () => {
  (ApplicationSubmission.create as jest.Mock).mockRejectedValueOnce({ code: 11000 });
  const response = await post();
  expect(response.status).toBe(409);
  expect((await response.json()).alreadySubmitted).toBe(true);
  expect(transaction.endSession).toHaveBeenCalled();
});

it.each(
  [
    [],
    [answers[0]],
    [answers[0], answers[0]],
    [{ questionId: "q1", text: "one two three four" }, answers[1]],
    [answers[0], { questionId: "q2", selectedOptionId: "forged" }],
    [{ questionId: "unknown", text: "Hi" }, answers[1]],
  ].map((invalid) => ({ invalid })),
)("validates submitted questions and limits on the server: %j", async ({ invalid }) => {
  expect((await post({ formId, answers: invalid })).status).toBe(400);
  expect(ApplicationSubmission.create).not.toHaveBeenCalled();
});

it("keeps answers in question order and trims text", () => {
  const parsed = validateSubmissionAnswers([answers[1], { questionId: "q1", text: " To learn " }], questions);
  expect(parsed.answers?.map((answer) => answer.questionId)).toEqual(["q1", "q2"]);
});

it("blocks a student from reading submissions even for a form they applied to", async () => {
  expect((await GET(new Request(`http://localhost:3000/api/application-submissions?formId=${formId}`))).status).toBe(
    403,
  );
  expect(ApplicationSubmission.find).not.toHaveBeenCalled();
});

it("allows the form's club leader to review paginated responses", async () => {
  (getApplicationUser as jest.Mock).mockResolvedValue({
    user: { netid: "leader", email: "leader@example.com", role: "user" },
  });
  expect((await GET(new Request(`http://localhost:3000/api/application-submissions?formId=${formId}`))).status).toBe(
    200,
  );
  expect(ApplicationSubmission.find).toHaveBeenCalledWith({ formId });
});

it("returns only public fields of currently open forms and the viewer's own submitted form IDs", async () => {
  const find = query([{ _id: formId, title: "Fall", questions }]);
  (ApplicationForm.find as jest.Mock).mockReturnValue(find);
  (ApplicationSubmission.find as jest.Mock).mockReturnValue(query([{ formId }]));
  const response = await openForms(new Request(`http://localhost:3000/api/application-forms/open?clubId=${clubId}`));
  expect(response.status).toBe(200);
  expect(ApplicationForm.find).toHaveBeenCalledWith({
    clubId,
    schemaVersion: 1,
    opensAt: { $lte: expect.any(Date) },
    closesAt: { $gt: expect.any(Date) },
  });
  expect(find.select).toHaveBeenCalledWith("_id title opensAt closesAt questions");
  expect(ApplicationSubmission.find).toHaveBeenCalledWith({ applicantNetid: "student1", formId: { $in: [formId] } });
  expect((await response.json()).submittedFormIds).toEqual([formId]);
});

it("lets anonymous users see open forms without looking up private submissions", async () => {
  (getApplicationUser as jest.Mock).mockResolvedValue({ error: "Sign in", status: 401 });
  (ApplicationForm.find as jest.Mock).mockReturnValue(query([{ _id: formId }]));
  const response = await openForms(new Request(`http://localhost:3000/api/application-forms/open?clubId=${clubId}`));
  expect((await response.json()).submittedFormIds).toEqual([]);
  expect(ApplicationSubmission.find).not.toHaveBeenCalled();
});

it("returns the actual submission total when the form's saved counter is stale", async () => {
  (getApplicationUser as jest.Mock).mockResolvedValue({
    user: { netid: "leader", email: "leader@example.com", role: "user" },
  });
  (ApplicationForm.findOne as jest.Mock).mockResolvedValue({ _id: formId, clubId, submissionCount: 0 });
  (ApplicationSubmission.countDocuments as jest.Mock).mockResolvedValue(2);
  const response = await GET(new Request(`http://localhost:3000/api/application-submissions?formId=${formId}`));
  expect((await response.json()).total).toBe(2);
  expect(ApplicationSubmission.countDocuments).toHaveBeenCalledWith({ formId });
});
