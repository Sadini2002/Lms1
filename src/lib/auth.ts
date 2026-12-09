
import { NextRequest } from "next/server";
import { jwtVerify } from "jose";

const secret = process.env.JWT_SECRET;

if (!secret || secret.length < 32) {
  throw new Error("JWT_SECRET is missing or too short.");
}

const secretKey = new TextEncoder().encode(secret);

export interface AuthUser {
  id: string;
  email: string;
  role: "STUDENT" | "LECTURER" | "ADMIN";
}

export async function getCurrentUser(
  request: NextRequest
): Promise<AuthUser | null> {
  try {
    // Get the login token from the browser cookie
    const token = request.cookies.get("loginToken")?.value;

    if (!token) {
      return null;
    }

    // Verify the JWT token
    const { payload } = await jwtVerify(token, secretKey, {
      algorithms: ["HS256"],
    });

    // Validate token information
    if (
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      !["STUDENT", "LECTURER", "ADMIN"].includes(
        String(payload.role)
      )
    ) {
      return null;
    }

    // Return authenticated user information
    return {
      id: payload.sub,
      email: payload.email,
      role: payload.role as AuthUser["role"],
    };
  } catch {
    return null;
  }
}

// Check whether the user has an allowed role
export function hasRole(
  user: AuthUser,
  allowedRoles: AuthUser["role"][]
): boolean {
  return allowedRoles.includes(user.role);
}
