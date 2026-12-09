import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveRole } from "@/lib/auth";

// POST: Student requests enrollment in an ACTIVE course.
export async function POST(request: NextRequest) {
  try {
    const student = await requireActiveRole(request, ["STUDENT"]);

    if (!student) {
      return NextResponse.json(
        { message: "Unauthorized access. Active student account required." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const courseId =
      typeof body.courseId === "string" ? body.courseId.trim() : "";

    if (!courseId) {
      return NextResponse.json(
        { message: "Course ID is required." },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const course = await tx.course.findUnique({
        where: { id: courseId },
        select: { id: true, title: true, status: true },
      });

      if (!course) {
        return { error: "Course not found.", status: 404 as const };
      }

      if (course.status !== "ACTIVE") {
        return {
          error: "You can only request enrollment in active courses.",
          status: 400 as const,
        };
      }

      const existing = await tx.enrollment.findUnique({
        where: {
          courseId_studentId: {
            courseId,
            studentId: student.id,
          },
        },
      });

      if (existing) {
        if (existing.status === "APPROVED") {
          return {
            error: "You are already enrolled in this course.",
            status: 400 as const,
          };
        }
        if (existing.status === "REQUESTED") {
          return {
            error: "You already have a pending request for this course.",
            status: 400 as const,
          };
        }

        const updated = await tx.enrollment.update({
          where: { id: existing.id },
          data: { status: "REQUESTED" },
        });

        await tx.auditLog.create({
          data: {
            actorId: student.id,
            action: "ENROLLMENT_REQUESTED",
            entity: "Enrollment",
            entityId: updated.id,
            oldValue: { status: existing.status },
            newValue: { status: "REQUESTED", courseId },
          },
        });

        return { enrollment: updated };
      }

      const created = await tx.enrollment.create({
        data: {
          courseId,
          studentId: student.id,
          status: "REQUESTED",
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: student.id,
          action: "ENROLLMENT_REQUESTED",
          entity: "Enrollment",
          entityId: created.id,
          newValue: { status: "REQUESTED", courseId },
        },
      });

      return { enrollment: created };
    });

    if ("error" in result) {
      return NextResponse.json(
        { message: result.error },
        { status: result.status }
      );
    }

    return NextResponse.json(
      {
        message: "Enrollment request submitted successfully.",
        enrollment: result.enrollment,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create enrollment request error:", error);

    return NextResponse.json(
      { message: "Failed to submit enrollment request." },
      { status: 500 }
    );
  }
}
