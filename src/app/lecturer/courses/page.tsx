"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type CourseStatus = "DRAFT" | "ACTIVE" | "ARCHIVED";

interface Course {
  id: string;
  title: string;
  description: string | null;
  status: CourseStatus;
  createdAt: string;
  updatedAt: string;
  enrollmentCount: number;
  lessonCount: number;
  examCount: number;
}

interface CourseStats {
  totalCourses: number;
  activeCourses: number;
  draftCourses: number;
  archivedCourses: number;
}

const STATUS_BADGE: Record<CourseStatus, string> = {
  DRAFT: "bg-amber-100 text-amber-800",
  ACTIVE: "bg-green-100 text-green-800",
  ARCHIVED: "bg-gray-200 text-gray-700",
};

export default function LecturerCoursesPage() {
  const router = useRouter();

  const [courses, setCourses] = useState<Course[]>([]);
  const [stats, setStats] = useState<CourseStats>({
    totalCourses: 0,
    activeCourses: 0,
    draftCourses: 0,
    archivedCourses: 0,
  });

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Create modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createTitle, setCreateTitle] = useState("");
  const [createDescription, setCreateDescription] = useState("");
  const [createStatus, setCreateStatus] = useState<"DRAFT" | "ACTIVE">("DRAFT");
  const [creating, setCreating] = useState(false);

  // Edit modal state
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editStatus, setEditStatus] = useState<CourseStatus>("DRAFT");
  const [savingEdit, setSavingEdit] = useState(false);

  const loadCourses = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (statusFilter !== "ALL") params.set("status", statusFilter);

      const response = await fetch(
        `/api/lecturer/courses?${params.toString()}`,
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

      setCourses(data.courses || []);
      if (data.stats) {
        setStats(data.stats);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, [router, search, statusFilter]);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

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

  async function handleCreateCourse(e: FormEvent) {
    e.preventDefault();
    setMessage("");
    setError("");

    const trimmedTitle = createTitle.trim();
    if (trimmedTitle.length < 3) {
      setError("Course title must be at least 3 characters.");
      return;
    }

    try {
      setCreating(true);

      const response = await fetch("/api/lecturer/courses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: trimmedTitle,
          description: createDescription.trim(),
          status: createStatus,
        }),
      });

      if (response.status === 401 || response.status === 403) {
        router.replace("/login");
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to create course.");
      }

      setMessage(data.message || "Course created successfully.");
      setShowCreateModal(false);
      setCreateTitle("");
      setCreateDescription("");
      setCreateStatus("DRAFT");
      await loadCourses();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create course.");
    } finally {
      setCreating(false);
    }
  }

  function openEditModal(course: Course) {
    setEditingCourse(course);
    setEditTitle(course.title);
    setEditDescription(course.description || "");
    setEditStatus(course.status);
    setMessage("");
    setError("");
  }

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingCourse) return;

    setMessage("");
    setError("");

    const trimmedTitle = editTitle.trim();
    if (trimmedTitle.length < 3) {
      setError("Course title must be at least 3 characters.");
      return;
    }

    try {
      setSavingEdit(true);

      const response = await fetch(`/api/lecturer/courses/${editingCourse.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: trimmedTitle,
          description: editDescription.trim(),
          status: editStatus,
        }),
      });

      if (response.status === 401 || response.status === 403) {
        router.replace("/login");
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to update course.");
      }

      setMessage(data.message || "Course updated successfully.");
      setEditingCourse(null);
      await loadCourses();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update course.");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleQuickStatusChange(
    course: Course,
    nextStatus: CourseStatus
  ) {
    const actionLabel =
      nextStatus === "ACTIVE"
        ? "activate"
        : nextStatus === "ARCHIVED"
          ? "archive"
          : "move to draft";

    if (
      !window.confirm(
        `Are you sure you want to ${actionLabel} "${course.title}"?`
      )
    ) {
      return;
    }

    try {
      setBusyId(course.id);
      setMessage("");
      setError("");

      const response = await fetch(`/api/lecturer/courses/${course.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });

      if (response.status === 401 || response.status === 403) {
        router.replace("/login");
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to update course status.");
      }

      setMessage(data.message || "Course status updated.");
      await loadCourses();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update course status."
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteCourse(course: Course) {
    if (
      !window.confirm(
        `Delete draft course "${course.title}"? This action cannot be undone.`
      )
    ) {
      return;
    }

    try {
      setBusyId(course.id);
      setMessage("");
      setError("");

      const response = await fetch(`/api/lecturer/courses/${course.id}`, {
        method: "DELETE",
      });

      if (response.status === 401 || response.status === 403) {
        router.replace("/login");
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to delete course.");
      }

      setMessage(data.message || "Course deleted successfully.");
      await loadCourses();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete course.");
    } finally {
      setBusyId(null);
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
          <span className="font-medium text-gray-700">Courses</span>
        </div>

        <div className="flex items-center gap-3">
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
        {/* Header */}
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              Manage Courses
            </h1>
            <p className="mt-1 text-gray-500">
              Create new courses, update details, and publish or archive them.
            </p>
          </div>

          <button
            onClick={() => {
              setMessage("");
              setError("");
              setShowCreateModal(true);
            }}
            className="rounded-lg bg-blue-600 px-5 py-2.5 font-medium text-white shadow-sm hover:bg-blue-700"
          >
            + Add New Course
          </button>
        </div>

        {/* Summary Cards */}
        <section className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
          <div className="rounded-xl bg-white p-4 shadow-sm">
            <p className="text-xs font-medium uppercase text-gray-500">
              Total Courses
            </p>
            <p className="mt-2 text-2xl font-bold text-blue-600">
              {stats.totalCourses}
            </p>
          </div>
          <div className="rounded-xl bg-white p-4 shadow-sm">
            <p className="text-xs font-medium uppercase text-gray-500">
              Active
            </p>
            <p className="mt-2 text-2xl font-bold text-green-600">
              {stats.activeCourses}
            </p>
          </div>
          <div className="rounded-xl bg-white p-4 shadow-sm">
            <p className="text-xs font-medium uppercase text-gray-500">
              Draft
            </p>
            <p className="mt-2 text-2xl font-bold text-amber-600">
              {stats.draftCourses}
            </p>
          </div>
          <div className="rounded-xl bg-white p-4 shadow-sm">
            <p className="text-xs font-medium uppercase text-gray-500">
              Archived
            </p>
            <p className="mt-2 text-2xl font-bold text-gray-600">
              {stats.archivedCourses}
            </p>
          </div>
        </section>

        {/* Feedback Messages */}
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

        {/* Search & Filter */}
        <section className="mb-6 rounded-xl bg-white p-4 shadow-sm">
          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-col gap-3 md:flex-row md:items-center"
          >
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by course title or description..."
              className="flex-1 rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
            />

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="ACTIVE">Active</option>
              <option value="ARCHIVED">Archived</option>
            </select>

            <button
              type="submit"
              className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
            >
              Search
            </button>

            {(search || statusFilter !== "ALL") && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  setSearch("");
                  setStatusFilter("ALL");
                }}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Reset
              </button>
            )}
          </form>
        </section>

        {/* Courses List */}
        {loading ? (
          <div className="rounded-xl bg-white p-10 text-center text-gray-500 shadow-sm">
            Loading your courses...
          </div>
        ) : courses.length === 0 ? (
          <div className="rounded-xl bg-white p-10 text-center shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900">
              No courses found
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              {search || statusFilter !== "ALL"
                ? "Try adjusting your search or filter."
                : "Click \"Add New Course\" to create your first course."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {courses.map((course) => {
              const isBusy = busyId === course.id;
              const canDelete =
                course.status === "DRAFT" &&
                course.enrollmentCount === 0 &&
                course.lessonCount === 0 &&
                course.examCount === 0;

              return (
                <div
                  key={course.id}
                  className="flex flex-col justify-between rounded-xl bg-white p-6 shadow-sm"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <h2 className="text-xl font-bold text-gray-900">
                        {course.title}
                      </h2>
                      <span
                        className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${STATUS_BADGE[course.status]}`}
                      >
                        {course.status}
                      </span>
                    </div>

                    <p className="mt-2 line-clamp-3 text-sm text-gray-600">
                      {course.description || "No description provided."}
                    </p>

                    <div className="mt-4 flex flex-wrap gap-4 text-xs font-medium text-gray-500">
                      <span>Lessons: {course.lessonCount}</span>
                      <span>Enrollments: {course.enrollmentCount}</span>
                      <span>Exams: {course.examCount}</span>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-gray-100 pt-4">
                    <button
                      onClick={() => openEditModal(course)}
                      disabled={isBusy}
                      className="rounded-lg bg-blue-50 px-3 py-1.5 text-sm font-medium text-blue-700 hover:bg-blue-100 disabled:opacity-50"
                    >
                      Edit
                    </button>

                    {course.status !== "ACTIVE" && (
                      <button
                        onClick={() =>
                          handleQuickStatusChange(course, "ACTIVE")
                        }
                        disabled={isBusy}
                        className="rounded-lg bg-green-50 px-3 py-1.5 text-sm font-medium text-green-700 hover:bg-green-100 disabled:opacity-50"
                      >
                        Activate
                      </button>
                    )}

                    {course.status === "ACTIVE" && (
                      <button
                        onClick={() =>
                          handleQuickStatusChange(course, "DRAFT")
                        }
                        disabled={isBusy}
                        className="rounded-lg bg-amber-50 px-3 py-1.5 text-sm font-medium text-amber-700 hover:bg-amber-100 disabled:opacity-50"
                      >
                        Move to Draft
                      </button>
                    )}

                    {course.status !== "ARCHIVED" && (
                      <button
                        onClick={() =>
                          handleQuickStatusChange(course, "ARCHIVED")
                        }
                        disabled={isBusy}
                        className="rounded-lg bg-gray-100 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-200 disabled:opacity-50"
                      >
                        Archive
                      </button>
                    )}

                    {canDelete && (
                      <button
                        onClick={() => handleDeleteCourse(course)}
                        disabled={isBusy}
                        className="ml-auto rounded-lg bg-red-50 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-100 disabled:opacity-50"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create Course Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
            <h2 className="text-xl font-bold text-gray-900">
              Add New Course
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Fill in the details below to create a course.
            </p>

            <form onSubmit={handleCreateCourse} className="mt-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Course Title <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={150}
                  value={createTitle}
                  onChange={(e) => setCreateTitle(e.target.value)}
                  placeholder="e.g. Introduction to Web Development"
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Description
                </label>
                <textarea
                  rows={4}
                  maxLength={2000}
                  value={createDescription}
                  onChange={(e) => setCreateDescription(e.target.value)}
                  placeholder="Describe what students will learn in this course..."
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Initial Status
                </label>
                <select
                  value={createStatus}
                  onChange={(e) =>
                    setCreateStatus(e.target.value as "DRAFT" | "ACTIVE")
                  }
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
                >
                  <option value="DRAFT">Draft (hidden from students)</option>
                  <option value="ACTIVE">Active (visible in catalog)</option>
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  disabled={creating}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {creating ? "Creating..." : "Create Course"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Course Modal */}
      {editingCourse && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
            <h2 className="text-xl font-bold text-gray-900">Edit Course</h2>
            <p className="mt-1 text-sm text-gray-500">
              Update course details or change its status.
            </p>

            <form onSubmit={handleSaveEdit} className="mt-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Course Title <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={150}
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Description
                </label>
                <textarea
                  rows={4}
                  maxLength={2000}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Status
                </label>
                <select
                  value={editStatus}
                  onChange={(e) =>
                    setEditStatus(e.target.value as CourseStatus)
                  }
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
                >
                  <option value="DRAFT">Draft</option>
                  <option value="ACTIVE">Active</option>
                  <option value="ARCHIVED">Archived</option>
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingCourse(null)}
                  disabled={savingEdit}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {savingEdit ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
