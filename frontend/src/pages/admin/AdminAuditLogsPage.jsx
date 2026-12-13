import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Badge,
  Button,
  Card,
  CardBody,
  EmptyState,
  FormField,
  Heading,
  Input,
  Modal,
  Pagination,
  Select,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Text,
} from '@/components/ui';
import DynamicSeo from '@/components/common/DynamicSeo';
import apiClient from '@/lib/apiClient';

function extractAuditLogsPayload(raw) {
  const data = raw?.data;
  const items = Array.isArray(data)
    ? data
    : Array.isArray(data?.data)
      ? data.data
      : Array.isArray(raw?.items)
        ? raw.items
        : [];

  const metaSource = raw?.meta || data?.meta || {};
  return {
    items,
    meta: {
      current_page: Number(metaSource.current_page || 1),
      last_page: Number(metaSource.last_page || 1),
      per_page: Number(metaSource.per_page || 20),
      total: Number(metaSource.total ?? items.length),
    },
  };
}

function parseJsonObject(value) {
  if (!value) return null;
  if (typeof value === 'object') return value;
  if (typeof value === 'string') {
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
    return '{}';
  }
  return JSON.stringify(parsed, null, 2);
}

function formatDualTimestamp(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  const wita = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Makassar',
    dateStyle: 'medium',
    timeStyle: 'medium',
  }).format(date);

  const utc = date.toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
  return `${wita} WITA\n${utc}`;
}

async function fetchAuditLogs({ action, page }) {
  const params = { page };
  if (action && action !== 'ALL') {
    params.action = action;
  }

  const response = await apiClient.get('/admin/audit-logs', { params });
  return extractAuditLogsPayload(response?.data);
}

