<?php

use App\Providers\AppServiceProvider;
use App\Providers\MasterServiceProvider;

return [
    AppServiceProvider::class,
    MasterServiceProvider::class,
    App\Providers\AppServiceProvider::class,
    App\Providers\TransactionServiceProvider::class,
];
