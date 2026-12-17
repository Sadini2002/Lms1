
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface User {
  id: string;
  email: string;
  role: "STUDENT" | "LECTURER" | "ADMIN";
  status: "ACTIVE" | "PENDING" | "SUSPENDED";
  fullName: string;
  phone: string;
  avatarUrl: string | null;
  createdAt: string;
}

export default function AdminUsersPage() {
  const router = useRouter();

  const [users, setUsers] = useState<User[]>([]);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("ALL");

  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Create User modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createFullName, setCreateFullName] = useState("");
  const [createEmail, setCreateEmail] = useState("");
  const [createPassword, setCreatePassword] = useState("");
  const [createPhone, setCreatePhone] = useState("");
  const [createRole, setCreateRole] = useState<"STUDENT" | "LECTURER" | "ADMIN">("STUDENT");
  const [createStatus, setCreateStatus] = useState<"ACTIVE" | "PENDING">("ACTIVE");
  const [createAvatarUrl, setCreateAvatarUrl] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [creatingUser, setCreatingUser] = useState(false);

  // Load users from the backend.
  const loadUsers = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const params = new URLSearchParams();

      if (search) {
        params.set("search", search);
      }

      if (role !== "ALL") {
        params.set("role", role);
      }

      const response = await fetch(
        `/api/admin/users?${params.toString()}`,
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
        throw new Error(data.message || "Failed to load users.");
      }

      setUsers(data.users || []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, [router, search, role]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  // Activate or suspend a user.
  async function updateUser(
    userId: string,
    action: "ACTIVATE" | "SUSPEND"
  ) {
    const confirmed = window.confirm(
      action === "ACTIVATE"
        ? "Are you sure you want to activate this account?"
        : "Are you sure you want to suspend this account?"
    );

    if (!confirmed) {
      return;
    }

    try {
      setUpdatingId(userId);
      setMessage("");
      setError("");

      const response = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId,
          action,
        }),
      });

      const data = await response.json();

      if (response.status === 401 || response.status === 403) {
        router.replace("/login");
        return;
      }

      if (!response.ok) {
        throw new Error(data.message || "Failed to update user.");
      }

      setMessage(data.message);
      await loadUsers();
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

  async function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploadingAvatar(true);
      setError("");

      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/uploads/avatar", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Failed to upload profile picture.");
      }

      setCreateAvatarUrl(data.avatarUrl);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to upload profile picture."
      );
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleCreateUser(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");
    setError("");

    if (createPassword.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    try {
      setCreatingUser(true);

      const response = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: createFullName.trim(),
          email: createEmail.trim(),
          password: createPassword,
          phone: createPhone.trim(),
          role: createRole,
          status: createStatus,
          avatarUrl: createAvatarUrl,
        }),
      });

      if (response.status === 401 || response.status === 403) {
        router.replace("/login");
        return;
      }

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Failed to create user account.");
      }

      setMessage(data.message || "User account created successfully.");
      setShowCreateModal(false);
      setCreateFullName("");
      setCreateEmail("");
      setCreatePassword("");
      setCreatePhone("");
      setCreateRole("STUDENT");
      setCreateStatus("ACTIVE");
      setCreateAvatarUrl(null);
      await loadUsers();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create user account."
      );
    } finally {
      setCreatingUser(false);
    }
  }

  // Count users by status.
  const activeCount = users.filter(
    (user) => user.status === "ACTIVE"
  ).length;

  const pendingCount = users.filter(
    (user) => user.status === "PENDING"
  ).length;

  const suspendedCount = users.filter(
    (user) => user.status === "SUSPENDED"
  ).length;

  return (
    <div className="min-h-screen bg-gray-100 p-6">
      <div className="mx-auto max-w-7xl">

        {/* Page heading */}
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              User Management
            </h1>

            <p className="mt-2 text-gray-600">
              View, search, create, and manage LMS user accounts.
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
            + Create User
          </button>
        </div>

        {/* Statistics */}
        <div className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-3">

          <div className="rounded-xl bg-white p-6 shadow-sm">
            <p className="text-sm text-gray-500">
              Active Users
            </p>
            <h2 className="mt-2 text-3xl font-bold text-green-600">
              {activeCount}
            </h2>
          </div>

          <div className="rounded-xl bg-white p-6 shadow-sm">
            <p className="text-sm text-gray-500">
              Pending Users
            </p>
            <h2 className="mt-2 text-3xl font-bold text-yellow-600">
              {pendingCount}
            </h2>
          </div>

          <div className="rounded-xl bg-white p-6 shadow-sm">
            <p className="text-sm text-gray-500">
              Suspended Users
            </p>
            <h2 className="mt-2 text-3xl font-bold text-red-600">
              {suspendedCount}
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
              placeholder="Search by name or email..."
              className="rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-blue-500"
            />

            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-blue-500"
            >
              <option value="ALL">All Roles</option>
              <option value="STUDENT">Students</option>
              <option value="LECTURER">Lecturers</option>
              <option value="ADMIN">Administrators</option>
            </select>

            <button
              onClick={() => setSearch(searchInput.trim())}
              className="rounded-lg bg-blue-600 px-5 py-3 font-medium text-white hover:bg-blue-700"
            >
              Search Users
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

        {/* Users table */}
        <div className="overflow-hidden rounded-xl bg-white shadow-sm">

          <div className="border-b p-5">
            <h2 className="text-xl font-semibold text-gray-900">
              Registered Users ({users.length})
            </h2>
          </div>

          {loading ? (
            <div className="p-10 text-center text-gray-500">
              Loading users...
            </div>
          ) : users.length === 0 ? (
            <div className="p-10 text-center text-gray-500">
              No users found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">

                <thead className="bg-gray-50 text-gray-600">
                  <tr>
                    <th className="px-5 py-4">User</th>
                    <th className="px-5 py-4">Role</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4">Registered Date</th>
                    <th className="px-5 py-4">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">

                  {users.map((user) => {
                    const isPendingLecturer =
                      user.role === "LECTURER" &&
                      user.status === "PENDING";

                    return (
                      <tr key={user.id} className="hover:bg-gray-50">

                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            {user.avatarUrl ? (
                              <img
                                src={user.avatarUrl}
                                alt={user.fullName}
                                className="h-10 w-10 rounded-full object-cover border border-gray-200"
                              />
                            ) : (
                              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 text-sm font-bold text-blue-700">
                                {(user.fullName || user.email || "U")
                                  .charAt(0)
                                  .toUpperCase()}
                              </div>
                            )}
                            <div>
                              <p className="font-semibold text-gray-900">
                                {user.fullName}
                              </p>
                              <p className="text-gray-500">
                                {user.email}
                              </p>
                              {user.phone && (
                                <p className="text-xs text-gray-400">
                                  {user.phone}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="px-5 py-4">
                          {user.role}
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${
                              user.status === "ACTIVE"
                                ? "bg-green-100 text-green-700"
                                : user.status === "PENDING"
                                  ? "bg-yellow-100 text-yellow-700"
                                  : "bg-red-100 text-red-700"
                            }`}
                          >
                            {user.status}
                          </span>
                        </td>

                        <td className="px-5 py-4 text-gray-600">
                          {new Date(user.createdAt).toLocaleDateString()}
                        </td>

                        <td className="px-5 py-4">
                          {isPendingLecturer ? (
                            <span className="text-xs text-yellow-700">
                              Use Lecturer Approval
                            </span>
                          ) : user.status === "ACTIVE" ? (
                            <button
                              disabled={updatingId === user.id}
                              onClick={() =>
                                updateUser(user.id, "SUSPEND")
                              }
                              className="rounded-lg bg-red-600 px-3 py-2 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
                            >
                              {updatingId === user.id
                                ? "Please wait..."
                                : "Suspend"}
                            </button>
                          ) : user.status === "SUSPENDED" ? (
                            <button
                              disabled={updatingId === user.id}
                              onClick={() =>
                                updateUser(user.id, "ACTIVATE")
                              }
                              className="rounded-lg bg-green-600 px-3 py-2 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-50"
                            >
                              {updatingId === user.id
                                ? "Please wait..."
                                : "Activate"}
                            </button>
                          ) : (
                            <span className="text-xs text-gray-500">
                              No action available
                            </span>
                          )}
                        </td>

                      </tr>
                    );
                  })}

                </tbody>
              </table>
            </div>
          )}

        </div>

        {/* Back button */}
        <button
          onClick={() => router.push("/admin/dashboard")}
          className="mt-6 rounded-lg bg-gray-800 px-5 py-3 text-white hover:bg-gray-900"
        >
          Back to Dashboard
        </button>

      </div>

      {/* Create User Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
            <h2 className="text-xl font-bold text-gray-900">
              Create User Account
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Add a new student, lecturer, or administrator account.
            </p>

            <form onSubmit={handleCreateUser} className="mt-4 space-y-4">
              {/* Profile Picture */}
              <div className="flex items-center gap-4">
                {createAvatarUrl ? (
                  <img
                    src={createAvatarUrl}
                    alt="Profile preview"
                    className="h-16 w-16 rounded-full border border-gray-200 object-cover"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gray-100 text-xs font-medium text-gray-500">
                    No Photo
                  </div>
                )}
                <div className="flex-1">
                  <label className="block text-sm font-medium text-gray-700">
                    Profile Picture (optional)
                  </label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleAvatarUpload}
                    disabled={uploadingAvatar}
                    className="mt-1 block w-full text-xs text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-blue-700 hover:file:bg-blue-100"
                  />
                  {uploadingAvatar && (
                    <p className="mt-1 text-xs text-blue-600">Uploading...</p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={createFullName}
                  onChange={(e) => setCreateFullName(e.target.value)}
                  placeholder="Enter full name"
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Email Address <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={createEmail}
                  onChange={(e) => setCreateEmail(e.target.value)}
                  placeholder="user@example.com"
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Password <span className="text-red-500">*</span>
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={createPassword}
                  onChange={(e) => setCreatePassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Phone (optional)
                </label>
                <input
                  type="text"
                  value={createPhone}
                  onChange={(e) => setCreatePhone(e.target.value)}
                  placeholder="Enter phone number"
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Role
                  </label>
                  <select
                    value={createRole}
                    onChange={(e) =>
                      setCreateRole(
                        e.target.value as "STUDENT" | "LECTURER" | "ADMIN"
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
                  >
                    <option value="STUDENT">Student</option>
                    <option value="LECTURER">Lecturer</option>
                    <option value="ADMIN">Administrator</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Status
                  </label>
                  <select
                    value={createStatus}
                    onChange={(e) =>
                      setCreateStatus(e.target.value as "ACTIVE" | "PENDING")
                    }
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="PENDING">Pending</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  disabled={creatingUser}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingUser || uploadingAvatar}
                  className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {creatingUser ? "Creating..." : "Create Account"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
