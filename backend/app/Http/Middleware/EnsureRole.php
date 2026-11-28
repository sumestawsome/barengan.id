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
     *
     * @param  \Closure(\Illuminate\Http\Request): (\Symfony\Component\HttpFoundation\Response)  $next
     */
    public function handle(Request $request, Closure $next, string $role): Response
    {
        $user = $request->user();
        $userRole = $user?->role instanceof BackedEnum
            ? $user->role->value
            : $user?->role;

        if (! $user || $userRole !== $role) {
            return ApiResponse::error('Forbidden. Anda tidak memiliki akses ke resource ini.', 403);
        }

        return $next($request);
    }
}