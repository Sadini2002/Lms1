import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireActiveRole } from "@/lib/auth";

// GET: Retrieve current user's profile.
export async function GET(request: NextRequest) {
  try {
    const user = await requireActiveRole(request, [
      "STUDENT",
      "LECTURER",
      "ADMIN",
    ]);

    if (!user) {
      return NextResponse.json(
        { message: "Unauthorized access." },
        { status: 401 }
      );
    }

    const fullUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        profile: {
          select: {
            fullName: true,
            phone: true,
            avatarUrl: true,
            bio: true,
          },
        },
      },
    });

    if (!fullUser) {
      return NextResponse.json({ message: "User not found." }, { status: 404 });
    }

    return NextResponse.json(
      {
        profile: {
          id: fullUser.id,
          email: fullUser.email,
          role: fullUser.role,
          fullName: fullUser.profile?.fullName || "",
          phone: fullUser.profile?.phone || "",
          avatarUrl: fullUser.profile?.avatarUrl || null,
          bio: fullUser.profile?.bio || "",
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Get profile error:", error);

    return NextResponse.json(
      { message: "Failed to load profile." },
      { status: 500 }
    );
  }
}

// PATCH: Update current user's profile and avatarUrl.
export async function PATCH(request: NextRequest) {
  try {
    const user = await requireActiveRole(request, [
      "STUDENT",
      "LECTURER",
      "ADMIN",
    ]);

    if (!user) {
      return NextResponse.json(
        { message: "Unauthorized access." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const fullName =
      typeof body.fullName === "string" ? body.fullName.trim() : "";
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    const bio = typeof body.bio === "string" ? body.bio.trim() : "";
    const avatarUrl =
      typeof body.avatarUrl === "string" &&
      body.avatarUrl.startsWith("/uploads/avatars/")
        ? body.avatarUrl
        : body.avatarUrl === null
          ? null
          : undefined;

    if (!fullName || fullName.length > 100) {
      return NextResponse.json(
        { message: "Full name is required (max 100 characters)." },
        { status: 400 }
      );
    }

    if (bio.length > 500) {
      return NextResponse.json(
        { message: "Bio must not exceed 500 characters." },
        { status: 400 }
      );
    }

    const updated = await prisma.profile.upsert({
      where: { userId: user.id },
      update: {
        fullName,
        phone: phone || null,
        bio: bio || null,
        ...(avatarUrl !== undefined && { avatarUrl }),
      },
      create: {
        userId: user.id,
        fullName,
        phone: phone || null,
        bio: bio || null,
        avatarUrl: avatarUrl ?? null,
      },
    });

    return NextResponse.json(
      {
        message: "Profile updated successfully.",
        profile: {
          fullName: updated.fullName,
          phone: updated.phone || "",
          bio: updated.bio || "",
          avatarUrl: updated.avatarUrl || null,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Update profile error:", error);

    return NextResponse.json(
      { message: "Failed to update profile." },
      { status: 500 }
    );
  }
}
