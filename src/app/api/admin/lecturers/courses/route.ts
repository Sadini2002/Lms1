
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// Check lecturer access.
async function checkLecturer(request: NextRequest) {
  const currentUser = await getCurrentUser(request);

  if (!currentUser) {
    return null;
  }

  const lecturer = await prisma.user.findUnique({
    where: { id: currentUser.id },
    select: {
      id: true,
      role: true,
      status: true,
    },
  });

  if (
    !lecturer ||
    lecturer.role !== "LECTURER" ||
    lecturer.status !== "ACTIVE"
  ) {
    return null;
  }

  return lecturer;
}

// GET: View courses created by the logged-in lecturer.
export async function GET(request: NextRequest) {
  try {
    const lecturer = await checkLecturer(request);

    if (!lecturer) {
      return NextResponse.json(
        { message: "Unauthorized access." },
        { status: 403 }
      );
    }

    const courses = await prisma.course.findMany({
      where: {
        lecturerId: lecturer.id,
      },

      include: {
        _count: {
          select: {
            lessons: true,
            enrollments: true,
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
          lessonCount: course._count.lessons,
          enrollmentCount: course._count.enrollments,
        })),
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

// POST: Create a new course.
export async function POST(request: NextRequest) {
  try {
    const lecturer = await checkLecturer(request);

    if (!lecturer) {
      return NextResponse.json(
        { message: "Unauthorized access." },
        { status: 403 }
      );
    }

    const body = await request.json();

    const title =
      typeof body.title === "string" ? body.title.trim() : "";

    const description =
      typeof body.description === "string"
        ? body.description.trim()
        : "";

    if (!title) {
      return NextResponse.json(
        { message: "Course title is required." },
        { status: 400 }
      );
    }

    if (title.length > 150) {
      return NextResponse.json(
        { message: "Course title cannot exceed 150 characters." },
        { status: 400 }
      );
    }

    if (description.length > 5000) {
      return NextResponse.json(
        { message: "Description cannot exceed 5000 characters." },
        { status: 400 }
      );
    }

    const course = await prisma.course.create({
      data: {
        title,
        description: description || null,
        lecturerId: lecturer.id,
        status: "DRAFT",
      },
    });

    return NextResponse.json(
      {
        message: "Course created successfully.",
        course,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create course error:", error);

    return NextResponse.json(
      { message: "Failed to create course." },
      { status: 500 }
    );
  }
}
