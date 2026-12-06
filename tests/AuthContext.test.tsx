import { render, screen } from "@testing-library/react";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";

function SessionStatus() {
  const { isLoggedIn, user } = useAuth();
  return <p>{isLoggedIn ? `Signed in as ${user?.netid}` : "Signed out"}</p>;
}

it("verifies an existing session on the first visit instead of waiting for a page refresh", async () => {
  const originalFetch = global.fetch;
  localStorage.removeItem("logout_version");
  global.fetch = jest
    .fn()
    .mockResolvedValue({
      ok: true,
      json: async () => ({ isLoggedIn: true, user: { netid: "student1", email: "student@example.com", role: "user" } }),
    });
  try {
    render(
      <AuthProvider>
        <SessionStatus />
      </AuthProvider>,
    );
    await screen.findByText("Signed in as student1");
    expect(global.fetch).toHaveBeenCalledWith("/api/auth/verify");
    expect(localStorage.getItem("logout_version")).toBe("1");
  } finally {
    global.fetch = originalFetch;
    localStorage.removeItem("logout_version");
  }
});
