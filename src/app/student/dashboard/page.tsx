
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface Student {
  id: string;
  email: string;
  role: string;
  fullName: string | null;
}

export default function StudentDashboard() {
  const router = useRouter();

  const [student, setStudent] = useState<Student | null>(null);
  const [enrolledCount, setEnrolledCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function getStudent() {
      try {
        const response = await fetch("/api/auth/me");

        if (!response.ok) {
          router.replace("/login");
          return;
        }

        const data = await response.json();

        if (data.user.role !== "STUDENT") {
          router.replace("/login");
          return;
        }

        setStudent(data.user);

        const coursesRes = await fetch("/api/student/courses", {
          cache: "no-store",
        });

        if (coursesRes.ok) {
          const coursesData = await coursesRes.json();
          setEnrolledCount(coursesData.stats?.enrolledCount ?? 0);
        }
      } catch {
        router.replace("/login");
      } finally {
        setLoading(false);
      }
    }

    getStudent();
  }, [router]);

  async function handleLogout() {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
      });

      router.replace("/login");
      router.refresh();
    } catch {
      alert("Logout failed. Please try again.");
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-gray-600">Loading dashboard...</p>
      </div>
    );
  }

  if (!student) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-100">

      {/* Navbar */}
      <nav className="flex items-center justify-between bg-white px-6 py-4 shadow-sm">
        <h1 className="text-2xl font-bold text-blue-600">
          LMS
        </h1>

        <button
          onClick={handleLogout}
          className="rounded-lg bg-red-500 px-5 py-2 text-white hover:bg-red-600"
        >
          Logout
        </button>
      </nav>

      {/* Dashboard Content */}
      <main className="mx-auto max-w-7xl px-6 py-10">

        {/* Welcome Section */}
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-gray-900">
            Welcome, {student.fullName || "Student"}!
          </h2>

          <p className="mt-2 text-gray-500">
            Welcome to your Learning Management System dashboard.
          </p>

          <p className="mt-1 text-sm text-gray-500">
            {student.email}
          </p>
        </div>

        {/* Statistics */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">

          <div className="rounded-xl bg-white p-6 shadow-sm">
            <h3 className="text-sm font-medium text-gray-500">
              Enrolled Courses
            </h3>

            <p className="mt-3 text-3xl font-bold text-blue-600">
              {enrolledCount}
            </p>

            <p className="mt-2 text-sm text-gray-500">
              Your enrolled courses
            </p>
          </div>

          <div className="rounded-xl bg-white p-6 shadow-sm">
            <h3 className="text-sm font-medium text-gray-500">
              Upcoming Exams
            </h3>

            <p className="mt-3 text-3xl font-bold text-orange-500">
              0
            </p>

            <p className="mt-2 text-sm text-gray-500">
              Exams waiting for you
            </p>
          </div>

          <div className="rounded-xl bg-white p-6 shadow-sm">
            <h3 className="text-sm font-medium text-gray-500">
              Completed Exams
            </h3>

            <p className="mt-3 text-3xl font-bold text-green-600">
              0
            </p>

            <p className="mt-2 text-sm text-gray-500">
              Your completed exams
            </p>
          </div>

        </div>

        {/* Main Sections */}
        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">

          {/* Courses */}
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <h3 className="text-xl font-bold text-gray-900">
              My Courses
            </h3>

            <p className="mt-2 text-gray-500">
              View and continue your enrolled courses.
            </p>

            <Link
              href="/student/courses"
              className="mt-5 inline-block rounded-lg bg-blue-600 px-5 py-2 text-white hover:bg-blue-700"
            >
              View My Courses
            </Link>
          </div>

          {/* Available Courses */}
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <h3 className="text-xl font-bold text-gray-900">
              Explore Courses
            </h3>

            <p className="mt-2 text-gray-500">
              Discover available courses and request enrollment.
            </p>

            <Link
              href="/student/available-courses"
              className="mt-5 inline-block rounded-lg bg-purple-600 px-5 py-2 text-white hover:bg-purple-700"
            >
              Explore Courses
            </Link>
          </div>

          {/* Exams */}
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <h3 className="text-xl font-bold text-gray-900">
              My Exams
            </h3>

            <p className="mt-2 text-gray-500">
              View your exams and examination results.
            </p>

            <Link
              href="/student/exams"
              className="mt-5 inline-block rounded-lg bg-orange-500 px-5 py-2 text-white hover:bg-orange-600"
            >
              View Exams
            </Link>
          </div>

          {/* Profile */}
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <h3 className="text-xl font-bold text-gray-900">
              My Profile
            </h3>

            <p className="mt-2 text-gray-500">
              View your personal account information.
            </p>

            <Link
              href="/student/profile"
              className="mt-5 inline-block rounded-lg bg-gray-700 px-5 py-2 text-white hover:bg-gray-800"
            >
              View Profile
            </Link>
          </div>

        </div>

        {/* Recent Activities */}
        <div className="mt-10 rounded-xl bg-white p-6 shadow-sm">
          <h3 className="text-xl font-bold text-gray-900">
            Recent Activities
          </h3>

          <p className="mt-4 text-gray-500">
            Your recent learning activities will appear here.
          </p>
        </div>

      </main>
    </div>
  );
}