export default function AdminAuditLogsPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAction, setSelectedAction] = useState('ALL');
  const [selectedEntity, setSelectedEntity] = useState('ALL');
  const [page, setPage] = useState(1);
  const [activeLog, setActiveLog] = useState(null);

  const {
    data: auditResult,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin-audit-logs', selectedAction, page],
    queryFn: () => fetchAuditLogs({ action: selectedAction, page }),
  });

  const logs = useMemo(() => auditResult?.items ?? [], [auditResult]);

  const meta = auditResult?.meta ?? {
    current_page: page,
    last_page: 1,
    per_page: 20,
    total: logs.length,
  };

  const actionOptions = useMemo(() => {
    const set = new Set(['ALL']);
    if (selectedAction !== 'ALL') set.add(selectedAction);
    logs.forEach((log) => {
      if (log?.action) set.add(String(log.action));
    });
    return Array.from(set).map((act) => ({
      value: act,
      label: act === 'ALL' ? 'Semua Action' : act,
    }));
  }, [logs, selectedAction]);

  const entityOptions = useMemo(() => {
    const set = new Set(['ALL']);
    logs.forEach((log) => {
      const ent = log?.entity || log?.entity_type || log?.model;
      if (ent) set.add(String(ent));
    });
    return Array.from(set).map((ent) => ({
      value: ent,
      label: ent === 'ALL' ? 'Semua Entity' : ent,
    }));
  }, [logs]);

  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      const logAction = String(log?.action || '');
      const logEntity = String(
        log?.entity || log?.entity_type || log?.model || ''
      );

      if (selectedEntity !== 'ALL' && logEntity !== selectedEntity) {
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
          ''
      ).toLowerCase();
      const reason = String(log?.reason || log?.note || '').toLowerCase();
      const ipAddress = String(
        log?.ip_address || log?.ip || log?.ipAddress || ''
      ).toLowerCase();

      return (
        actorName.includes(q) ||
        logAction.toLowerCase().includes(q) ||
        logEntity.toLowerCase().includes(q) ||
        reason.includes(q) ||
        ipAddress.includes(q)
      );
    });
  }, [logs, selectedEntity, searchQuery]);

  return (
    <div className="space-y-6">
      <DynamicSeo title="Audit Log Sistem — Admin" noindex />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Heading as="h1" className="text-xl sm:text-2xl">
              Audit Log Sistem (Read-Only)
            </Heading>
            <Badge variant="neutral">READ-ONLY</Badge>
          </div>
          <Text className="mt-1 text-sm text-slate-600">
            Catatan aktivitas administratif untuk pengawasan dan integritas data. Total{' '}
            <span className="font-semibold tabular-nums">{meta.total}</span> log tercatat
            (tidak dapat diubah atau dihapus).
          </Text>
        </div>

        <Button
          type="button"
          variant="outline"
          className="w-full sm:w-auto"
          onClick={() => refetch()}
        >
          Muat Ulang Log
        </Button>
      </div>

      <Card className="shadow-none">
        <CardBody className="space-y-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <FormField label="Filter Action" htmlFor="audit-action-filter">
              <Select
                id="audit-action-filter"
                value={selectedAction}
                options={actionOptions}
                onChange={(e) => {
                  setSelectedAction(e.target.value);
                  setPage(1);
                }}
              />
            </FormField>

            <FormField label="Filter Entity" htmlFor="audit-entity-filter">
              <Select
                id="audit-entity-filter"
                value={selectedEntity}
                options={entityOptions}
                onChange={(e) => setSelectedEntity(e.target.value)}
              />
            </FormField>

            <FormField label="Pencarian Cepat" htmlFor="audit-search-input">
              <Input
                id="audit-search-input"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari admin, action, reason, atau IP..."
              />
            </FormField>
          </div>

          {isLoading ? (
            <div className="space-y-3 pt-2">
              <Skeleton className="h-12 w-full rounded-xl" />
              <Skeleton className="h-12 w-full rounded-xl" />
              <Skeleton className="h-12 w-full rounded-xl" />
            </div>
          ) : isError ? (
            <EmptyState
              title="Gagal memuat audit log"
              description={
                error?.response?.data?.message ||
                error?.message ||
                'Terjadi kendala saat mengambil audit log sistem.'
              }
              action={
                <Button type="button" onClick={() => refetch()}>
                  Coba Lagi
                </Button>
              }
            />
          ) : filteredLogs.length === 0 ? (
            <EmptyState
              title="Belum ada catatan audit log"
              description="Belum ada catatan audit log yang sesuai dengan filter pada halaman ini."
            />
          ) : (
            <div className="space-y-4">
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeader>Timestamp (WITA / UTC)</TableHeader>
                    <TableHeader>Admin Pelaku</TableHeader>
                    <TableHeader>Action</TableHeader>
                    <TableHeader>Entity</TableHeader>
                    <TableHeader>Reason</TableHeader>
                    <TableHeader>IP Address</TableHeader>
                    <TableHeader className="text-right">Diff JSON</TableHeader>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filteredLogs.map((log, idx) => {
                    const rowKey = log?.id ?? log?.uuid ?? idx;
                    const actorName =
                      log?.admin?.name ||
                      log?.actor?.name ||
                      log?.user?.name ||
                      log?.admin_name ||
                      log?.actor_name ||
                      'System / Admin';
                    const entityName =
                      log?.entity || log?.entity_type || log?.model || '-';
                    const ipAddr =
                      log?.ip_address || log?.ip || log?.ipAddress || '-';

                    return (
                      <TableRow key={rowKey}>
                        <TableCell className="whitespace-pre-line font-mono text-xs tabular-nums text-slate-700">
                          {formatDualTimestamp(log?.created_at || log?.timestamp)}
                        </TableCell>
                        <TableCell className="font-medium text-slate-900">
                          {actorName}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <Badge variant="primary" className="font-mono">
                            {log?.action || '-'}
                          </Badge>
                        </TableCell>
                        <TableCell className="whitespace-nowrap font-mono text-xs text-slate-700">
                          {entityName}
                          {log?.entity_id ? ` #${log.entity_id}` : ''}
                        </TableCell>
                        <TableCell className="max-w-xs text-xs text-slate-700">
                          {log?.reason || log?.note || '-'}
                        </TableCell>
                        <TableCell className="whitespace-nowrap font-mono text-xs tabular-nums text-slate-600">
                          {ipAddr}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-right">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setActiveLog(log)}
                          >
                            Lihat Diff
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>

              {meta.last_page > 1 && (
                <div className="flex flex-col items-center justify-between gap-2 pt-2 sm:flex-row">
                  <Text className="text-xs text-slate-500 tabular-nums">
                    Halaman {meta.current_page} dari {meta.last_page} (Total{' '}
                    {meta.total} log)
                  </Text>
                  <Pagination
                    currentPage={meta.current_page}
                    totalPages={meta.last_page}
                    onPageChange={(nextPage) => setPage(nextPage)}
                  />
                </div>
              )}
            </div>
          )}
        </CardBody>
      </Card>

      <Modal
        isOpen={Boolean(activeLog)}
        onClose={() => setActiveLog(null)}
        title={`Preview Diff Perubahan — ${activeLog?.action || 'AUDIT'}`}
        size="lg"
        className="max-w-4xl shadow-none"
        footer={
          <Button type="button" variant="primary" onClick={() => setActiveLog(null)}>
            Tutup Preview
          </Button>
        }
      >
        {activeLog ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
              Entity:{' '}
              <span className="font-mono font-semibold text-slate-800">
                {activeLog?.entity || activeLog?.entity_type || '-'}
                {activeLog?.entity_id ? ` #${activeLog.entity_id}` : ''}
              </span>{' '}
              | Pelaku:{' '}
              <span className="font-semibold text-slate-800">
                {activeLog?.admin?.name ||
                  activeLog?.actor?.name ||
                  activeLog?.user?.name ||
                  activeLog?.admin_name ||
                  'System / Admin'}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-rose-700">
                  old_values (Sebelum)
                </p>
                <pre className="code-block-pre max-h-96 overflow-auto rounded-xl border border-slate-200 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100">
                  {formatPrettyJson(activeLog?.old_values)}
                </pre>
              </div>

              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-emerald-700">
                  new_values (Sesudah)
                </p>
                <pre className="code-block-pre max-h-96 overflow-auto rounded-xl border border-slate-200 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100">
                  {formatPrettyJson(activeLog?.new_values)}
                </pre>
              </div>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
