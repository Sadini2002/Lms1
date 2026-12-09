
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  try {
    // Check whether the user is logged in
    const authUser = await getCurrentUser(request);

    if (!authUser) {
      return NextResponse.json(
        { message: "Unauthorized. Please log in." },
        { status: 401 }
      );
    }

    // Get the latest user information from the database
    const user = await prisma.user.findUnique({
      where: {
        id: authUser.id,
      },
      include: {
        profile: true,
      },
    });

    if (!user || user.status !== "ACTIVE") {
      return NextResponse.json(
        { message: "Your account is not active." },
        { status: 403 }
      );
    }

    // Return safe user information
    return NextResponse.json(
      {
        message: "User information retrieved successfully.",
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
          status: user.status,
          fullName: user.profile?.fullName ?? null,
          phone: user.profile?.phone ?? null,
          avatarUrl: user.profile?.avatarUrl ?? null,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Get current user error:", error);

    return NextResponse.json(
      { message: "Internal server error." },
      { status: 500 }
    );
  }
}
