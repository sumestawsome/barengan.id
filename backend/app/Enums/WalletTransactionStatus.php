<?php

namespace App\Enums;

enum WalletTransactionStatus: string
{
    case PENDING = 'PENDING';
    case POSTED = 'POSTED';
    case REJECTED = 'REJECTED';
}
