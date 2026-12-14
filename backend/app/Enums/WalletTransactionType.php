<?php

namespace App\Enums;

enum WalletTransactionType: string
{
    case TOPUP = 'TOPUP';
    case CHECKOUT_DEBIT = 'CHECKOUT_DEBIT';
    case REFUND = 'REFUND';
    case PAYMENT_CREDIT = 'PAYMENT_CREDIT';
    case ADJUSTMENT = 'ADJUSTMENT';
}
