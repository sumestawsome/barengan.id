<?php

namespace App\Enums;

enum GroupStatus: string
{
    case DRAFT = 'DRAFT';
    case OPEN = 'OPEN';
    case CLOSING = 'CLOSING';
    case WAITING_CREDENTIALS = 'WAITING_CREDENTIALS';
    case ACTIVE = 'ACTIVE';
    case COMPLETED = 'COMPLETED';
    case EXPIRED = 'EXPIRED';
    case CANCELLED = 'CANCELLED';
}
