/**
 * @jest-environment node
 */
import jwt from "jsonwebtoken";

// ---- in-memory stand-ins for the database ----
const CLUBS: Record<string, { name: string; leaders: { email: string }[] }> = {
  "My Club": { name: "My Club", leaders: [{ email: "me@yale.edu" }] },
  "Victim Club": { name: "Victim Club", leaders: [{ email: "them@yale.edu" }] },
  "Other Club": { name: "Other Club", leaders: [{ email: "them@yale.edu" }] },
};
let EVENTS: Record<string, { _id: string; clubs: string[]; name: string; flyer?: string }>;

jest.mock("@/lib/mongodb", () => jest.fn().mockResolvedValue(undefined));
jest.mock("@/lib/models/Club", () => ({
  __esModule: true,
  default: {
    findOne: jest.fn(async ({ name }: { name: string }) => CLUBS[name] ?? null),
    find: jest.fn(async ({ name }: { name: { $in: string[] } }) => name.$in.map((n) => CLUBS[n]).filter(Boolean)),
  },
}));
const saved: unknown[] = [];
jest.mock("@/lib/models/Event", () => {
  const Event = jest
    .fn()
    .mockImplementation((doc) => ({ save: async () => (saved.push(doc), { _id: "new", ...doc }) }));
  Object.assign(Event, {
    findById: jest.fn(async (id: string) => EVENTS[id] ?? null),
    findByIdAndUpdate: jest.fn(async (id: string, { $set }: { $set: object }) => ({ ...EVENTS[id], ...$set })),
    findByIdAndDelete: jest.fn(async (id: string) => {
      const event = EVENTS[id];
      delete EVENTS[id];
      return event ?? null;
    }),
  });
  return { __esModule: true, default: Event, Tag: {} };
});
jest.mock("@/lib/models/Updates", () => ({ __esModule: true, default: { create: jest.fn().mockResolvedValue({}) } }));
let formData: Record<string, unknown> = {};
jest.mock("@/lib/serverUtils", () => ({
  getFormData: jest.fn(async () => formData),
  uploadImage: jest.fn(),
  deleteImage: jest.fn(),
}));
let token = "";
jest.mock("next/headers", () => ({ cookies: async () => ({ get: () => (token ? { value: token } : undefined) }) }));

import { POST, PUT, DELETE } from "@/app/api/events/route";
import Event from "@/lib/models/Event";

process.env.JWT_SECRET = "test-secret";
const signIn = (email: string, role = "user") => {
  token = jwt.sign({ netid: "x", email, role }, "test-secret");
};
const multipart = (method: string, query = "") =>
  new Request(`http://localhost/api/events${query}`, {
    method,
    headers: { "content-type": "multipart/form-data; boundary=x" },
  });
const newEvent = (clubs: unknown) => ({
  name: "Study break",
  description: "Snacks",
  clubs,
  start: "2027-01-01T00:00:00Z",
  location: "Commons",
});

beforeEach(() => {
  jest.clearAllMocks();
  saved.length = 0;
  EVENTS = {
    victim: { _id: "victim", clubs: ["Victim Club"], name: "Their event" },
    mine: { _id: "mine", clubs: ["My Club"], name: "My event" },
    cohosted: { _id: "cohosted", clubs: ["Victim Club", "My Club"], name: "Shared event" },
  };
});

describe("creating events", () => {
  it("lets a leader post for their club", async () => {
    signIn("me@yale.edu");
    formData = newEvent(["My Club"]);
    expect((await POST(multipart("POST"))).status).toBe(200);
    expect(saved).toHaveLength(1);
  });

  it("matches leader emails regardless of case", async () => {
    signIn("Me@Yale.edu");
    formData = newEvent(["My Club"]);
    expect((await POST(multipart("POST"))).status).toBe(200);
  });

  it("refuses a club the user doesn't lead", async () => {
    signIn("me@yale.edu");
    formData = newEvent(["Victim Club"]);
    expect((await POST(multipart("POST"))).status).toBe(403);
    expect(saved).toHaveLength(0);
  });

  it("refuses more than one hosting club, so a leader can't tag on another club", async () => {
    signIn("me@yale.edu");
    formData = newEvent(["My Club", "Victim Club"]);
    expect((await POST(multipart("POST"))).status).toBe(400);
    expect(saved).toHaveLength(0);
  });

  it("refuses logged-in users who lead no club", async () => {
    signIn("random@yale.edu");
    formData = newEvent(["My Club"]);
    expect((await POST(multipart("POST"))).status).toBe(403);
  });

  it("lets admins post for any club", async () => {
    signIn("admin@yale.edu", "admin");
    formData = newEvent(["Victim Club"]);
    expect((await POST(multipart("POST"))).status).toBe(200);
  });
});

describe("editing events", () => {
  it("refuses another club's event even when the request names the user's own club", async () => {
    signIn("me@yale.edu");
    formData = { name: "Hijacked", clubs: ["My Club"] };
    expect((await PUT(multipart("PUT", "?id=victim"))).status).toBe(403);
    expect(Event.findByIdAndUpdate).not.toHaveBeenCalled();
  });

  it("lets a leader edit their club's event", async () => {
    signIn("me@yale.edu");
    formData = { name: "Renamed", clubs: ["My Club"] };
    expect((await PUT(multipart("PUT", "?id=mine"))).status).toBe(200);
  });

  it("lets a leader of any co-hosting club edit, keeping the existing clubs", async () => {
    signIn("me@yale.edu");
    formData = { name: "Renamed", clubs: ["My Club", "Victim Club"] };
    expect((await PUT(multipart("PUT", "?id=cohosted"))).status).toBe(200);
  });

  it("refuses moving an event to a club the user doesn't lead", async () => {
    signIn("me@yale.edu");
    formData = { clubs: ["Victim Club"] };
    expect((await PUT(multipart("PUT", "?id=mine"))).status).toBe(403);
    expect(Event.findByIdAndUpdate).not.toHaveBeenCalled();
  });

  it("lets admins edit any event", async () => {
    signIn("admin@yale.edu", "admin");
    formData = { name: "Fixed typo" };
    expect((await PUT(multipart("PUT", "?id=victim"))).status).toBe(200);
  });
});

describe("deleting events", () => {
  const del = (id: string, body: object = {}) =>
    DELETE(new Request(`http://localhost/api/events?id=${id}`, { method: "DELETE", body: JSON.stringify(body) }));

  it("ignores the clubs in the request body", async () => {
    signIn("me@yale.edu");
    expect((await del("victim", { clubs: ["My Club"] })).status).toBe(403);
    expect(EVENTS.victim).toBeDefined();
  });

  it("lets a leader delete their club's event, and a co-host delete a shared one", async () => {
    signIn("me@yale.edu");
    expect((await del("mine")).status).toBe(200);
    expect((await del("cohosted")).status).toBe(200);
    expect(EVENTS.mine).toBeUndefined();
    expect(EVENTS.cohosted).toBeUndefined();
  });

  it("lets admins who lead no club delete", async () => {
    signIn("admin@yale.edu", "admin");
    expect((await del("victim")).status).toBe(200);
  });

  it("returns 404 for a missing event", async () => {
    signIn("me@yale.edu");
    expect((await del("nope")).status).toBe(404);
  });
});
