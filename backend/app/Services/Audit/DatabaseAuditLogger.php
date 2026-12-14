<?php

namespace App\Services\Audit;

use App\Contracts\AuditLogger;
use App\Models\AuditLog;

class DatabaseAuditLogger implements AuditLogger
{
    public function log(
        ?int $adminId,
        string $action,
        string $entityType,
        int|string $entityId,
        ?array $old = null,
        ?array $new = null,
        ?string $reason = null
    ): void {
        AuditLog::create([
            'user_id' => $adminId,
            'action' => $action,
            'entity_type' => $entityType,
            'entity_id' => (string) $entityId,
            'old_values' => $old,
            'new_values' => $new,
            'reason' => $reason,
            'ip_address' => request()?->ip(),
        ]);
    }
}