import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveRole } from "@/lib/auth";

// GET: Retrieve user and pending lecturer approval counts for the admin dashboard.
export async function GET(request: NextRequest) {
  try {
    const admin = await requireActiveRole(request, ["ADMIN"]);

    if (!admin) {
      return NextResponse.json(
        { message: "Unauthorized access. Active admin account required." },
        { status: 403 }
      );
    }

    const [totalUsers, totalStudents, totalLecturers, pendingApprovals] =
      await Promise.all([
        prisma.user.count(),
        prisma.user.count({ where: { role: "STUDENT" } }),
        prisma.user.count({ where: { role: "LECTURER" } }),
        prisma.user.count({
          where: { role: "LECTURER", status: "PENDING" },
        }),
      ]);

    return NextResponse.json(
      {
        stats: {
          totalUsers,
          totalStudents,
          totalLecturers,
          pendingApprovals,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Get admin stats error:", error);

    return NextResponse.json(
      { message: "Failed to retrieve dashboard statistics." },
      { status: 500 }
    );
  }
}
