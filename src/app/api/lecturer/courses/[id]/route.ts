import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveRole } from "@/lib/auth";

type RouteContext = {
  params: Promise<{ id: string }>;
};

// GET: Retrieve a single course owned by the lecturer.
export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const lecturer = await requireActiveRole(request, ["LECTURER"]);

    if (!lecturer) {
      return NextResponse.json(
        { message: "Unauthorized access. Active lecturer account required." },
        { status: 403 }
      );
    }

    const { id } = await context.params;

    const course = await prisma.course.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            enrollments: true,
            lessons: true,
            exams: true,
          },
        },
      },
    });

    if (!course) {
      return NextResponse.json(
        { message: "Course not found." },
        { status: 404 }
      );
    }

    if (course.lecturerId !== lecturer.id) {
      return NextResponse.json(
        { message: "You do not have permission to access this course." },
        { status: 403 }
      );
    }

    return NextResponse.json(
      {
        course: {
          id: course.id,
          title: course.title,
          description: course.description,
          status: course.status,
          createdAt: course.createdAt,
          updatedAt: course.updatedAt,
          enrollmentCount: course._count.enrollments,
          lessonCount: course._count.lessons,
          examCount: course._count.exams,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Get lecturer course error:", error);

    return NextResponse.json(
      { message: "Failed to retrieve course." },
      { status: 500 }
    );
  }
}

// PATCH: Update title, description, or status of a course owned by the lecturer.
export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const lecturer = await requireActiveRole(request, ["LECTURER"]);

    if (!lecturer) {
      return NextResponse.json(
        { message: "Unauthorized access. Active lecturer account required." },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const body = await request.json();

    const hasTitle = body.title !== undefined;
    const hasDescription = body.description !== undefined;
    const hasStatus = body.status !== undefined;

    if (!hasTitle && !hasDescription && !hasStatus) {
      return NextResponse.json(
        { message: "No fields provided to update." },
        { status: 400 }
      );
    }

    const updateData: {
      title?: string;
      description?: string | null;
      status?: "DRAFT" | "ACTIVE" | "ARCHIVED";
    } = {};

    if (hasTitle) {
      if (typeof body.title !== "string") {
        return NextResponse.json(
          { message: "Invalid course title." },
          { status: 400 }
        );
      }
      const trimmedTitle = body.title.trim();
      if (trimmedTitle.length < 3 || trimmedTitle.length > 150) {
        return NextResponse.json(
          { message: "Course title must be between 3 and 150 characters." },
          { status: 400 }
        );
      }
      updateData.title = trimmedTitle;
    }

    if (hasDescription) {
      if (body.description !== null && typeof body.description !== "string") {
        return NextResponse.json(
          { message: "Invalid course description." },
          { status: 400 }
        );
      }
      const trimmedDescription =
        typeof body.description === "string" ? body.description.trim() : "";
      if (trimmedDescription.length > 2000) {
        return NextResponse.json(
          { message: "Course description must not exceed 2000 characters." },
          { status: 400 }
        );
      }
      updateData.description = trimmedDescription || null;
    }

    if (hasStatus) {
      if (
        typeof body.status !== "string" ||
        !["DRAFT", "ACTIVE", "ARCHIVED"].includes(body.status)
      ) {
        return NextResponse.json(
          { message: "Invalid course status." },
          { status: 400 }
        );
      }
      updateData.status = body.status as "DRAFT" | "ACTIVE" | "ARCHIVED";
    }

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.course.findUnique({
        where: { id },
      });

      if (!existing) {
        return { error: "Course not found.", status: 404 as const };
      }

      if (existing.lecturerId !== lecturer.id) {
        return {
          error: "You do not have permission to update this course.",
          status: 403 as const,
        };
      }

      const updated = await tx.course.update({
        where: { id },
        data: updateData,
        include: {
          _count: {
            select: {
              enrollments: true,
              lessons: true,
              exams: true,
            },
          },
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: lecturer.id,
          action: "COURSE_UPDATED",
          entity: "Course",
          entityId: id,
          oldValue: {
            title: existing.title,
            description: existing.description,
            status: existing.status,
          },
          newValue: {
            title: updated.title,
            description: updated.description,
            status: updated.status,
          },
        },
      });

      return { updated };
    });

    if ("error" in result) {
      return NextResponse.json(
        { message: result.error },
        { status: result.status }
      );
    }

    const { updated } = result;

    return NextResponse.json(
      {
        message: "Course updated successfully.",
        course: {
          id: updated.id,
          title: updated.title,
          description: updated.description,
          status: updated.status,
          createdAt: updated.createdAt,
          updatedAt: updated.updatedAt,
          enrollmentCount: updated._count.enrollments,
          lessonCount: updated._count.lessons,
          examCount: updated._count.exams,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Update lecturer course error:", error);

    return NextResponse.json(
      { message: "Failed to update course." },
      { status: 500 }
    );
  }
}

// DELETE: Delete a DRAFT course with no enrollments, lessons, or exams.
export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const lecturer = await requireActiveRole(request, ["LECTURER"]);

    if (!lecturer) {
      return NextResponse.json(
        { message: "Unauthorized access. Active lecturer account required." },
        { status: 403 }
      );
    }

    const { id } = await context.params;

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.course.findUnique({
        where: { id },
        include: {
          _count: {
            select: {
              enrollments: true,
              lessons: true,
              exams: true,
            },
          },
        },
      });

      if (!existing) {
        return { error: "Course not found.", status: 404 as const };
      }

      if (existing.lecturerId !== lecturer.id) {
        return {
          error: "You do not have permission to delete this course.",
          status: 403 as const,
        };
      }

      if (existing.status !== "DRAFT") {
        return {
          error: "Only draft courses can be deleted. Archive active courses instead.",
          status: 400 as const,
        };
      }

      if (
        existing._count.enrollments > 0 ||
        existing._count.lessons > 0 ||
        existing._count.exams > 0
      ) {
        return {
          error:
            "Cannot delete a course that already has lessons, enrollments, or exams. Archive it instead.",
          status: 400 as const,
        };
      }

      await tx.course.delete({
        where: { id },
      });

      await tx.auditLog.create({
        data: {
          actorId: lecturer.id,
          action: "COURSE_DELETED",
          entity: "Course",
          entityId: id,
          oldValue: {
            title: existing.title,
            description: existing.description,
            status: existing.status,
          },
        },
      });

      return { deleted: true };
    });

    if ("error" in result) {
      return NextResponse.json(
        { message: result.error },
        { status: result.status }
      );
    }

    return NextResponse.json(
      { message: "Course deleted successfully." },
      { status: 200 }
    );
  } catch (error) {
    console.error("Delete lecturer course error:", error);

    return NextResponse.json(
      { message: "Failed to delete course." },
      { status: 500 }
    );
  }
}
