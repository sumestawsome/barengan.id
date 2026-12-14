<?php

namespace App\Contracts;

interface AuditLogger
{
    public function log(
        ?int $adminId,
        string $action,
        string $entityType,
        int|string $entityId,
        ?array $old = null,
        ?array $new = null,
        ?string $reason = null
    ): void;
}
