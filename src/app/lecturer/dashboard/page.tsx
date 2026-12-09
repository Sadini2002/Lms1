
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface Lecturer {
  id: string;
  email: string;
  role: string;
  fullName: string | null;
}

export default function LecturerDashboard() {
  const router = useRouter();

  const [lecturer, setLecturer] = useState<Lecturer | null>(null);
  const [stats, setStats] = useState({
    totalCourses: 0,
    totalApprovedStudents: 0,
    totalExams: 0,
  });
  const [loading, setLoading] = useState(true);

  // Get logged-in lecturer information and course statistics
  useEffect(() => {
    async function loadLecturer() {
      try {
        const response = await fetch("/api/auth/me");

        if (!response.ok) {
          router.replace("/login");
          return;
        }

        const data = await response.json();

        if (data.user.role !== "LECTURER") {
          router.replace("/login");
          return;
        }

        setLecturer(data.user);

        const coursesRes = await fetch("/api/lecturer/courses", {
          cache: "no-store",
        });

        if (coursesRes.ok) {
          const coursesData = await coursesRes.json();
          if (coursesData.stats) {
            setStats({
              totalCourses: coursesData.stats.totalCourses ?? 0,
              totalApprovedStudents:
                coursesData.stats.totalApprovedStudents ?? 0,
              totalExams: coursesData.stats.totalExams ?? 0,
            });
          }
        }
      } catch (error) {
        console.error("Lecturer loading error:", error);
        router.replace("/login");
      } finally {
        setLoading(false);
      }
    }

    loadLecturer();
  }, [router]);

  // Logout lecturer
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
        <p className="text-gray-600">Loading lecturer dashboard...</p>
      </div>
    );
  }

  if (!lecturer) {
    return null;
  }

  return (
    <main className="min-h-screen bg-gray-100">

      {/* Navigation Bar */}
      <nav className="flex items-center justify-between bg-white px-6 py-4 shadow-sm">
        <h1 className="text-2xl font-bold text-blue-600">
          LMS Lecturer
        </h1>

        <button
          onClick={handleLogout}
          className="rounded-lg bg-red-500 px-5 py-2 text-white hover:bg-red-600"
        >
          Logout
        </button>
      </nav>

      <div className="mx-auto max-w-7xl px-6 py-10">

        {/* Welcome Section */}
        <section className="mb-8">
          <h2 className="text-3xl font-bold text-gray-900">
            Welcome, {lecturer.fullName || "Lecturer"}!
          </h2>

          <p className="mt-2 text-gray-500">
            Manage your courses, students and examinations.
          </p>

          <p className="mt-1 text-sm text-gray-500">
            {lecturer.email}
          </p>
        </section>

        {/* Dashboard Statistics */}
        <section className="grid grid-cols-1 gap-6 md:grid-cols-3">

          <div className="rounded-xl bg-white p-6 shadow-sm">
            <h3 className="text-sm font-medium text-gray-500">
              Total Courses
            </h3>

            <p className="mt-3 text-3xl font-bold text-blue-600">
              {stats.totalCourses}
            </p>

            <p className="mt-2 text-sm text-gray-500">
              Courses you manage
            </p>
          </div>

          <div className="rounded-xl bg-white p-6 shadow-sm">
            <h3 className="text-sm font-medium text-gray-500">
              Total Students
            </h3>

            <p className="mt-3 text-3xl font-bold text-green-600">
              {stats.totalApprovedStudents}
            </p>

            <p className="mt-2 text-sm text-gray-500">
              Students enrolled in your courses
            </p>
          </div>

          <div className="rounded-xl bg-white p-6 shadow-sm">
            <h3 className="text-sm font-medium text-gray-500">
              Total Exams
            </h3>

            <p className="mt-3 text-3xl font-bold text-orange-500">
              {stats.totalExams}
            </p>

            <p className="mt-2 text-sm text-gray-500">
              Examinations you created
            </p>
          </div>

        </section>

        {/* Lecturer Management Sections */}
        <section className="mt-10">
          <h2 className="mb-5 text-2xl font-bold text-gray-900">
            Lecturer Management
          </h2>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">

            {/* Courses */}
            <div className="rounded-xl bg-white p-6 shadow-sm">
              <h3 className="text-xl font-bold text-gray-900">
                Manage Courses
              </h3>

              <p className="mt-2 text-gray-500">
                Create, update and manage your courses.
              </p>

              <Link
                href="/lecturer/courses"
                className="mt-5 inline-block rounded-lg bg-blue-600 px-5 py-3 text-white hover:bg-blue-700"
              >
                Manage Courses
              </Link>
            </div>

            {/* Students */}
            <div className="rounded-xl bg-white p-6 shadow-sm">
              <h3 className="text-xl font-bold text-gray-900">
                Manage Students
              </h3>

              <p className="mt-2 text-gray-500">
                View students and manage enrollment requests.
              </p>

              <Link
                href="/lecturer/students"
                className="mt-5 inline-block rounded-lg bg-green-600 px-5 py-3 text-white hover:bg-green-700"
              >
                View Students
              </Link>
            </div>

            {/* Lessons */}
            <div className="rounded-xl bg-white p-6 shadow-sm">
              <h3 className="text-xl font-bold text-gray-900">
                Manage Lessons
              </h3>

              <p className="mt-2 text-gray-500">
                Add lessons, video recordings and PDF materials.
              </p>

              <Link
                href="/lecturer/lessons"
                className="mt-5 inline-block rounded-lg bg-purple-600 px-5 py-3 text-white hover:bg-purple-700"
              >
                Manage Lessons
              </Link>
            </div>

            {/* Exams */}
            <div className="rounded-xl bg-white p-6 shadow-sm">
              <h3 className="text-xl font-bold text-gray-900">
                Manage Exams
              </h3>

              <p className="mt-2 text-gray-500">
                Create exams, manage questions and mark answers.
              </p>

              <Link
                href="/lecturer/exams"
                className="mt-5 inline-block rounded-lg bg-orange-500 px-5 py-3 text-white hover:bg-orange-600"
              >
                Manage Exams
              </Link>
            </div>

          </div>
        </section>

        {/* Information Section */}
        <section className="mt-10 rounded-xl bg-white p-6 shadow-sm">
          <h2 className="text-xl font-bold text-gray-900">
            Lecturer Information
          </h2>

          <div className="mt-4 space-y-2 text-gray-600">
            <p>
              <strong>Name:</strong>{" "}
              {lecturer.fullName || "Not provided"}
            </p>

            <p>
              <strong>Email:</strong> {lecturer.email}
            </p>

            <p>
              <strong>Role:</strong> {lecturer.role}
            </p>
          </div>
        </section>

      </div>
    </main>
  );
}
