import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/shared/api/client";

const STATUS_TABS = [
  { key: "ALL", label: "Semua" },
  { key: "OPEN", label: "OPEN" },
  { key: "IN_PROGRESS", label: "IN_PROGRESS" },
  { key: "RESOLVED", label: "RESOLVED" },
  { key: "CLOSED", label: "CLOSED" },
];

const STATUS_BADGE_CLASSES = {
  OPEN: "bg-amber-100 text-amber-800 border-amber-200",
  IN_PROGRESS: "bg-blue-100 text-blue-800 border-blue-200",
  RESOLVED: "bg-emerald-100 text-emerald-800 border-emerald-200",
  CLOSED: "bg-slate-200 text-slate-700 border-slate-300",
};

function normalizeComplaintsResponse(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw.data)) return raw.data;
  if (Array.isArray(raw.data?.data)) return raw.data.data;
  if (Array.isArray(raw.items)) return raw.items;
  return [];
}

function formatDualTimestamp(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  const wita = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Makassar",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);

  const utc = date.toISOString().replace("T", " ").slice(0, 19) + " UTC";
  return `${wita} WITA (${utc})`;
}

async function fetchComplaints({ status, search }) {
  const params = {};
  if (status && status !== "ALL") {
    params.status = status;
  }
  if (search && search.trim() !== "") {
    params.search = search.trim();
  }

  const candidatePaths = ["/admin/complaints", "/complaints"];

  let lastError = null;
  for (const path of candidatePaths) {
    try {
      const response = await apiClient.get(path, { params });
      return normalizeComplaintsResponse(response?.data);
    } catch (err) {
      lastError = err;
      const httpStatus = err?.response?.status;
      if (httpStatus && httpStatus !== 404) {
        throw err;
      }
    }
  }

  throw lastError || new Error("Endpoint complaints tidak ditemukan.");
}

async function submitComplaintUpdate({ id, admin_reply, status }) {
  const payload = {
    admin_reply: admin_reply ?? "",
    status,
  };

  const mutationAttempts = [
    { method: "patch", url: `/admin/complaints/${id}` },
    { method: "post", url: `/admin/complaints/${id}/resolve` },
    { method: "put", url: `/admin/complaints/${id}` },
    { method: "patch", url: `/complaints/${id}` },
  ];

  let lastError = null;
  for (const attempt of mutationAttempts) {
    try {
      const response = await apiClient[attempt.method](attempt.url, payload);
      return response?.data;
    } catch (err) {
      lastError = err;
      const httpStatus = err?.response?.status;
      if (httpStatus && ![404, 405].includes(httpStatus)) {
        throw err;
      }
    }
  }

  throw lastError || new Error("Gagal memperbarui tiket komplain.");
}

