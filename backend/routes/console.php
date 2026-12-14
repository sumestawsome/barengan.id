<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');



 Schedule::command('barengan:expire-payment-holds')->everyMinute()->withoutOverlapping();
 Schedule::command('barengan:expire-revisions')->everyMinute()->withoutOverlapping();
 Schedule::command('barengan:evaluate-group-expiry')->everyMinute()->withoutOverlapping();
 Schedule::command('barengan:evaluate-closing-grace')->everyMinute()->withoutOverlapping();
 Schedule::command('barengan:process-refunds')->everyMinute()->withoutOverlapping();
 Schedule::command('barengan:enforce-credential-sla')->everyMinute()->withoutOverlapping();
 Schedule::command('barengan:process-subscription-lifecycle')->everyMinute()->withoutOverlapping();
 
