
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// Check whether the logged-in user is an active administrator.
async function checkAdmin(request: NextRequest) {
  const currentUser = await getCurrentUser(request);

  if (!currentUser) {
    return null;
  }

  const admin = await prisma.user.findUnique({
    where: { id: currentUser.id },
    select: {
      id: true,
      role: true,
      status: true,
    },
  });

  if (
    !admin ||
    admin.role !== "ADMIN" ||
    admin.status !== "ACTIVE"
  ) {
    return null;
  }

  return admin;
}

// GET: Retrieve all users.
export async function GET(request: NextRequest) {
  try {
    const admin = await checkAdmin(request);

    if (!admin) {
      return NextResponse.json(
        { message: "Unauthorized access." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);

    const search = searchParams.get("search")?.trim() || "";
    const role = searchParams.get("role") || "ALL";

    const validRoles = ["STUDENT", "LECTURER", "ADMIN", "ALL"];

    if (!validRoles.includes(role)) {
      return NextResponse.json(
        { message: "Invalid user role." },
        { status: 400 }
      );
    }

    const users = await prisma.user.findMany({
      where: {
        ...(role !== "ALL" && {
          role: role as "STUDENT" | "LECTURER" | "ADMIN",
        }),

        ...(search && {
          OR: [
            {
              email: {
                contains: search,
                mode: "insensitive",
              },
            },
            {
              profile: {
                is: {
                  fullName: {
                    contains: search,
                    mode: "insensitive",
                  },
                },
              },
            },
          ],
        }),
      },

      include: {
        profile: {
          select: {
            fullName: true,
            phone: true,
          },
        },
      },

      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json(
      {
        users: users.map((user) => ({
          id: user.id,
          email: user.email,
          role: user.role,
          status: user.status,
          fullName: user.profile?.fullName || "No name",
          phone: user.profile?.phone || "",
          createdAt: user.createdAt,
        })),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Get users error:", error);

    return NextResponse.json(
      { message: "Failed to retrieve users." },
      { status: 500 }
    );
  }
}

// PATCH: Activate or suspend a user account.
export async function PATCH(request: NextRequest) {
  try {
    const admin = await checkAdmin(request);

    if (!admin) {
      return NextResponse.json(
        { message: "Unauthorized access." },
        { status: 403 }
      );
    }

    const body = await request.json();

    const { userId, action } = body;

    if (
      typeof userId !== "string" ||
      !userId.trim() ||
      !["ACTIVATE", "SUSPEND"].includes(action)
    ) {
      return NextResponse.json(
        { message: "Invalid request data." },
        { status: 400 }
      );
    }

    // Prevent the administrator from changing their own account.
    if (userId === admin.id) {
      return NextResponse.json(
        { message: "You cannot change your own account status." },
        { status: 400 }
      );
    }

    const newStatus =
      action === "ACTIVATE" ? "ACTIVE" : "SUSPENDED";

    const result = await prisma.$transaction(async (tx) => {
      const targetUser = await tx.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          role: true,
          status: true,
          profile: {
            select: {
              fullName: true,
            },
          },
        },
      });

      if (!targetUser) {
        return { error: "User not found.", status: 404 };
      }

      // Pending lecturers must be handled through lecturer approval.
      if (
        targetUser.role === "LECTURER" &&
        targetUser.status === "PENDING"
      ) {
        return {
          error: "Please manage this lecturer through Lecturer Approval.",
          status: 400,
        };
      }

      if (targetUser.status === newStatus) {
        return {
          error: `This user is already ${newStatus.toLowerCase()}.`,
          status: 400,
        };
      }

      const updatedUser = await tx.user.update({
        where: { id: userId },
        data: {
          status: newStatus,
        },
      });

      // Record the administrator action.
      await tx.auditLog.create({
        data: {
          actorId: admin.id,
          action:
            action === "ACTIVATE"
              ? "USER_ACTIVATED"
              : "USER_SUSPENDED",
          entity: "User",
          entityId: userId,
          oldValue: {
            status: targetUser.status,
          },
          newValue: {
            status: newStatus,
          },
        },
      });

      return {
        user: {
          id: updatedUser.id,
          email: updatedUser.email,
          role: updatedUser.role,
          status: updatedUser.status,
          fullName: targetUser.profile?.fullName || "No name",
        },
      };
    });

    if ("error" in result) {
      return NextResponse.json(
        { message: result.error },
        { status: result.status }
      );
    }

    return NextResponse.json(
      {
        message: `User ${action === "ACTIVATE" ? "activated" : "suspended"} successfully.`,
        user: result.user,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Update user error:", error);

    return NextResponse.json(
      { message: "Failed to update user account." },
      { status: 500 }
    );
  }
}
