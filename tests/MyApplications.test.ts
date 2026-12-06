/** @jest-environment node */
import { GET } from "@/app/api/my-applications/route";
import { getApplicationUser } from "@/lib/applicationAuth";
import ApplicationSubmission from "@/lib/models/ApplicationSubmission";

jest.mock("@/lib/applicationAuth", () => ({ getApplicationUser: jest.fn() }));
jest.mock("@/lib/mongodb", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("@/lib/models/ApplicationForm", () => ({ __esModule: true, default: {} }));
jest.mock("@/lib/models/Club", () => ({ __esModule: true, default: {} }));
jest.mock("@/lib/models/ApplicationSubmission", () => ({
  __esModule: true,
  default: { find: jest.fn() },
}));

const query = {
  select: jest.fn().mockReturnThis(),
  sort: jest.fn().mockReturnThis(),
  limit: jest.fn().mockReturnThis(),
  populate: jest.fn().mockReturnThis(),
  lean: jest.fn(),
};
const request = (params = "") => new Request(`http://localhost/api/my-applications${params}`);

beforeEach(() => {
  jest.clearAllMocks();
  (getApplicationUser as jest.Mock).mockResolvedValue({ user: { netid: "student1" } });
  (ApplicationSubmission.find as jest.Mock).mockReturnValue(query);
  query.lean.mockResolvedValue([]);
});

it("requires authentication before looking up applications", async () => {
  (getApplicationUser as jest.Mock).mockResolvedValue({ error: "Sign in", status: 401 });
  expect((await GET(request())).status).toBe(401);
  expect(ApplicationSubmission.find).not.toHaveBeenCalled();
});

it("only returns the session owner's applications even when another applicant is requested", async () => {
  const response = await GET(request("?applicantNetid=someone-else"));
  expect(response.status).toBe(200);
  expect(ApplicationSubmission.find).toHaveBeenCalledWith({ applicantNetid: "student1" });
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  expect(query.select).toHaveBeenCalledWith("_id formId answers snapshot submittedAt decision decidedAt");
});

it("paginates within the authenticated applicant's submissions", async () => {
  const cursor = "507f1f77bcf86cd799439011";
  query.lean.mockResolvedValue(Array.from({ length: 21 }, (_, index) => ({ _id: `submission${index}` })));
  const response = await GET(request(`?before=${cursor}`));
  const body = await response.json();
  expect(body.submissions).toHaveLength(20);
  expect(body.nextCursor).toBe("submission19");
  expect(ApplicationSubmission.find).toHaveBeenCalledWith({ applicantNetid: "student1", _id: { $lt: cursor } });
});
