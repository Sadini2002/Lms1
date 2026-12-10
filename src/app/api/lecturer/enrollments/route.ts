import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveRole } from "@/lib/auth";

// GET: List enrollments across the lecturer's courses.
export async function GET(request: NextRequest) {
  try {
    const lecturer = await requireActiveRole(request, ["LECTURER"]);

    if (!lecturer) {
      return NextResponse.json(
        { message: "Unauthorized access. Active lecturer account required." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const courseId = searchParams.get("courseId") || "ALL";
    const status = searchParams.get("status") || "ALL";
    const search = searchParams.get("search")?.trim() || "";

    const validStatuses = ["ALL", "REQUESTED", "APPROVED", "REJECTED"];
    if (!validStatuses.includes(status)) {
      return NextResponse.json(
        { message: "Invalid enrollment status filter." },
        { status: 400 }
      );
    }

    const [courses, enrollments, allEnrollments] = await Promise.all([
      prisma.course.findMany({
        where: { lecturerId: lecturer.id },
        select: { id: true, title: true, status: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.enrollment.findMany({
        where: {
          course: { lecturerId: lecturer.id },
          ...(courseId !== "ALL" && { courseId }),
          ...(status !== "ALL" && {
            status: status as "REQUESTED" | "APPROVED" | "REJECTED",
          }),
          ...(search && {
            student: {
              OR: [
                { email: { contains: search, mode: "insensitive" } },
                {
                  profile: {
                    fullName: { contains: search, mode: "insensitive" },
                  },
                },
              ],
            },
          }),
        },
        include: {
          course: {
            select: { id: true, title: true, status: true },
          },
          student: {
            select: {
              id: true,
              email: true,
              status: true,
              profile: { select: { fullName: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.enrollment.findMany({
        where: { course: { lecturerId: lecturer.id } },
        select: { status: true },
      }),
    ]);

    const stats = allEnrollments.reduce(
      (acc, e) => {
        acc.total += 1;
        if (e.status === "REQUESTED") acc.requested += 1;
        if (e.status === "APPROVED") acc.approved += 1;
        if (e.status === "REJECTED") acc.rejected += 1;
        return acc;
      },
      { total: 0, requested: 0, approved: 0, rejected: 0 }
    );

    return NextResponse.json(
      {
        courses,
        enrollments: enrollments.map((e) => ({
          id: e.id,
          status: e.status,
          createdAt: e.createdAt,
          course: e.course,
          student: {
            id: e.student.id,
            email: e.student.email,
            status: e.student.status,
            fullName: e.student.profile?.fullName || "No name",
          },
        })),
        stats,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Get lecturer enrollments error:", error);

    return NextResponse.json(
      { message: "Failed to retrieve enrollments." },
      { status: 500 }
    );
  }
}

// PATCH: Approve or reject a student enrollment request on the lecturer's course.
export async function PATCH(request: NextRequest) {
  try {
    const lecturer = await requireActiveRole(request, ["LECTURER"]);

    if (!lecturer) {
      return NextResponse.json(
        { message: "Unauthorized access. Active lecturer account required." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { enrollmentId, action } = body;

    if (
      typeof enrollmentId !== "string" ||
      !enrollmentId.trim() ||
      typeof action !== "string" ||
      !["APPROVE", "REJECT"].includes(action)
    ) {
      return NextResponse.json(
        { message: "Invalid request data." },
        { status: 400 }
      );
    }

    const newStatus = action === "APPROVE" ? "APPROVED" : "REJECTED";

    const result = await prisma.$transaction(async (tx) => {
      const enrollment = await tx.enrollment.findUnique({
        where: { id: enrollmentId },
        include: {
          course: {
            select: { id: true, title: true, lecturerId: true },
          },
        },
      });

      if (!enrollment) {
        return { error: "Enrollment not found.", status: 404 as const };
      }

      if (enrollment.course.lecturerId !== lecturer.id) {
        return {
          error: "You do not have permission to manage this enrollment.",
          status: 403 as const,
        };
      }

      if (enrollment.status === newStatus) {
        return {
          error: `Enrollment is already ${newStatus.toLowerCase()}.`,
          status: 400 as const,
        };
      }

      const updated = await tx.enrollment.update({
        where: { id: enrollmentId },
        data: { status: newStatus },
      });

      await tx.auditLog.create({
        data: {
          actorId: lecturer.id,
          action:
            action === "APPROVE"
              ? "ENROLLMENT_APPROVED"
              : "ENROLLMENT_REJECTED",
          entity: "Enrollment",
          entityId: enrollmentId,
          oldValue: { status: enrollment.status },
          newValue: { status: newStatus, courseId: enrollment.courseId },
        },
      });

      return { enrollment: updated };
    });

    if ("error" in result) {
      return NextResponse.json(
        { message: result.error },
        { status: result.status }
      );
    }

    return NextResponse.json(
      {
        message: `Enrollment ${action === "APPROVE" ? "approved" : "rejected"} successfully.`,
        enrollment: result.enrollment,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Update enrollment error:", error);

    return NextResponse.json(
      { message: "Failed to update enrollment." },
      { status: 500 }
    );
  }
}
