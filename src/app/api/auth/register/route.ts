
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";

import { prisma } from "@/lib/prisma";

// POST: Register a new student or lecturer
export async function POST(request: NextRequest) {
  try {
    // 1. Get registration information
    const body = await request.json();

    const {
      fullName,
      email,
      password,
      role,
      phone,
      avatarUrl,
    } = body;

    // 2. Validate required fields
    if (!fullName || !email || !password || !role) {
      return NextResponse.json(
        {
          success: false,
          message: "Please provide all required fields.",
        },
        { status: 400 }
      );
    }

    // 3. Validate user role
    if (!["STUDENT", "LECTURER"].includes(role)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid registration role.",
        },
        { status: 400 }
      );
    }

    // 4. Validate password length
    if (typeof password !== "string" || password.length < 8 || password.length > 72) {
      return NextResponse.json(
        {
          success: false,
          message: "Password must contain 8 to 72 characters.",
        },
        { status: 400 }
      );
    }

    // 5. Normalize and validate email
    const normalizedEmail =
      typeof email === "string" ? email.trim().toLowerCase() : "";

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return NextResponse.json(
        {
          success: false,
          message: "Please provide a valid email address.",
        },
        { status: 400 }
      );
    }

    if (
      typeof fullName !== "string" ||
      !fullName.trim() ||
      fullName.trim().length > 100
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Please provide a valid full name.",
        },
        { status: 400 }
      );
    }

    // 6. Check whether email already exists
    const existingUser = await prisma.user.findUnique({
      where: {
        email: normalizedEmail,
      },
    });

    if (existingUser) {
      return NextResponse.json(
        {
          success: false,
          message: "This email is already registered.",
        },
        { status: 409 }
      );
    }

    // 7. Hash the password
    const hashedPassword = await bcrypt.hash(password, 12);

    // 8. Set account status
    const accountStatus =
      role === "LECTURER" ? "PENDING" : "ACTIVE";

    const safeAvatarUrl =
      typeof avatarUrl === "string" &&
      avatarUrl.startsWith("/uploads/avatars/")
        ? avatarUrl
        : null;

    // 9. Create user and profile together
    const user = await prisma.user.create({
      data: {
        email: normalizedEmail,
        passwordHash: hashedPassword,
        role: role,
        status: accountStatus,

        profile: {
          create: {
            fullName: fullName.trim(),
            phone:
              typeof phone === "string" && phone.trim()
                ? phone.trim()
                : null,
            avatarUrl: safeAvatarUrl,
          },
        },
      },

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
          },
        },
      },
    });

    // 10. Return successful response
    return NextResponse.json(
      {
        success: true,
        message:
          role === "LECTURER"
            ? "Registration successful. Wait for administrator approval."
            : "Student registration successful.",
        user,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Registration error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Something went wrong during registration.",
      },
      { status: 500 }
    );
  }
}
