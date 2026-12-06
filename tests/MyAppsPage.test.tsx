import { render, screen, fireEvent } from "@testing-library/react";
import MyAppsPage from "@/app/my-apps/page";
import { useAuth } from "@/contexts/AuthContext";

jest.mock("@/contexts/AuthContext", () => ({ useAuth: jest.fn() }));
jest.mock("@/components/catalog/DisplayHeader", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/catalog/DisplayFooter", () => ({ __esModule: true, default: () => null }));
jest.mock("@/app/display.css", () => ({}));
jest.mock("@/app/supporting-pages.css", () => ({}));
const originalFetch = global.fetch;

afterEach(() => {
  global.fetch = originalFetch;
});

it("shows a saved decision and original answers after form deletion without leaking across accounts", async () => {
  (useAuth as jest.Mock).mockReturnValue({ isLoggedIn: true, user: { netid: "student1" } });
  global.fetch = jest.fn();
  const formId = null;
  (global.fetch as jest.Mock).mockResolvedValue({
    ok: true,
    json: async () => ({
      submissions: [
        {
          _id: "snapshot1",
          submittedAt: "2025-01-01T00:00:00Z",
          decision: "accepted",
          formId,
          answers: [],
          snapshot: {
            clubName: "Original club",
            title: "Original application",
            answers: [{ questionId: "q1", prompt: "Original question", text: "Original selected option" }],
          },
        },
      ],
      nextCursor: null,
    }),
  });
  const { rerender } = render(<MyAppsPage />);
  expect(await screen.findByText("Original club")).toBeInTheDocument();
  expect(screen.getByText("Original application")).toBeInTheDocument();
  expect(screen.getByText("Accepted")).toBeInTheDocument();
  fireEvent.click(screen.getByText("View submitted answers"));
  expect(screen.getByText("1. Original question")).toBeVisible();
  expect(screen.getByText("Original selected option")).toBeVisible();
  (useAuth as jest.Mock).mockReturnValue({ isLoggedIn: true, user: { netid: "student2" } });
  (global.fetch as jest.Mock).mockImplementation(() => new Promise(() => {}));
  rerender(<MyAppsPage />);
  expect(screen.queryByText("Original selected option")).not.toBeInTheDocument();
});
