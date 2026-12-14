<?php

namespace App\Services\Stubs;

use App\Contracts\AuditLogger;

class StubAuditLogger implements AuditLogger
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
        // Stub sementara Fase 0. Diimplementasikan penuh oleh BE-1 (DatabaseAuditLogger).
    }
}
