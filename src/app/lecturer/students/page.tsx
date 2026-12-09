"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type EnrollmentStatus = "REQUESTED" | "APPROVED" | "REJECTED";

interface CourseOption {
  id: string;
  title: string;
  status: string;
}

interface EnrollmentItem {
  id: string;
  status: EnrollmentStatus;
  createdAt: string;
  course: {
    id: string;
    title: string;
    status: string;
  };
  student: {
    id: string;
    email: string;
    status: string;
    fullName: string;
  };
}

const STATUS_BADGE: Record<EnrollmentStatus, string> = {
  REQUESTED: "bg-amber-100 text-amber-800",
  APPROVED: "bg-green-100 text-green-800",
  REJECTED: "bg-red-100 text-red-800",
};

export default function LecturerStudentsPage() {
  const router = useRouter();

  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [enrollments, setEnrollments] = useState<EnrollmentItem[]>([]);
  const [stats, setStats] = useState({
    total: 0,
    requested: 0,
    approved: 0,
    rejected: 0,
  });

  const [courseFilter, setCourseFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadEnrollments = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const params = new URLSearchParams();
      if (courseFilter !== "ALL") params.set("courseId", courseFilter);
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (search) params.set("search", search);

      const response = await fetch(
        `/api/lecturer/enrollments?${params.toString()}`,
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
        throw new Error(data.message || "Failed to load enrollments.");
      }

      setCourses(data.courses || []);
      setEnrollments(data.enrollments || []);
      if (data.stats) setStats(data.stats);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, [router, courseFilter, statusFilter, search]);

  useEffect(() => {
    loadEnrollments();
  }, [loadEnrollments]);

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

  async function handleDecision(
    enrollmentId: string,
    action: "APPROVE" | "REJECT"
  ) {
    const label = action === "APPROVE" ? "approve" : "reject";
    if (!window.confirm(`Are you sure you want to ${label} this request?`)) {
      return;
    }

    try {
      setUpdatingId(enrollmentId);
      setMessage("");
      setError("");

      const response = await fetch("/api/lecturer/enrollments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enrollmentId, action }),
      });

      if (response.status === 401 || response.status === 403) {
        router.replace("/login");
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to update enrollment.");
      }

      setMessage(data.message || "Enrollment updated.");
      await loadEnrollments();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update enrollment."
      );
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <main className="min-h-screen bg-gray-100">
      {/* Navigation Bar */}
      <nav className="flex items-center justify-between bg-white px-6 py-4 shadow-sm">
        <div className="flex items-center gap-4">
          <Link
            href="/lecturer/dashboard"
            className="text-2xl font-bold text-blue-600"
          >
            LMS Lecturer
          </Link>
          <span className="text-gray-300">/</span>
          <span className="font-medium text-gray-700">Students</span>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/lecturer/courses"
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Manage Courses
          </Link>
          <Link
            href="/lecturer/dashboard"
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Back to Dashboard
          </Link>
          <button
            onClick={handleLogout}
            className="rounded-lg bg-red-500 px-4 py-2 text-sm font-medium text-white hover:bg-red-600"
          >
            Logout
          </button>
        </div>
      </nav>

      <div className="mx-auto max-w-7xl px-6 py-8">
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900">
            Manage Students &amp; Enrollments
          </h1>
          <p className="mt-1 text-gray-500">
            Review student join requests and manage enrollments for your
            courses.
          </p>
        </div>

        {/* Summary Cards */}
        <section className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
          <div className="rounded-xl bg-white p-4 shadow-sm">
            <p className="text-xs font-medium uppercase text-gray-500">
              Total Requests
            </p>
            <p className="mt-2 text-2xl font-bold text-blue-600">
              {stats.total}
            </p>
          </div>
          <div className="rounded-xl bg-white p-4 shadow-sm">
            <p className="text-xs font-medium uppercase text-gray-500">
              Pending Approval
            </p>
            <p className="mt-2 text-2xl font-bold text-amber-600">
              {stats.requested}
            </p>
          </div>
          <div className="rounded-xl bg-white p-4 shadow-sm">
            <p className="text-xs font-medium uppercase text-gray-500">
              Approved
            </p>
            <p className="mt-2 text-2xl font-bold text-green-600">
              {stats.approved}
            </p>
          </div>
          <div className="rounded-xl bg-white p-4 shadow-sm">
            <p className="text-xs font-medium uppercase text-gray-500">
              Rejected
            </p>
            <p className="mt-2 text-2xl font-bold text-red-600">
              {stats.rejected}
            </p>
          </div>
        </section>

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

        {/* Filters */}
        <section className="mb-6 rounded-xl bg-white p-4 shadow-sm">
          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-col gap-3 md:flex-row md:items-center"
          >
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search student by name or email..."
              className="flex-1 rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
            />

            <select
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
            >
              <option value="ALL">All Courses</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="REQUESTED">Requested</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
            </select>

            <button
              type="submit"
              className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
            >
              Search
            </button>
          </form>
        </section>

        {/* Enrollments Table */}
        {loading ? (
          <div className="rounded-xl bg-white p-10 text-center text-gray-500 shadow-sm">
            Loading enrollments...
          </div>
        ) : enrollments.length === 0 ? (
          <div className="rounded-xl bg-white p-10 text-center shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900">
              No enrollment requests found
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Student join requests for your active courses will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-6 py-3">Student</th>
                  <th className="px-6 py-3">Course</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3">Requested</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {enrollments.map((item) => {
                  const isBusy = updatingId === item.id;

                  return (
                    <tr key={item.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4">
                        <p className="font-semibold text-gray-900">
                          {item.student.fullName}
                        </p>
                        <p className="text-xs text-gray-500">
                          {item.student.email}
                        </p>
                      </td>
                      <td className="px-6 py-4 font-medium text-gray-800">
                        {item.course.title}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_BADGE[item.status]}`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-gray-500">
                        {new Date(item.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex gap-2">
                          {item.status !== "APPROVED" && (
                            <button
                              onClick={() =>
                                handleDecision(item.id, "APPROVE")
                              }
                              disabled={isBusy}
                              className="rounded-lg bg-green-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-50"
                            >
                              Approve
                            </button>
                          )}
                          {item.status !== "REJECTED" && (
                            <button
                              onClick={() => handleDecision(item.id, "REJECT")}
                              disabled={isBusy}
                              className="rounded-lg bg-red-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-600 disabled:opacity-50"
                            >
                              Reject
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  );
}
