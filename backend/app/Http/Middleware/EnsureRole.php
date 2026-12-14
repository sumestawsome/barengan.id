<?php

namespace App\Http\Middleware;

use App\Support\ApiResponse;
use BackedEnum;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureRole
{
    /**
     * Handle an incoming request.
     */
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        if (! $user) {
            return ApiResponse::error('Unauthenticated. Silakan login kembali.', 401);
        }

        $userRole = $user->role instanceof BackedEnum
            ? (string) $user->role->value
            : (string) $user->role;

        if (! in_array($userRole, $roles, true)) {
            return ApiResponse::error(
                'Forbidden. Anda tidak memiliki hak akses untuk fitur ini.',
                403,
                ['code' => 'ROLE_FORBIDDEN']
            );
        }

        return $next($request);
    }
}
