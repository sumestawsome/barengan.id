<?php

namespace App\Enums;

enum AccessType: string
{
    case INVITE = 'INVITE';
    case SHARED_LOGIN = 'SHARED_LOGIN';
}
