
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface Lecturer {
  id: string;
  email: string;
  fullName: string | null;
  phone: string | null;
  createdAt: string;
}

export default function AdminLecturersPage() {
  const router = useRouter();

  const [lecturers, setLecturers] = useState<Lecturer[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // Load pending lecturers
  async function loadLecturers() {
    try {
      setError("");

      const response = await fetch("/api/admin/lecturers");

      if (response.status === 401 || response.status === 403) {
        router.replace("/login");
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        setError(data.message || "Failed to load lecturers.");
        return;
      }

      setLecturers(data.lecturers);
    } catch {
      setError("Unable to connect to the server.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadLecturers();
  }, []);

  // Approve or reject lecturer
  async function handleAction(
    lecturerId: string,
    action: "APPROVE" | "REJECT"
  ) {
    const confirmed = window.confirm(
      action === "APPROVE"
        ? "Are you sure you want to approve this lecturer?"
        : "Are you sure you want to reject this lecturer?"
    );

    if (!confirmed) return;

    try {
      setProcessingId(lecturerId);
      setError("");
      setMessage("");

      const response = await fetch("/api/admin/lecturers", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          lecturerId,
          action,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.message || "Action failed.");
        return;
      }

      setMessage(data.message);

      // Refresh pending lecturer list
      await loadLecturers();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setProcessingId(null);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        Loading lecturer accounts...
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-gray-100 px-4 py-10">
      <div className="mx-auto max-w-6xl">

        {/* Header */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              Lecturer Approvals
            </h1>

            <p className="mt-2 text-gray-500">
              Review and manage lecturer registration requests.
            </p>
          </div>

          <Link
            href="/admin/dashboard"
            className="rounded-lg bg-gray-700 px-5 py-3 text-white hover:bg-gray-800"
          >
            Back to Dashboard
          </Link>
        </div>

        {/* Messages */}
        {error && (
          <div className="mb-5 rounded-lg bg-red-50 p-4 text-red-700">
            {error}
          </div>
        )}

        {message && (
          <div className="mb-5 rounded-lg bg-green-50 p-4 text-green-700">
            {message}
          </div>
        )}

        {/* Pending Count */}
        <div className="mb-6 rounded-xl bg-white p-6 shadow-sm">
          <p className="text-sm text-gray-500">
            Pending Lecturer Requests
          </p>

          <p className="mt-2 text-3xl font-bold text-orange-500">
            {lecturers.length}
          </p>
        </div>

        {/* Lecturer List */}
        <div className="rounded-xl bg-white p-6 shadow-sm">

          <h2 className="mb-5 text-xl font-bold text-gray-900">
            Pending Lecturers
          </h2>

          {lecturers.length === 0 ? (
            <div className="py-12 text-center">
              <h3 className="text-lg font-semibold text-gray-700">
                No Pending Requests
              </h3>

              <p className="mt-2 text-gray-500">
                There are currently no lecturer accounts waiting for approval.
              </p>
            </div>
          ) : (
            <div className="space-y-5">

              {lecturers.map((lecturer) => (
                <div
                  key={lecturer.id}
                  className="rounded-xl border border-gray-200 p-5"
                >

                  <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">

                    {/* Lecturer Information */}
                    <div className="space-y-2">
                      <h3 className="text-lg font-bold text-gray-900">
                        {lecturer.fullName || "Name not provided"}
                      </h3>

                      <p className="text-sm text-gray-600">
                        Email: {lecturer.email}
                      </p>

                      <p className="text-sm text-gray-600">
                        Phone: {lecturer.phone || "Not provided"}
                      </p>

                      <p className="text-sm text-gray-500">
                        Registered:{" "}
                        {new Date(
                          lecturer.createdAt
                        ).toLocaleDateString()}
                      </p>

                      <span className="inline-block rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold text-orange-700">
                        PENDING
                      </span>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex flex-wrap gap-3">

                      <button
                        onClick={() =>
                          handleAction(lecturer.id, "APPROVE")
                        }
                        disabled={processingId === lecturer.id}
                        className="rounded-lg bg-green-600 px-5 py-3 text-white hover:bg-green-700 disabled:opacity-50"
                      >
                        {processingId === lecturer.id
                          ? "Processing..."
                          : "Approve"}
                      </button>

                      <button
                        onClick={() =>
                          handleAction(lecturer.id, "REJECT")
                        }
                        disabled={processingId === lecturer.id}
                        className="rounded-lg bg-red-600 px-5 py-3 text-white hover:bg-red-700 disabled:opacity-50"
                      >
                        Reject
                      </button>

                    </div>

                  </div>
                </div>
              ))}

            </div>
          )}

        </div>

      </div>
    </main>
  );
}
