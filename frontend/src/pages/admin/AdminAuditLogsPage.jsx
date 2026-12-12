import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/shared/api/client";

function normalizeAuditLogsResponse(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw.data)) return raw.data;
  if (Array.isArray(raw.data?.data)) return raw.data.data;
  if (Array.isArray(raw.items)) return raw.items;
  return [];
}

function parseJsonObject(value) {
  if (!value) return null;
  if (typeof value === "object") return value;
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return { raw: value };
    }
  }
  return { value };
}

function formatPrettyJson(value) {
  const parsed = parseJsonObject(value);
  if (parsed === null || parsed === undefined) {
    return "{}";
  }
  return JSON.stringify(parsed, null, 2);
}

function formatDualTimestamp(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  const wita = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Makassar",
    dateStyle: "medium",
    timeStyle: "medium",
  }).format(date);

  const utc = date.toISOString().replace("T", " ").slice(0, 19) + " UTC";
  return `${wita} WITA\n${utc}`;
}

async function fetchAuditLogs({ action, entity, search }) {
  const params = {};
  if (action && action !== "ALL") params.action = action;
  if (entity && entity !== "ALL") params.entity = entity;
  if (search && search.trim() !== "") params.search = search.trim();

  const candidatePaths = ["/admin/audit-logs", "/audit-logs"];

  let lastError = null;
  for (const path of candidatePaths) {
    try {
      const response = await apiClient.get(path, { params });
      return normalizeAuditLogsResponse(response?.data);
    } catch (err) {
      lastError = err;
      const httpStatus = err?.response?.status;
      if (httpStatus && httpStatus !== 404) {
        throw err;
      }
    }
  }

  throw lastError || new Error("Endpoint audit logs tidak ditemukan.");
}

