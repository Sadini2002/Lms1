
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// Check administrator access.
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

// GET: Retrieve all courses.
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
    const status = searchParams.get("status") || "ALL";

    const validStatuses = ["DRAFT", "ACTIVE", "ARCHIVED", "ALL"];

    if (!validStatuses.includes(status)) {
      return NextResponse.json(
        { message: "Invalid course status." },
        { status: 400 }
      );
    }

    const courses = await prisma.course.findMany({
      where: {
        ...(status !== "ALL" && {
          status: status as "DRAFT" | "ACTIVE" | "ARCHIVED",
        }),

        ...(search && {
          OR: [
            {
              title: {
                contains: search,
                mode: "insensitive",
              },
            },
            {
              description: {
                contains: search,
                mode: "insensitive",
              },
            },
          ],
        }),
      },

      include: {
        lecturer: {
          select: {
            id: true,
            email: true,
            profile: {
              select: {
                fullName: true,
              },
            },
          },
        },

        _count: {
          select: {
            enrollments: true,
            lessons: true,
          },
        },
      },

      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json(
      {
        courses: courses.map((course) => ({
          id: course.id,
          title: course.title,
          description: course.description,
          status: course.status,
          createdAt: course.createdAt,
          updatedAt: course.updatedAt,
          lecturer: {
            id: course.lecturer.id,
            email: course.lecturer.email,
            fullName:
              course.lecturer.profile?.fullName || "No name",
          },
          enrollmentCount: course._count.enrollments,
          lessonCount: course._count.lessons,
        })),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Get courses error:", error);

    return NextResponse.json(
      { message: "Failed to retrieve courses." },
      { status: 500 }
    );
  }
}

// PATCH: Activate or archive a course.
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

    const { courseId, action } = body;

    if (
      typeof courseId !== "string" ||
      !courseId.trim() ||
      typeof action !== "string" ||
      !["ACTIVATE", "ARCHIVE"].includes(action)
    ) {
      return NextResponse.json(
        { message: "Invalid request data." },
        { status: 400 }
      );
    }

    const newStatus =
      action === "ACTIVATE" ? "ACTIVE" : "ARCHIVED";

    const result = await prisma.$transaction(async (tx) => {
      const course = await tx.course.findUnique({
        where: { id: courseId },
        select: {
          id: true,
          title: true,
          status: true,
        },
      });

      if (!course) {
        return {
          error: "Course not found.",
          status: 404,
        };
      }

      if (course.status === newStatus) {
        return {
          error: `This course is already ${newStatus.toLowerCase()}.`,
          status: 400,
        };
      }

      const updatedCourse = await tx.course.update({
        where: { id: courseId },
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
              ? "COURSE_ACTIVATED"
              : "COURSE_ARCHIVED",
          entity: "Course",
          entityId: courseId,
          oldValue: {
            status: course.status,
          },
          newValue: {
            status: newStatus,
          },
        },
      });

      return {
        course: {
          id: updatedCourse.id,
          title: updatedCourse.title,
          status: updatedCourse.status,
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
        message: `Course ${action === "ACTIVATE" ? "activated" : "archived"} successfully.`,
        course: result.course,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Update course error:", error);

    return NextResponse.json(
      { message: "Failed to update course." },
      { status: 500 }
    );
  }
}