export default function AdminComplaintsPage() {
  const queryClient = useQueryClient();

  const [activeStatus, setActiveStatus] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [adminReply, setAdminReply] = useState("");
  const [targetStatus, setTargetStatus] = useState("RESOLVED");
  const [feedbackMessage, setFeedbackMessage] = useState(null);

  const {
    data: complaints = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["admin-complaints", activeStatus, searchQuery],
    queryFn: () => fetchComplaints({ status: activeStatus, search: searchQuery }),
  });

  const updateMutation = useMutation({
    mutationFn: submitComplaintUpdate,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-complaints"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-stats"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-audit-logs"] }),
      ]);

      setFeedbackMessage({
        type: "success",
        text: "Tiket komplain berhasil diperbarui dan cache dashboard telah di-refresh.",
      });
      setSelectedComplaint(null);
    },
    onError: (err) => {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Terjadi kesalahan saat menyimpan balasan komplain.";
      setFeedbackMessage({
        type: "error",
        text: msg,
      });
    },
  });

  const filteredComplaints = useMemo(() => {
    return complaints.filter((item) => {
      const itemStatus = String(item?.status || "OPEN").toUpperCase();
      const matchesStatus =
        activeStatus === "ALL" || itemStatus === activeStatus;

      if (!matchesStatus) return false;
      if (!searchQuery.trim()) return true;

      const q = searchQuery.toLowerCase();
      const ticketCode = String(
        item?.ticket_number || item?.code || item?.id || ""
      ).toLowerCase();
      const subject = String(item?.subject || item?.title || "").toLowerCase();
      const customerName = String(
        item?.user?.name || item?.customer_name || item?.user_name || ""
      ).toLowerCase();
      const message = String(
        item?.message || item?.description || ""
      ).toLowerCase();

      return (
        ticketCode.includes(q) ||
        subject.includes(q) ||
        customerName.includes(q) ||
        message.includes(q)
      );
    });
  }, [complaints, activeStatus, searchQuery]);

  function openDetailModal(complaint) {
    setFeedbackMessage(null);
    setSelectedComplaint(complaint);
    setAdminReply(complaint?.admin_reply || "");
    const currentStatus = String(complaint?.status || "OPEN").toUpperCase();
    setTargetStatus(
      currentStatus === "OPEN" || currentStatus === "IN_PROGRESS"
        ? "RESOLVED"
        : currentStatus
    );
  }

  function closeDetailModal() {
    if (updateMutation.isPending) return;
    setSelectedComplaint(null);
  }

  function handleFormSubmit(e) {
    e.preventDefault();
    if (!selectedComplaint) return;

    const complaintId = selectedComplaint.id ?? selectedComplaint.uuid;
    updateMutation.mutate({
      id: complaintId,
      admin_reply: adminReply.trim(),
      status: targetStatus,
    });
  }

  function handleQuickResolve(e) {
    e.preventDefault();
    if (!selectedComplaint) return;

    const complaintId = selectedComplaint.id ?? selectedComplaint.uuid;
    updateMutation.mutate({
      id: complaintId,
      admin_reply:
        adminReply.trim() ||
        "Komplain telah ditinjau dan diselesaikan oleh admin.",
      status: "RESOLVED",
    });
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Manajemen Tiket Komplain Customer
          </h1>
          <p className="text-sm text-slate-600">
            Pantau, balas, dan selesaikan tiket komplain pelanggan. Setiap perubahan akan memperbarui statistik dashboard.
          </p>
        </div>

        <button
          type="button"
          onClick={() => refetch()}
          className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50"
        >
          Muat Ulang Data
        </button>
      </div>

      {feedbackMessage && (
        <div
          role="alert"
          className={`rounded-lg border px-4 py-3 text-sm ${
            feedbackMessage.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {feedbackMessage.text}
        </div>
      )}

      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2">
          {STATUS_TABS.map((tab) => {
            const isActive = activeStatus === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveStatus(tab.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  isActive
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="w-full md:w-72">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari tiket, subjek, atau customer..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-500 focus:outline-none"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Memuat daftar tiket komplain...
          </div>
        ) : isError ? (
          <div className="p-8 text-center">
            <p className="text-sm font-medium text-rose-600">
              Gagal memuat tiket komplain:{" "}
              {error?.response?.data?.message ||
                error?.message ||
                "Unknown error"}
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="mt-3 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Coba Lagi
            </button>
          </div>
        ) : filteredComplaints.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Tidak ada tiket komplain yang cocok dengan filter saat ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-4 py-3">ID / Tiket</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Subjek & Ringkasan</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Dibuat</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {filteredComplaints.map((complaint, idx) => {
                  const rowKey = complaint?.id ?? complaint?.uuid ?? idx;
                  const statusUpper = String(
                    complaint?.status || "OPEN"
                  ).toUpperCase();
                  const badgeClass =
                    STATUS_BADGE_CLASSES[statusUpper] ||
                    "bg-slate-100 text-slate-800 border-slate-200";

                  return (
                    <tr key={rowKey} className="hover:bg-slate-50">
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-slate-800">
                        #
                        {complaint?.ticket_number ||
                          complaint?.code ||
                          complaint?.id ||
                          idx + 1}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">
                          {complaint?.user?.name ||
                            complaint?.customer_name ||
                            complaint?.user_name ||
                            "Customer"}
                        </div>
                        <div className="text-xs text-slate-500">
                          {complaint?.user?.email ||
                            complaint?.customer_email ||
                            ""}
                        </div>
                      </td>
                      <td className="max-w-md px-4 py-3">
                        <div className="font-semibold text-slate-900">
                          {complaint?.subject ||
                            complaint?.title ||
                            "Tiket Komplain"}
                        </div>
                        <p className="line-clamp-2 text-xs text-slate-600">
                          {complaint?.message || complaint?.description || "-"}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badgeClass}`}
                        >
                          {statusUpper}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                        {formatDualTimestamp(complaint?.created_at)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openDetailModal(complaint)}
                          className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                        >
                          Detail & Balas
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedComplaint && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="complaint-modal-title"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <span className="font-mono text-xs font-semibold text-slate-500">
                  Tiket #
                  {selectedComplaint?.ticket_number ||
                    selectedComplaint?.code ||
                    selectedComplaint?.id}
                </span>
                <h2
                  id="complaint-modal-title"
                  className="mt-1 text-lg font-bold text-slate-900"
                >
                  {selectedComplaint?.subject ||
                    selectedComplaint?.title ||
                    "Detail Tiket Komplain"}
                </h2>
              </div>

              <button
                type="button"
                onClick={closeDetailModal}
                className="rounded-lg px-2 py-1 text-sm font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                Tutup
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3 rounded-xl bg-slate-50 p-4 text-xs sm:grid-cols-2">
                <div>
                  <span className="font-semibold text-slate-500">
                    Customer:
                  </span>
                  <div className="mt-0.5 text-sm font-medium text-slate-900">
                    {selectedComplaint?.user?.name ||
                      selectedComplaint?.customer_name ||
                      selectedComplaint?.user_name ||
                      "-"}
                  </div>
                </div>
                <div>
                  <span className="font-semibold text-slate-500">
                    Status Saat Ini:
                  </span>
                  <div className="mt-0.5 text-sm font-semibold text-slate-900">
                    {String(selectedComplaint?.status || "OPEN").toUpperCase()}
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <span className="font-semibold text-slate-500">
                    Waktu Dibuat:
                  </span>
                  <div className="mt-0.5 text-slate-700">
                    {formatDualTimestamp(selectedComplaint?.created_at)}
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Pesan Komplain Customer
                </h3>
                <div className="mt-1.5 whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 text-sm text-slate-800">
                  {selectedComplaint?.message ||
                    selectedComplaint?.description ||
                    "Tidak ada isi pesan."}
                </div>
              </div>

              <form onSubmit={handleFormSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="admin_reply"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Balasan Admin (`admin_reply`)
                  </label>
                  <textarea
                    id="admin_reply"
                    name="admin_reply"
                    rows={4}
                    value={adminReply}
                    onChange={(e) => setAdminReply(e.target.value)}
                    placeholder="Tuliskan tanggapan atau tindak lanjut untuk customer..."
                    className="mt-1.5 w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="complaint_status"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Ubah Status Tiket
                  </label>
                  <select
                    id="complaint_status"
                    value={targetStatus}
                    onChange={(e) => setTargetStatus(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
                  >
                    <option value="OPEN">OPEN</option>
                    <option value="IN_PROGRESS">IN_PROGRESS</option>
                    <option value="RESOLVED">RESOLVED</option>
                    <option value="CLOSED">CLOSED</option>
                  </select>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 pt-4">
                  <button
                    type="button"
                    onClick={closeDetailModal}
                    disabled={updateMutation.isPending}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Batal
                  </button>

                  <button
                    type="button"
                    onClick={handleQuickResolve}
                    disabled={updateMutation.isPending}
                    className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {updateMutation.isPending
                      ? "Menyimpan..."
                      : "Ubah ke RESOLVED"}
                  </button>

                  <button
                    type="submit"
                    disabled={updateMutation.isPending}
                    className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    {updateMutation.isPending
                      ? "Menyimpan..."
                      : "Simpan Balasan & Status"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
