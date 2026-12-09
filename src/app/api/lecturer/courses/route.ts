import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveRole } from "@/lib/auth";

// GET: Retrieve courses belonging to the logged-in active lecturer.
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
    const search = searchParams.get("search")?.trim() || "";
    const status = searchParams.get("status") || "ALL";

    const validStatuses = ["DRAFT", "ACTIVE", "ARCHIVED", "ALL"];
    if (!validStatuses.includes(status)) {
      return NextResponse.json(
        { message: "Invalid course status filter." },
        { status: 400 }
      );
    }

    const [courses, allLecturerCourses] = await Promise.all([
      prisma.course.findMany({
        where: {
          lecturerId: lecturer.id,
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
          _count: {
            select: {
              enrollments: true,
              lessons: true,
              exams: true,
            },
          },
        },
        orderBy: {
          createdAt: "desc",
        },
      }),
      prisma.course.findMany({
        where: { lecturerId: lecturer.id },
        select: {
          status: true,
          _count: {
            select: {
              enrollments: {
                where: { status: "APPROVED" },
              },
              exams: true,
            },
          },
        },
      }),
    ]);

    const stats = allLecturerCourses.reduce(
      (acc, c) => {
        acc.totalCourses += 1;
        if (c.status === "ACTIVE") acc.activeCourses += 1;
        if (c.status === "DRAFT") acc.draftCourses += 1;
        if (c.status === "ARCHIVED") acc.archivedCourses += 1;
        acc.totalApprovedStudents += c._count.enrollments;
        acc.totalExams += c._count.exams;
        return acc;
      },
      {
        totalCourses: 0,
        activeCourses: 0,
        draftCourses: 0,
        archivedCourses: 0,
        totalApprovedStudents: 0,
        totalExams: 0,
      }
    );

    return NextResponse.json(
      {
        courses: courses.map((course) => ({
          id: course.id,
          title: course.title,
          description: course.description,
          status: course.status,
          createdAt: course.createdAt,
          updatedAt: course.updatedAt,
          enrollmentCount: course._count.enrollments,
          lessonCount: course._count.lessons,
          examCount: course._count.exams,
        })),
        stats,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Get lecturer courses error:", error);

    return NextResponse.json(
      { message: "Failed to retrieve courses." },
      { status: 500 }
    );
  }
}

// POST: Create a new course for the logged-in active lecturer.
export async function POST(request: NextRequest) {
  try {
    const lecturer = await requireActiveRole(request, ["LECTURER"]);

    if (!lecturer) {
      return NextResponse.json(
        { message: "Unauthorized access. Active lecturer account required." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const rawTitle = typeof body.title === "string" ? body.title.trim() : "";
    const rawDescription =
      typeof body.description === "string" ? body.description.trim() : "";
    const rawStatus =
      typeof body.status === "string" ? body.status.toUpperCase() : "DRAFT";

    if (rawTitle.length < 3 || rawTitle.length > 150) {
      return NextResponse.json(
        { message: "Course title must be between 3 and 150 characters." },
        { status: 400 }
      );
    }

    if (rawDescription.length > 2000) {
      return NextResponse.json(
        { message: "Course description must not exceed 2000 characters." },
        { status: 400 }
      );
    }

    if (!["DRAFT", "ACTIVE"].includes(rawStatus)) {
      return NextResponse.json(
        { message: "Initial course status must be DRAFT or ACTIVE." },
        { status: 400 }
      );
    }

    const course = await prisma.$transaction(async (tx) => {
      const created = await tx.course.create({
        data: {
          lecturerId: lecturer.id,
          title: rawTitle,
          description: rawDescription || null,
          status: rawStatus as "DRAFT" | "ACTIVE",
        },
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
          action: "COURSE_CREATED",
          entity: "Course",
          entityId: created.id,
          newValue: {
            title: created.title,
            description: created.description,
            status: created.status,
          },
        },
      });

      return created;
    });

    return NextResponse.json(
      {
        message: "Course created successfully.",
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
      { status: 201 }
    );
  } catch (error) {
    console.error("Create lecturer course error:", error);

    return NextResponse.json(
      { message: "Failed to create course." },
      { status: 500 }
    );
  }
}
