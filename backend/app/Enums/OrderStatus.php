<?php

namespace App\Enums;

enum OrderStatus: string
{
    case AWAITING_PAYMENT = 'AWAITING_PAYMENT';
    case PENDING_VERIFICATION = 'PENDING_VERIFICATION';
    case REVISION_REQUIRED = 'REVISION_REQUIRED';
    case PAID = 'PAID';
    case ACTIVE = 'ACTIVE';
    case COMPLETED = 'COMPLETED';
    case CANCELLED = 'CANCELLED';
    case REFUNDED = 'REFUNDED';
}
