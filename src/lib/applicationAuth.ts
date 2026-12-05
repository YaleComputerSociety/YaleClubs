import { cookies } from "next/headers";
import jwt from "jsonwebtoken";

export async function getApplicationUser() {
  const token = (await cookies()).get("token")?.value;
  if (!token) return { error: "Sign in to continue.", status: 401 } as const;
  if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is not configured");
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (
      typeof decoded === "string" ||
      typeof decoded.netid !== "string" ||
      !decoded.netid ||
      typeof decoded.email !== "string" ||
      !decoded.email
    ) {
      return { error: "Invalid session.", status: 401 } as const;
    }
    return { user: { netid: decoded.netid, email: decoded.email, role: decoded.role } };
  } catch {
    return { error: "Your session has expired. Sign in again.", status: 401 } as const;
  }
}
