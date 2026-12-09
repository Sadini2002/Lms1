"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type EnrollmentStatus = "REQUESTED" | "APPROVED" | "REJECTED" | null;

interface CatalogCourse {
  id: string;
  title: string;
  description: string | null;
  lecturerName: string;
  lessonCount: number;
  examCount: number;
  enrollmentStatus: EnrollmentStatus;
}

const ENROLLMENT_BADGE: Record<Exclude<EnrollmentStatus, null>, string> = {
  REQUESTED: "bg-amber-100 text-amber-800",
  APPROVED: "bg-green-100 text-green-800",
  REJECTED: "bg-red-100 text-red-800",
};

export default function StudentAvailableCoursesPage() {
  const router = useRouter();

  const [courses, setCourses] = useState<CatalogCourse[]>([]);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [requestingId, setRequestingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadCatalog = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const params = new URLSearchParams();
      if (search) params.set("search", search);

      const response = await fetch(
        `/api/student/courses?${params.toString()}`,
        {
          method: "GET",
          cache: "no-store",
        }
      );

      if (response.status === 401 || response.status === 403) {
        router.replace("/login");
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to load courses.");
      }

      setCourses(data.catalog || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, [router, search]);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  async function handleLogout() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.replace("/login");
      router.refresh();
    } catch {
      alert("Logout failed. Please try again.");
    }
  }

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    setSearch(searchInput.trim());
  }

  async function handleRequestJoin(courseId: string) {
    try {
      setRequestingId(courseId);
      setMessage("");
      setError("");

      const response = await fetch("/api/student/enrollments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courseId }),
      });

      if (response.status === 401 || response.status === 403) {
        router.replace("/login");
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to request enrollment.");
      }

      setMessage(data.message || "Enrollment request submitted.");
      await loadCatalog();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to request enrollment."
      );
    } finally {
      setRequestingId(null);
    }
  }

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
          <span className="font-medium text-gray-700">Explore Courses</span>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/student/courses"
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            My Courses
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
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900">Explore Courses</h1>
          <p className="mt-1 text-gray-500">
            Browse active courses and request enrollment from the lecturer.
          </p>
        </div>

        {message && (
          <div className="mb-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
            {message}
          </div>
        )}
        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}

        {/* Search */}
        <section className="mb-6 rounded-xl bg-white p-4 shadow-sm">
          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-col gap-3 sm:flex-row sm:items-center"
          >
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search active courses by title or description..."
              className="flex-1 rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
            >
              Search
            </button>
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  setSearch("");
                }}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Reset
              </button>
            )}
          </form>
        </section>

        {/* Catalog */}
        {loading ? (
          <div className="rounded-xl bg-white p-10 text-center text-gray-500 shadow-sm">
            Loading available courses...
          </div>
        ) : courses.length === 0 ? (
          <div className="rounded-xl bg-white p-10 text-center shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900">
              No active courses found
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              {search
                ? "Try adjusting your search query."
                : "Lecturers have not published any active courses yet."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {courses.map((course) => {
              const isRequesting = requestingId === course.id;

              return (
                <div
                  key={course.id}
                  className="flex flex-col justify-between rounded-xl bg-white p-6 shadow-sm"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-xl font-bold text-gray-900">
                        {course.title}
                      </h2>
                      {course.enrollmentStatus && (
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${ENROLLMENT_BADGE[course.enrollmentStatus]}`}
                        >
                          {course.enrollmentStatus}
                        </span>
                      )}
                    </div>

                    <p className="mt-1 text-xs font-medium text-gray-500">
                      Lecturer: {course.lecturerName}
                    </p>

                    <p className="mt-3 line-clamp-3 text-sm text-gray-600">
                      {course.description || "No description provided."}
                    </p>

                    <div className="mt-4 flex gap-4 text-xs font-medium text-gray-500">
                      <span>Lessons: {course.lessonCount}</span>
                      <span>Exams: {course.examCount}</span>
                    </div>
                  </div>

                  <div className="mt-5 border-t border-gray-100 pt-4">
                    {course.enrollmentStatus === "APPROVED" ? (
                      <Link
                        href="/student/courses"
                        className="inline-block w-full rounded-lg bg-green-600 px-4 py-2 text-center text-sm font-medium text-white hover:bg-green-700"
                      >
                        Enrolled — View in My Courses
                      </Link>
                    ) : course.enrollmentStatus === "REQUESTED" ? (
                      <button
                        disabled
                        className="w-full cursor-not-allowed rounded-lg bg-amber-100 px-4 py-2 text-sm font-medium text-amber-800"
                      >
                        Pending Lecturer Approval
                      </button>
                    ) : (
                      <button
                        onClick={() => handleRequestJoin(course.id)}
                        disabled={isRequesting}
                        className="w-full rounded-lg bg-purple-600 px-4 py-2 text-sm font-medium text-white hover:bg-purple-700 disabled:opacity-50"
                      >
                        {isRequesting
                          ? "Submitting..."
                          : course.enrollmentStatus === "REJECTED"
                            ? "Request Again"
                            : "Request to Join"}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
