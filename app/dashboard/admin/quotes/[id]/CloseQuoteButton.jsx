"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function CloseQuoteButton({ id, status }) {
  const router = useRouter();

  const [isOpen, setIsOpen] = useState(false);
  const [remarks, setRemarks] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const closableStatuses = [
    "pending",
    "reviewing",
    "indicative_sent",
    "rejected",
  ];

  if (!closableStatuses.includes(status)) {
    return null;
  }

  const handleClose = async () => {
    if (remarks.trim().length < 5) {
      setError("Please enter meaningful closure remarks.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const res = await fetch(
        `/api/admin/quotes/${id}/close`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            remarks: remarks.trim(),
          }),
        }
      );

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Failed to close quote.");
        return;
      }

      setIsOpen(false);
      setRemarks("");

      router.refresh();

    } catch (err) {
      console.error(err);
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="px-5 py-3 rounded-lg bg-red-600 text-white font-medium hover:bg-red-700 transition"
      >
        Close Quote
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-xl p-6">

            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-gray-900">
                Close Quote
              </h2>

              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  setError("");
                }}
                disabled={loading}
                className="text-gray-500 hover:text-gray-800 text-2xl"
              >
                ×
              </button>
            </div>

            <p className="text-sm text-gray-600 mb-4">
              Please record why this quote is being closed.
              This information will remain available in the quote history.
            </p>

            <label className="block text-sm font-medium text-gray-700 mb-2">
              Closure Remarks *
            </label>

            <textarea
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              rows={5}
              maxLength={2000}
              placeholder="Example: Customer selected another freight forwarder due to pricing differences."
              className="w-full border border-gray-300 rounded-xl p-3 text-sm focus:ring-2 focus:ring-red-500 focus:border-red-500 outline-none resize-none"
            />

            <div className="flex justify-between mt-1 text-xs text-gray-500">
              <span>Minimum 5 characters</span>
              <span>{remarks.length}/2000</span>
            </div>

            {error && (
              <div className="mt-4 bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm">
                {error}
              </div>
            )}

            <div className="flex justify-end gap-3 mt-6">

              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  setError("");
                }}
                disabled={loading}
                className="px-5 py-2.5 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleClose}
                disabled={loading || remarks.trim().length < 5}
                className="px-5 py-2.5 rounded-lg bg-red-600 text-white font-semibold hover:bg-red-700 disabled:opacity-50"
              >
                {loading ? "Closing..." : "Confirm Closure"}
              </button>

            </div>
          </div>
        </div>
      )}
    </>
  );
}