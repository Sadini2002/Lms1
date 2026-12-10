"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type EnrollmentStatus = "REQUESTED" | "APPROVED" | "REJECTED";

interface StudentEnrollment {
  enrollmentId: string;
  enrollmentStatus: EnrollmentStatus;
  enrolledAt: string;
  course: {
    id: string;
    title: string;
    description: string | null;
    status: "DRAFT" | "ACTIVE" | "ARCHIVED";
    lecturerName: string;
    lessonCount: number;
    examCount: number;
  };
}

const ENROLLMENT_BADGE: Record<EnrollmentStatus, string> = {
  REQUESTED: "bg-amber-100 text-amber-800",
  APPROVED: "bg-green-100 text-green-800",
  REJECTED: "bg-red-100 text-red-800",
};

export default function StudentMyCoursesPage() {
  const router = useRouter();

  const [enrollments, setEnrollments] = useState<StudentEnrollment[]>([]);
  const [filter, setFilter] = useState<"ALL" | EnrollmentStatus>("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadMyCourses = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch("/api/student/courses", {
        method: "GET",
        cache: "no-store",
      });

      if (response.status === 401 || response.status === 403) {
        router.replace("/login");
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to load your courses.");
      }

      setEnrollments(data.enrollments || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadMyCourses();
  }, [loadMyCourses]);

  async function handleLogout() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.replace("/login");
      router.refresh();
    } catch {
      alert("Logout failed. Please try again.");
    }
  }

  const filtered = enrollments.filter((e) =>
    filter === "ALL" ? true : e.enrollmentStatus === filter
  );

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Navbar */}
      <nav className="flex items-center justify-between bg-white px-6 py-4 shadow-sm">
        <div className="flex items-center gap-4">
          <Link
            href="/student/dashboard"
            className="text-2xl font-bold text-blue-600"
          >
            LMS
          </Link>
          <span className="text-gray-300">/</span>
          <span className="font-medium text-gray-700">My Courses</span>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/student/available-courses"
            className="rounded-lg bg-purple-600 px-4 py-2 text-sm font-medium text-white hover:bg-purple-700"
          >
            Explore Courses
          </Link>
          <Link
            href="/student/dashboard"
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Dashboard
          </Link>
          <button
            onClick={handleLogout}
            className="rounded-lg bg-red-500 px-4 py-2 text-sm font-medium text-white hover:bg-red-600"
          >
            Logout
          </button>
        </div>
      </nav>

      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">My Courses</h1>
            <p className="mt-1 text-gray-500">
              View your approved courses and track pending enrollment requests.
            </p>
          </div>

          <select
            value={filter}
            onChange={(e) =>
              setFilter(e.target.value as "ALL" | EnrollmentStatus)
            }
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
          >
            <option value="ALL">All Enrollments</option>
            <option value="APPROVED">Approved</option>
            <option value="REQUESTED">Requested</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-xl bg-white p-10 text-center text-gray-500 shadow-sm">
            Loading your courses...
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl bg-white p-10 text-center shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900">
              No courses here yet
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Explore available courses to request enrollment.
            </p>
            <Link
              href="/student/available-courses"
              className="mt-4 inline-block rounded-lg bg-purple-600 px-5 py-2 text-sm font-medium text-white hover:bg-purple-700"
            >
              Explore Courses
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((item) => (
              <div
                key={item.enrollmentId}
                className="flex flex-col justify-between rounded-xl bg-white p-6 shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-xl font-bold text-gray-900">
                      {item.course.title}
                    </h2>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${ENROLLMENT_BADGE[item.enrollmentStatus]}`}
                    >
                      {item.enrollmentStatus}
                    </span>
                  </div>

                  <p className="mt-1 text-xs font-medium text-gray-500">
                    Lecturer: {item.course.lecturerName}
                  </p>

                  <p className="mt-3 line-clamp-3 text-sm text-gray-600">
                    {item.course.description || "No description provided."}
                  </p>

                  <div className="mt-4 flex gap-4 text-xs font-medium text-gray-500">
                    <span>Lessons: {item.course.lessonCount}</span>
                    <span>Exams: {item.course.examCount}</span>
                  </div>
                </div>

                <div className="mt-5 border-t border-gray-100 pt-4 text-xs text-gray-500">
                  {item.enrollmentStatus === "APPROVED" ? (
                    <span className="font-medium text-green-700">
                      Access granted — lessons & exams will appear here once
                      added.
                    </span>
                  ) : item.enrollmentStatus === "REQUESTED" ? (
                    <span>Waiting for lecturer approval.</span>
                  ) : (
                    <span>
                      Request was rejected. You can re-request from Explore
                      Courses.
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
