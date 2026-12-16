
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface Admin {
  id: string;
  email: string;
  role: string;
  fullName: string | null;
}

export default function AdminDashboard() {
  const router = useRouter();

  const [admin, setAdmin] = useState<Admin | null>(null);
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalStudents: 0,
    totalLecturers: 0,
    pendingApprovals: 0,
  });
  const [loading, setLoading] = useState(true);

  // Get logged-in administrator and dashboard statistics
  useEffect(() => {
    async function loadAdmin() {
      try {
        const response = await fetch("/api/auth/me");

        if (!response.ok) {
          router.replace("/login");
          return;
        }

        const data = await response.json();

        if (data.user.role !== "ADMIN") {
          router.replace("/login");
          return;
        }

        setAdmin(data.user);

        const statsRes = await fetch("/api/admin/stats", {
          cache: "no-store",
        });

        if (statsRes.ok) {
          const statsData = await statsRes.json();
          if (statsData.stats) {
            setStats({
              totalUsers: statsData.stats.totalUsers ?? 0,
              totalStudents: statsData.stats.totalStudents ?? 0,
              totalLecturers: statsData.stats.totalLecturers ?? 0,
              pendingApprovals: statsData.stats.pendingApprovals ?? 0,
            });
          }
        }
      } catch (error) {
        console.error("Admin loading error:", error);
        router.replace("/login");
      } finally {
        setLoading(false);
      }
    }

    loadAdmin();
  }, [router]);

  // Logout administrator
  async function handleLogout() {
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
      });

      if (!response.ok) {
        alert("Logout failed. Please try again.");
        return;
      }

      router.replace("/login");
      router.refresh();
    } catch {
      alert("Something went wrong during logout.");
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-gray-600">
          Loading admin dashboard...
        </p>
      </div>
    );
  }

  if (!admin) {
    return null;
  }

  return (
    <main className="min-h-screen bg-gray-100">

      {/* Navigation Bar */}
      <nav className="flex items-center justify-between bg-white px-6 py-4 shadow-sm">
        <h1 className="text-2xl font-bold text-blue-600">
          LMS Admin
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
            Welcome, {admin.fullName || "Administrator"}!
          </h2>

          <p className="mt-2 text-gray-500">
            Manage and monitor your Learning Management System.
          </p>

          <p className="mt-1 text-sm text-gray-500">
            {admin.email}
          </p>
        </section>

        {/* Dashboard Statistics */}
        <section className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">

          <div className="rounded-xl bg-white p-6 shadow-sm">
            <h3 className="text-sm font-medium text-gray-500">
              Total Users
            </h3>

            <p className="mt-3 text-3xl font-bold text-blue-600">
              {stats.totalUsers}
            </p>

            <p className="mt-2 text-sm text-gray-500">
              Registered accounts
            </p>
          </div>

          <div className="rounded-xl bg-white p-6 shadow-sm">
            <h3 className="text-sm font-medium text-gray-500">
              Total Students
            </h3>

            <p className="mt-3 text-3xl font-bold text-green-600">
              {stats.totalStudents}
            </p>

            <p className="mt-2 text-sm text-gray-500">
              Student accounts
            </p>
          </div>

          <div className="rounded-xl bg-white p-6 shadow-sm">
            <h3 className="text-sm font-medium text-gray-500">
              Total Lecturers
            </h3>

            <p className="mt-3 text-3xl font-bold text-purple-600">
              {stats.totalLecturers}
            </p>

            <p className="mt-2 text-sm text-gray-500">
              Lecturer accounts
            </p>
          </div>

          <div className="rounded-xl bg-white p-6 shadow-sm">
            <h3 className="text-sm font-medium text-gray-500">
              Pending Approvals
            </h3>

            <p className="mt-3 text-3xl font-bold text-orange-500">
              {stats.pendingApprovals}
            </p>

            <p className="mt-2 text-sm text-gray-500">
              Lecturers waiting for approval
            </p>
          </div>

        </section>

        {/* Management Section */}
        <section className="mt-10">

          <h2 className="mb-5 text-2xl font-bold text-gray-900">
            System Management
          </h2>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">

            {/* Lecturer Approvals */}
            <div className="rounded-xl bg-white p-6 shadow-sm">
              <h3 className="text-xl font-bold text-gray-900">
                Lecturer Approvals
              </h3>

              <p className="mt-2 text-gray-500">
                Review lecturer registration requests and approve or reject accounts.
              </p>

              <Link
                href="/admin/lecturers"
                className="mt-5 inline-block rounded-lg bg-orange-500 px-5 py-3 text-white hover:bg-orange-600"
              >
                Manage Approvals
              </Link>
            </div>

            {/* User Management */}
            <div className="rounded-xl bg-white p-6 shadow-sm">
              <h3 className="text-xl font-bold text-gray-900">
                User Management
              </h3>

              <p className="mt-2 text-gray-500">
                View and manage student and lecturer accounts.
              </p>

              <Link
                href="/admin/users"
                className="mt-5 inline-block rounded-lg bg-blue-600 px-5 py-3 text-white hover:bg-blue-700"
              >
                Manage Users
              </Link>
            </div>

            {/* Course Management */}
            <div className="rounded-xl bg-white p-6 shadow-sm">
              <h3 className="text-xl font-bold text-gray-900">
                Course Management
              </h3>

              <p className="mt-2 text-gray-500">
                Monitor courses created by lecturers.
              </p>

              <Link
                href="/admin/courses"
                className="mt-5 inline-block rounded-lg bg-green-600 px-5 py-3 text-white hover:bg-green-700"
              >
                Manage Courses
              </Link>
            </div>

            {/* Audit Logs */}
            <div className="rounded-xl bg-white p-6 shadow-sm">
              <h3 className="text-xl font-bold text-gray-900">
                Audit Logs
              </h3>

              <p className="mt-2 text-gray-500">
                Monitor important activities performed in the system.
              </p>

              <Link
                href="/admin/audit-logs"
                className="mt-5 inline-block rounded-lg bg-gray-700 px-5 py-3 text-white hover:bg-gray-800"
              >
                View Audit Logs
              </Link>
            </div>

          </div>
        </section>

        {/* Administrator Information */}
        <section className="mt-10 rounded-xl bg-white p-6 shadow-sm">

          <h2 className="text-xl font-bold text-gray-900">
            Administrator Information
          </h2>

          <div className="mt-4 space-y-2 text-gray-600">
            <p>
              <strong>Name:</strong>{" "}
              {admin.fullName || "Not provided"}
            </p>

            <p>
              <strong>Email:</strong> {admin.email}
            </p>

            <p>
              <strong>Role:</strong> {admin.role}
            </p>
          </div>

        </section>

      </div>
    </main>
  );
}
