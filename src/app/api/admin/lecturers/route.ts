
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Check whether the requester is an active administrator
async function checkAdmin(request: NextRequest) {
  const authUser = await getCurrentUser(request);

  if (!authUser) {
    return null;
  }

  const admin = await prisma.user.findUnique({
    where: { id: authUser.id },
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

// GET: Retrieve pending lecturer accounts
export async function GET(request: NextRequest) {
  try {
    const admin = await checkAdmin(request);

    if (!admin) {
      return NextResponse.json(
        { message: "Forbidden. Admin access required." },
        { status: 403 }
      );
    }

    const lecturers = await prisma.user.findMany({
      where: {
        role: "LECTURER",
        status: "PENDING",
      },
      include: {
        profile: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    const safeLecturers = lecturers.map((lecturer) => ({
      id: lecturer.id,
      email: lecturer.email,
      fullName: lecturer.profile?.fullName ?? null,
      phone: lecturer.profile?.phone ?? null,
      createdAt: lecturer.createdAt,
    }));

    return NextResponse.json(
      {
        message: "Pending lecturers retrieved successfully.",
        lecturers: safeLecturers,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Get pending lecturers error:", error);

    return NextResponse.json(
      { message: "Internal server error." },
      { status: 500 }
    );
  }
}

// PATCH: Approve or reject a lecturer
export async function PATCH(request: NextRequest) {
  try {
    const admin = await checkAdmin(request);

    if (!admin) {
      return NextResponse.json(
        { message: "Forbidden. Admin access required." },
        { status: 403 }
      );
    }

    const body = await request.json();

    const { lecturerId, action } = body;

    if (
      typeof lecturerId !== "string" ||
      !["APPROVE", "REJECT"].includes(action)
    ) {
      return NextResponse.json(
        { message: "Invalid lecturer ID or action." },
        { status: 400 }
      );
    }

    const newStatus =
      action === "APPROVE" ? "ACTIVE" : "SUSPENDED";

    const result = await prisma.$transaction(async (tx) => {
      const lecturer = await tx.user.findUnique({
        where: { id: lecturerId },
      });

      if (!lecturer || lecturer.role !== "LECTURER") {
        return { error: "Lecturer account not found." };
      }

      if (lecturer.status !== "PENDING") {
        return {
          error: "This lecturer account has already been processed.",
        };
      }

      const updatedLecturer = await tx.user.update({
        where: { id: lecturerId },
        data: {
          status: newStatus,
        },
      });

      // Record the administrator action
      await tx.auditLog.create({
        data: {
          actorId: admin.id,
          action:
            action === "APPROVE"
              ? "LECTURER_APPROVED"
              : "LECTURER_REJECTED",
          entity: "User",
          entityId: lecturerId,
          oldValue: { status: "PENDING" },
          newValue: { status: newStatus },
        },
      });

      return {
        lecturer: updatedLecturer,
      };
    });

    if ("error" in result) {
      return NextResponse.json(
        { message: result.error },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        message:
          action === "APPROVE"
            ? "Lecturer approved successfully."
            : "Lecturer rejected successfully.",
        lecturer: {
          id: result.lecturer.id,
          email: result.lecturer.email,
          status: result.lecturer.status,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Lecturer approval error:", error);

    return NextResponse.json(
      { message: "Internal server error." },
      { status: 500 }
    );
  }
}
