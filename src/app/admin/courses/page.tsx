
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface Course {
  id: string;
  title: string;
  description: string | null;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  createdAt: string;
  updatedAt: string;
  lecturer: {
    id: string;
    email: string;
    fullName: string;
  };
  enrollmentCount: number;
  lessonCount: number;
}

export default function AdminCoursesPage() {
  const router = useRouter();

  const [courses, setCourses] = useState<Course[]>([]);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");

  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Load courses from the backend.
  const loadCourses = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const params = new URLSearchParams();

      if (search) {
        params.set("search", search);
      }

      if (status !== "ALL") {
        params.set("status", status);
      }

      const response = await fetch(
        `/api/admin/courses?${params.toString()}`,
        {
          method: "GET",
          cache: "no-store",
        }
      );

      const data = await response.json();

      if (response.status === 401 || response.status === 403) {
        router.replace("/login");
        return;
      }

      if (!response.ok) {
        throw new Error(data.message || "Failed to load courses.");
      }

      setCourses(data.courses || []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, [router, search, status]);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  // Activate or archive a course.
  async function updateCourse(
    courseId: string,
    action: "ACTIVATE" | "ARCHIVE"
  ) {
    const confirmed = window.confirm(
      action === "ACTIVATE"
        ? "Are you sure you want to activate this course?"
        : "Are you sure you want to archive this course?"
    );

    if (!confirmed) {
      return;
    }

    try {
      setUpdatingId(courseId);
      setMessage("");
      setError("");

      const response = await fetch("/api/admin/courses", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          courseId,
          action,
        }),
      });

      const data = await response.json();

      if (response.status === 401 || response.status === 403) {
        router.replace("/login");
        return;
      }

      if (!response.ok) {
        throw new Error(data.message || "Failed to update course.");
      }

      setMessage(data.message);
      await loadCourses();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong."
      );
    } finally {
      setUpdatingId(null);
    }
  }

  // Course statistics for the currently loaded list.
  const activeCount = courses.filter(
    (course) => course.status === "ACTIVE"
  ).length;

  const draftCount = courses.filter(
    (course) => course.status === "DRAFT"
  ).length;

  const archivedCount = courses.filter(
    (course) => course.status === "ARCHIVED"
  ).length;

  return (
    <div className="min-h-screen bg-gray-100 p-6">
      <div className="mx-auto max-w-7xl">

        {/* Heading */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">
            Course Management
          </h1>

          <p className="mt-2 text-gray-600">
            View and manage courses created by lecturers.
          </p>
        </div>

        {/* Statistics */}
        <div className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-3">

          <div className="rounded-xl bg-white p-6 shadow-sm">
            <p className="text-sm text-gray-500">Active Courses</p>
            <h2 className="mt-2 text-3xl font-bold text-green-600">
              {activeCount}
            </h2>
          </div>

          <div className="rounded-xl bg-white p-6 shadow-sm">
            <p className="text-sm text-gray-500">Draft Courses</p>
            <h2 className="mt-2 text-3xl font-bold text-yellow-600">
              {draftCount}
            </h2>
          </div>

          <div className="rounded-xl bg-white p-6 shadow-sm">
            <p className="text-sm text-gray-500">Archived Courses</p>
            <h2 className="mt-2 text-3xl font-bold text-red-600">
              {archivedCount}
            </h2>
          </div>

        </div>

        {/* Search and filter */}
        <div className="mb-6 rounded-xl bg-white p-5 shadow-sm">

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">

            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  setSearch(searchInput.trim());
                }
              }}
              placeholder="Search course title or description..."
              className="rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-blue-500"
            />

            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-blue-500"
            >
              <option value="ALL">All Statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="ACTIVE">Active</option>
              <option value="ARCHIVED">Archived</option>
            </select>

            <button
              onClick={() => setSearch(searchInput.trim())}
              className="rounded-lg bg-blue-600 px-5 py-3 font-medium text-white hover:bg-blue-700"
            >
              Search Courses
            </button>

          </div>
        </div>

        {/* Messages */}
        {message && (
          <div className="mb-5 rounded-lg bg-green-100 p-4 text-green-700">
            {message}
          </div>
        )}

        {error && (
          <div className="mb-5 rounded-lg bg-red-100 p-4 text-red-700">
            {error}
          </div>
        )}

        {/* Course list */}
        <div className="overflow-hidden rounded-xl bg-white shadow-sm">

          <div className="border-b p-5">
            <h2 className="text-xl font-semibold text-gray-900">
              Courses ({courses.length})
            </h2>
          </div>

          {loading ? (
            <div className="p-10 text-center text-gray-500">
              Loading courses...
            </div>
          ) : courses.length === 0 ? (
            <div className="p-10 text-center text-gray-500">
              No courses found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">

                <thead className="bg-gray-50 text-gray-600">
                  <tr>
                    <th className="px-5 py-4">Course</th>
                    <th className="px-5 py-4">Lecturer</th>
                    <th className="px-5 py-4">Lessons</th>
                    <th className="px-5 py-4">Enrollments</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4">Created</th>
                    <th className="px-5 py-4">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">

                  {courses.map((course) => (
                    <tr
                      key={course.id}
                      className="hover:bg-gray-50"
                    >

                      <td className="max-w-xs px-5 py-4">
                        <p className="font-semibold text-gray-900">
                          {course.title}
                        </p>

                        <p className="mt-1 text-xs text-gray-500">
                          {course.description || "No description"}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <p className="font-medium text-gray-800">
                          {course.lecturer.fullName}
                        </p>

                        <p className="text-xs text-gray-500">
                          {course.lecturer.email}
                        </p>
                      </td>

                      <td className="px-5 py-4 text-gray-700">
                        {course.lessonCount}
                      </td>

                      <td className="px-5 py-4 text-gray-700">
                        {course.enrollmentCount}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            course.status === "ACTIVE"
                              ? "bg-green-100 text-green-700"
                              : course.status === "DRAFT"
                                ? "bg-yellow-100 text-yellow-700"
                                : "bg-red-100 text-red-700"
                          }`}
                        >
                          {course.status}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-gray-600">
                        {new Date(
                          course.createdAt
                        ).toLocaleDateString()}
                      </td>

                      <td className="px-5 py-4">
                        {course.status === "DRAFT" ||
                        course.status === "ARCHIVED" ? (
                          <button
                            disabled={updatingId === course.id}
                            onClick={() =>
                              updateCourse(course.id, "ACTIVATE")
                            }
                            className="rounded-lg bg-green-600 px-3 py-2 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-50"
                          >
                            {updatingId === course.id
                              ? "Please wait..."
                              : "Activate"}
                          </button>
                        ) : (
                          <button
                            disabled={updatingId === course.id}
                            onClick={() =>
                              updateCourse(course.id, "ARCHIVE")
                            }
                            className="rounded-lg bg-red-600 px-3 py-2 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
                          >
                            {updatingId === course.id
                              ? "Please wait..."
                              : "Archive"}
                          </button>
                        )}
                      </td>

                    </tr>
                  ))}

                </tbody>
              </table>
            </div>
          )}

        </div>

        {/* Back to dashboard */}
        <button
          onClick={() => router.push("/admin/dashboard")}
          className="mt-6 rounded-lg bg-gray-800 px-5 py-3 text-white hover:bg-gray-900"
        >
          Back to Dashboard
        </button>

      </div>
    </div>
  );
}
