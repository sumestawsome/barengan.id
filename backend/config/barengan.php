<?php

$demoMode = filter_var(env('BARENGAN_DEMO_MODE', false), FILTER_VALIDATE_BOOLEAN);

return [
    'demo_mode' => $demoMode,

    // Parameter waktu baku (disimpan dan dihitung dalam UTC)
    'hold_minutes' => (float) env('BARENGAN_HOLD_MINUTES', $demoMode ? 2 : 30),
    'group_open_hours' => (float) env('BARENGAN_GROUP_OPEN_HOURS', $demoMode ? 0.08 : 72),
    'revision_hours' => (float) env('BARENGAN_REVISION_HOURS', $demoMode ? 0.03 : 2),
    'max_rejections' => (int) env('BARENGAN_MAX_REJECTIONS', 3),
    'closing_grace_hours' => (float) env('BARENGAN_CLOSING_GRACE_HOURS', $demoMode ? 0.03 : 12),
    'credential_sla_target_hours' => (float) env('BARENGAN_CREDENTIAL_SLA_TARGET_HOURS', $demoMode ? 0.03 : 24),
    'credential_sla_hard_hours' => (float) env('BARENGAN_CREDENTIAL_SLA_HARD_HOURS', $demoMode ? 0.07 : 48),
];
