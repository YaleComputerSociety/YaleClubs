import { fireEvent, render, screen } from "@testing-library/react";
import DisplayHeader from "@/components/catalog/DisplayHeader";

const mockLogout = jest.fn();
const mockAuth = jest.fn();
const mockYaleMoji = jest.fn();
jest.mock("@/contexts/AuthContext", () => ({ useAuth: () => mockAuth() }));
jest.mock("@/components/yalemoji/useYaleMoji", () => ({ useYaleMoji: () => mockYaleMoji() }));
jest.mock("next/navigation", () => ({ usePathname: () => "/analytics" }));
jest.mock("next/image", () => ({
  __esModule: true,
  default: ({ unoptimized: _unoptimized, ...props }: any) => <img {...props} />,
}));

beforeEach(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: jest.fn(() => ({ matches: false, addEventListener: jest.fn(), removeEventListener: jest.fn() })),
  });
  mockAuth.mockReturnValue({ isLoggedIn: false, logout: mockLogout, user: null });
  mockYaleMoji.mockReturnValue({ avatar: null, showPrompt: false, hideAvatar: jest.fn() });
});

it("preserves the return path when signing in through the redesigned header", () => {
  render(<DisplayHeader />);
  expect(screen.getByRole("link", { name: "Sign In" })).toHaveAttribute("href", "/api/auth/redirect?from=%2Fanalytics");
});

it("offers Yalemoji creation inside the account menu when no avatar exists", () => {
  mockAuth.mockReturnValue({ isLoggedIn: true, logout: mockLogout, user: { netid: "abc123" } });
  mockYaleMoji.mockReturnValue({ avatar: null, showPrompt: true, hideAvatar: jest.fn() });
  render(<DisplayHeader />);
  fireEvent.click(screen.getByLabelText("Profile menu"));
  expect(screen.getByRole("link", { name: "My Apps" })).toHaveAttribute("href", "/my-apps");
  expect(screen.getByRole("link", { name: "Make your Yalemoji" })).toHaveAttribute(
    "href",
    "https://yalemoji.com/create?ref=yaleclubs&mode=light",
  );
});

it("keeps the Yalemoji avatar and editor link in the redesigned account menu", () => {
  mockAuth.mockReturnValue({ isLoggedIn: true, logout: mockLogout, user: { netid: "abc123" } });
  mockYaleMoji.mockReturnValue({
    avatar: {
      version: 1,
      png_url: "https://example.com/avatar.png",
      svg_url: "https://example.com/avatar.svg",
      background_url: "https://example.com/bg.svg",
    },
    showPrompt: false,
    hideAvatar: jest.fn(),
  });
  render(<DisplayHeader />);
  fireEvent.click(screen.getByLabelText("Profile menu"));
  expect(screen.getAllByAltText("Your Yalemoji")).toHaveLength(2);
  expect(screen.getByRole("link", { name: "Edit your Yalemoji" })).toHaveAttribute(
    "href",
    "https://yalemoji.com/editor?ref=yaleclubs&mode=light",
  );
});
