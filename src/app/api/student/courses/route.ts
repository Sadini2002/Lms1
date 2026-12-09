import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveRole } from "@/lib/auth";

// GET: Retrieve active course catalog and the student's enrollments.
export async function GET(request: NextRequest) {
  try {
    const student = await requireActiveRole(request, ["STUDENT"]);

    if (!student) {
      return NextResponse.json(
        { message: "Unauthorized access. Active student account required." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() || "";

    const [activeCourses, studentEnrollments] = await Promise.all([
      prisma.course.findMany({
        where: {
          status: "ACTIVE",
          ...(search && {
            OR: [
              { title: { contains: search, mode: "insensitive" } },
              { description: { contains: search, mode: "insensitive" } },
            ],
          }),
        },
        include: {
          lecturer: {
            select: {
              id: true,
              email: true,
              profile: { select: { fullName: true } },
            },
          },
          _count: {
            select: {
              lessons: true,
              exams: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.enrollment.findMany({
        where: { studentId: student.id },
        include: {
          course: {
            include: {
              lecturer: {
                select: {
                  id: true,
                  email: true,
                  profile: { select: { fullName: true } },
                },
              },
              _count: {
                select: {
                  lessons: true,
                  exams: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const enrollmentByCourseId = new Map(
      studentEnrollments.map((e) => [e.courseId, e])
    );

    const catalog = activeCourses.map((course) => {
      const enrollment = enrollmentByCourseId.get(course.id);
      return {
        id: course.id,
        title: course.title,
        description: course.description,
        status: course.status,
        createdAt: course.createdAt,
        lecturerName: course.lecturer.profile?.fullName || course.lecturer.email,
        lessonCount: course._count.lessons,
        examCount: course._count.exams,
        enrollmentStatus: enrollment?.status ?? null,
      };
    });

    const enrollments = studentEnrollments
      .filter((e) => {
        if (!search) return true;
        const q = search.toLowerCase();
        return (
          e.course.title.toLowerCase().includes(q) ||
          (e.course.description || "").toLowerCase().includes(q)
        );
      })
      .map((e) => ({
        enrollmentId: e.id,
        enrollmentStatus: e.status,
        enrolledAt: e.createdAt,
        course: {
          id: e.course.id,
          title: e.course.title,
          description: e.course.description,
          status: e.course.status,
          lecturerName:
            e.course.lecturer.profile?.fullName || e.course.lecturer.email,
          lessonCount: e.course._count.lessons,
          examCount: e.course._count.exams,
        },
      }));

    const enrolledCount = studentEnrollments.filter(
      (e) => e.status === "APPROVED"
    ).length;
    const requestedCount = studentEnrollments.filter(
      (e) => e.status === "REQUESTED"
    ).length;

    return NextResponse.json(
      {
        catalog,
        enrollments,
        stats: {
          enrolledCount,
          requestedCount,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Get student courses error:", error);

    return NextResponse.json(
      { message: "Failed to retrieve courses." },
      { status: 500 }
    );
  }
}
