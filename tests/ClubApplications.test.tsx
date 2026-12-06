import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import ClubApplications from "@/components/catalog/ClubApplications";
import { useAuth } from "@/contexts/AuthContext";

jest.mock("@/contexts/AuthContext", () => ({ useAuth: jest.fn() }));
const originalFetch = global.fetch;
const openForm = {
  _id: "form1",
  title: "Fall Application",
  closesAt: "2099-12-01T17:00:00Z",
  questions: [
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
  ],
};
beforeEach(() => {
  (useAuth as jest.Mock).mockReturnValue({
    isLoggedIn: true,
    user: { netid: "student1", email: "student@example.com" },
  });
  global.fetch = jest
    .fn()
    .mockResolvedValue({
      ok: true,
      json: async () => ({ forms: [openForm], submittedFormIds: [], authenticated: true }),
    });
});
afterEach(() => {
  global.fetch = originalFetch;
});

it("always shows an explicit empty state when the club has no open forms", async () => {
  (global.fetch as jest.Mock).mockResolvedValue({
    ok: true,
    json: async () => ({ forms: [], submittedFormIds: [], authenticated: true }),
  });
  render(<ClubApplications clubId="club1" onSubmittingChange={jest.fn()} />);
  await screen.findByText("There are no applications open at this time.");
});

it("requires sign-in before displaying the application editor", async () => {
  (useAuth as jest.Mock).mockReturnValue({ isLoggedIn: false, user: null });
  render(<ClubApplications clubId="club1" onSubmittingChange={jest.fn()} />);
  expect(await screen.findByRole("link", { name: "Sign in to apply" })).toHaveAttribute(
    "href",
    "/api/auth/redirect?from=%2F",
  );
  expect(screen.queryByRole("button", { name: "Apply" })).not.toBeInTheDocument();
});

it("validates answers, submits typed responses and marks the form as applied", async () => {
  const onSubmittingChange = jest.fn();
  render(<ClubApplications clubId="club1" onSubmittingChange={onSubmittingChange} />);
  fireEvent.click(await screen.findByRole("button", { name: "Apply" }));
  fireEvent.click(screen.getByRole("button", { name: "Submit application" }));
  expect(screen.getByRole("alert")).toHaveTextContent("Answer question 1");
  expect(global.fetch).toHaveBeenCalledTimes(1);
  fireEvent.change(screen.getByRole("textbox", { name: "1. Why join?" }), { target: { value: "To learn" } });
  fireEvent.click(screen.getByRole("radio", { name: "Events" }));
  (global.fetch as jest.Mock).mockResolvedValueOnce({ ok: true, json: async () => ({ id: "submission1" }) });
  fireEvent.click(screen.getByRole("button", { name: "Submit application" }));
  await screen.findByText("Applied");
  expect(screen.getByRole("status")).toHaveTextContent("was submitted");
  const payload = JSON.parse((global.fetch as jest.Mock).mock.calls[1][1].body);
  expect(payload).toEqual({
    formId: "form1",
    answers: [
      { questionId: "q1", type: "short-answer", text: "To learn" },
      { questionId: "q2", type: "multiple-choice", selectedOptionId: "a" },
    ],
  });
  expect(onSubmittingChange.mock.calls).toEqual([[true], [false]]);
});

it("retains written answers when submitting fails", async () => {
  render(<ClubApplications clubId="club1" onSubmittingChange={jest.fn()} />);
  fireEvent.click(await screen.findByRole("button", { name: "Apply" }));
  fireEvent.change(screen.getByRole("textbox", { name: "1. Why join?" }), { target: { value: "To learn" } });
  fireEvent.click(screen.getByRole("radio", { name: "Events" }));
  (global.fetch as jest.Mock).mockResolvedValueOnce({ ok: false, json: async () => ({ error: "Please retry" }) });
  fireEvent.click(screen.getByRole("button", { name: "Submit application" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Please retry");
  expect(screen.getByRole("textbox", { name: "1. Why join?" })).toHaveValue("To learn");
  await waitFor(() => expect(screen.getByRole("button", { name: "Submit application" })).toBeEnabled());
});

it("recognizes a previous submission after reopening the club", async () => {
  (global.fetch as jest.Mock).mockResolvedValue({
    ok: true,
    json: async () => ({ forms: [openForm], submittedFormIds: ["form1"], authenticated: true }),
  });
  render(<ClubApplications clubId="club1" onSubmittingChange={jest.fn()} />);
  await screen.findByText("Applied");
  expect(screen.queryByRole("button", { name: "Apply" })).not.toBeInTheDocument();
});

it("requires a server-confirmed session even if the client still thinks it is signed in", async () => {
  (global.fetch as jest.Mock).mockResolvedValue({
    ok: true,
    json: async () => ({ forms: [openForm], submittedFormIds: [], authenticated: false }),
  });
  render(<ClubApplications clubId="club1" onSubmittingChange={jest.fn()} />);
  await screen.findByRole("link", { name: "Sign in to apply" });
  expect(screen.queryByRole("button", { name: "Apply" })).not.toBeInTheDocument();
});

it("closes the editor and prevents applying after signing out", async () => {
  const { rerender } = render(<ClubApplications clubId="club1" onSubmittingChange={jest.fn()} />);
  fireEvent.click(await screen.findByRole("button", { name: "Apply" }));
  fireEvent.change(screen.getByRole("textbox", { name: "1. Why join?" }), { target: { value: "To learn" } });
  (useAuth as jest.Mock).mockReturnValue({ isLoggedIn: false, user: null });
  rerender(<ClubApplications clubId="club1" onSubmittingChange={jest.fn()} />);
  await screen.findByRole("link", { name: "Sign in to apply" });
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Submit application" })).not.toBeInTheDocument();
  expect((global.fetch as jest.Mock).mock.calls.every((call) => call[1]?.method !== "POST")).toBe(true);
});

it("asks the user to sign in again when a session expires during editing", async () => {
  render(<ClubApplications clubId="club1" onSubmittingChange={jest.fn()} />);
  fireEvent.click(await screen.findByRole("button", { name: "Apply" }));
  fireEvent.change(screen.getByRole("textbox", { name: "1. Why join?" }), { target: { value: "To learn" } });
  fireEvent.click(screen.getByRole("radio", { name: "Events" }));
  (global.fetch as jest.Mock).mockResolvedValueOnce({
    ok: false,
    status: 401,
    json: async () => ({ error: "Sign in again" }),
  });
  fireEvent.click(screen.getByRole("button", { name: "Submit application" }));
  await screen.findByRole("link", { name: "Sign in" });
  expect(screen.queryByRole("button", { name: "Submit application" })).not.toBeInTheDocument();
});
