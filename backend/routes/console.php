<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

/**
 * [SHARED-LOCKED] Jadwal Otomasi Cron 1 Menit Barengan.id
 * Implementasi ke-7 command dilakukan oleh BE-2 pada app/Console/Commands/.
 * Uncomment baris di bawah setelah command dibuat oleh BE-2:
 *
 * Schedule::command('barengan:expire-payment-holds')->everyMinute()->withoutOverlapping();
 * Schedule::command('barengan:expire-revisions')->everyMinute()->withoutOverlapping();
 * Schedule::command('barengan:evaluate-group-expiry')->everyMinute()->withoutOverlapping();
 * Schedule::command('barengan:evaluate-closing-grace')->everyMinute()->withoutOverlapping();
 * Schedule::command('barengan:process-refunds')->everyMinute()->withoutOverlapping();
 * Schedule::command('barengan:enforce-credential-sla')->everyMinute()->withoutOverlapping();
 * Schedule::command('barengan:process-subscription-lifecycle')->everyMinute()->withoutOverlapping();
 */
