
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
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
            avatarUrl: true,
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
          avatarUrl: user.profile?.avatarUrl || null,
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

// POST: Create a new user account with optional profile picture.
export async function POST(request: NextRequest) {
  try {
    const admin = await checkAdmin(request);

    if (!admin) {
      return NextResponse.json(
        { message: "Unauthorized access." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { fullName, email, password, phone, role, status, avatarUrl } = body;

    const normalizedEmail =
      typeof email === "string" ? email.trim().toLowerCase() : "";
    const trimmedName = typeof fullName === "string" ? fullName.trim() : "";

    if (!trimmedName || trimmedName.length > 100) {
      return NextResponse.json(
        { message: "Please provide a valid full name." },
        { status: 400 }
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return NextResponse.json(
        { message: "Please provide a valid email address." },
        { status: 400 }
      );
    }

    if (
      typeof password !== "string" ||
      password.length < 8 ||
      password.length > 72
    ) {
      return NextResponse.json(
        { message: "Password must contain 8 to 72 characters." },
        { status: 400 }
      );
    }

    if (
      typeof role !== "string" ||
      !["STUDENT", "LECTURER", "ADMIN"].includes(role)
    ) {
      return NextResponse.json(
        { message: "Invalid user role." },
        { status: 400 }
      );
    }

    const accountStatus =
      typeof status === "string" && ["ACTIVE", "PENDING"].includes(status)
        ? (status as "ACTIVE" | "PENDING")
        : "ACTIVE";

    const safeAvatarUrl =
      typeof avatarUrl === "string" &&
      avatarUrl.startsWith("/uploads/avatars/")
        ? avatarUrl
        : null;

    const existing = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { message: "This email is already registered." },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const createdUser = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: normalizedEmail,
          passwordHash,
          role: role as "STUDENT" | "LECTURER" | "ADMIN",
          status: accountStatus,
          profile: {
            create: {
              fullName: trimmedName,
              phone:
                typeof phone === "string" && phone.trim()
                  ? phone.trim()
                  : null,
              avatarUrl: safeAvatarUrl,
            },
          },
        },
        include: {
          profile: {
            select: {
              fullName: true,
              phone: true,
              avatarUrl: true,
            },
          },
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: admin.id,
          action: "USER_CREATED",
          entity: "User",
          entityId: user.id,
          newValue: {
            email: user.email,
            role: user.role,
            status: user.status,
          },
        },
      });

      return user;
    });

    return NextResponse.json(
      {
        message: "User account created successfully.",
        user: {
          id: createdUser.id,
          email: createdUser.email,
          role: createdUser.role,
          status: createdUser.status,
          fullName: createdUser.profile?.fullName || "No name",
          phone: createdUser.profile?.phone || "",
          avatarUrl: createdUser.profile?.avatarUrl || null,
          createdAt: createdUser.createdAt,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create user error:", error);

    return NextResponse.json(
      { message: "Failed to create user account." },
      { status: 500 }
    );
  }
}