export default function AdminAuditLogsPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedAction, setSelectedAction] = useState("ALL");
  const [selectedEntity, setSelectedEntity] = useState("ALL");
  const [activeLog, setActiveLog] = useState(null);

  const {
    data: logs = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["admin-audit-logs", selectedAction, selectedEntity, searchQuery],
    queryFn: () =>
      fetchAuditLogs({
        action: selectedAction,
        entity: selectedEntity,
        search: searchQuery,
      }),
  });

  const actionOptions = useMemo(() => {
    const set = new Set(["ALL"]);
    logs.forEach((log) => {
      if (log?.action) set.add(String(log.action));
    });
    return Array.from(set);
  }, [logs]);

  const entityOptions = useMemo(() => {
    const set = new Set(["ALL"]);
    logs.forEach((log) => {
      const ent = log?.entity || log?.entity_type || log?.model;
      if (ent) set.add(String(ent));
    });
    return Array.from(set);
  }, [logs]);

  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      const logAction = String(log?.action || "");
      const logEntity = String(
        log?.entity || log?.entity_type || log?.model || ""
      );

      if (selectedAction !== "ALL" && logAction !== selectedAction) {
        return false;
      }
      if (selectedEntity !== "ALL" && logEntity !== selectedEntity) {
        return false;
      }

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();

      const actorName = String(
        log?.admin?.name ||
          log?.actor?.name ||
          log?.user?.name ||
          log?.admin_name ||
          log?.actor_name ||
          ""
      ).toLowerCase();
      const reason = String(log?.reason || log?.note || "").toLowerCase();
      const ipAddress = String(
        log?.ip_address || log?.ip || log?.ipAddress || ""
      ).toLowerCase();

      return (
        actorName.includes(q) ||
        logAction.toLowerCase().includes(q) ||
        logEntity.toLowerCase().includes(q) ||
        reason.includes(q) ||
        ipAddress.includes(q)
      );
    });
  }, [logs, selectedAction, selectedEntity, searchQuery]);

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">
              Audit Log Sistem (Read-Only)
            </h1>
            <span className="rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
              READ-ONLY
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Catatan aktivitas administratif untuk pengawasan dan integritas data. Log bersifat tetap dan tidak dapat diubah atau dihapus.
          </p>
        </div>

        <button
          type="button"
          onClick={() => refetch()}
          className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50"
        >
          Muat Ulang Log
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-3">
        <div>
          <label
            htmlFor="audit-action-filter"
            className="mb-1 block text-xs font-semibold text-slate-600"
          >
            Filter Action
          </label>
          <select
            id="audit-action-filter"
            value={selectedAction}
            onChange={(e) => setSelectedAction(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
          >
            {actionOptions.map((act) => (
              <option key={act} value={act}>
                {act === "ALL" ? "Semua Action" : act}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="audit-entity-filter"
            className="mb-1 block text-xs font-semibold text-slate-600"
          >
            Filter Entity
          </label>
          <select
            id="audit-entity-filter"
            value={selectedEntity}
            onChange={(e) => setSelectedEntity(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
          >
            {entityOptions.map((ent) => (
              <option key={ent} value={ent}>
                {ent === "ALL" ? "Semua Entity" : ent}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="audit-search-input"
            className="mb-1 block text-xs font-semibold text-slate-600"
          >
            Pencarian Cepat
          </label>
          <input
            id="audit-search-input"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari admin, action, reason, atau IP..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-500 focus:outline-none"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Memuat data audit log...
          </div>
        ) : isError ? (
          <div className="p-8 text-center">
            <p className="text-sm font-medium text-rose-600">
              Gagal memuat audit log:{" "}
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
        ) : filteredLogs.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Belum ada catatan audit log yang sesuai dengan filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-4 py-3">Timestamp (WITA / UTC)</th>
                  <th className="px-4 py-3">Admin Pelaku</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Entity</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3">IP Address</th>
                  <th className="px-4 py-3 text-right">Diff JSON</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {filteredLogs.map((log, idx) => {
                  const rowKey = log?.id ?? log?.uuid ?? idx;
                  const actorName =
                    log?.admin?.name ||
                    log?.actor?.name ||
                    log?.user?.name ||
                    log?.admin_name ||
                    log?.actor_name ||
                    "System / Admin";
                  const entityName =
                    log?.entity || log?.entity_type || log?.model || "-";
                  const ipAddr =
                    log?.ip_address || log?.ip || log?.ipAddress || "-";

                  return (
                    <tr key={rowKey} className="hover:bg-slate-50">
                      <td className="whitespace-pre-line px-4 py-3 font-mono text-xs text-slate-700">
                        {formatDualTimestamp(log?.created_at || log?.timestamp)}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {actorName}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span className="inline-flex rounded-md bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-slate-800">
                          {log?.action || "-"}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-700">
                        {entityName}
                        {log?.entity_id ? ` #${log.entity_id}` : ""}
                      </td>
                      <td className="max-w-xs px-4 py-3 text-xs text-slate-700">
                        {log?.reason || log?.note || "-"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-600">
                        {ipAddr}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setActiveLog(log)}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                        >
                          Lihat Diff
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

      {activeLog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="audit-diff-modal-title"
        >
          <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <h2
                  id="audit-diff-modal-title"
                  className="text-lg font-bold text-slate-900"
                >
                  Preview Diff Perubahan — {activeLog?.action || "AUDIT"}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Entity:{" "}
                  <span className="font-mono font-semibold text-slate-700">
                    {activeLog?.entity || activeLog?.entity_type || "-"}
                    {activeLog?.entity_id ? ` #${activeLog.entity_id}` : ""}
                  </span>{" "}
                  | Pelaku:{" "}
                  <span className="font-semibold text-slate-700">
                    {activeLog?.admin?.name ||
                      activeLog?.actor?.name ||
                      activeLog?.user?.name ||
                      activeLog?.admin_name ||
                      "System / Admin"}
                  </span>
                </p>
              </div>

              <button
                type="button"
                onClick={() => setActiveLog(null)}
                className="rounded-lg px-2 py-1 text-sm font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                Tutup
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-rose-700">
                  old_values (Sebelum)
                </h3>
                <pre className="code-block-pre max-h-96 overflow-auto rounded-xl border border-slate-200 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100">
                  {formatPrettyJson(activeLog?.old_values)}
                </pre>
              </div>

              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-emerald-700">
                  new_values (Sesudah)
                </h3>
                <pre className="code-block-pre max-h-96 overflow-auto rounded-xl border border-slate-200 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100">
                  {formatPrettyJson(activeLog?.new_values)}
                </pre>
              </div>
            </div>

            <div className="mt-5 flex justify-end border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setActiveLog(null)}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Tutup Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
