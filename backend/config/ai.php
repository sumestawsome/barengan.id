<?php

return [
    /*
    |--------------------------------------------------------------------------
    | AI Driver Configuration
    |--------------------------------------------------------------------------
    | Supported drivers: "llm", "fake"
    */
    'driver' => env('AI_DRIVER', 'fake'),

    /*
    |--------------------------------------------------------------------------
    | LLM Provider & Credentials
    |--------------------------------------------------------------------------
    | Supported providers: "gemini", "openai" (OpenAI-compatible REST endpoint)
    */
    'provider' => env('AI_PROVIDER', 'gemini'),
    'api_key' => env('AI_API_KEY', ''),
    'model' => env('AI_MODEL', 'gemini-2.5-flash'),
    'base_url' => env('AI_BASE_URL', 'https://generativelanguage.googleapis.com/v1beta'),
    'timeout_seconds' => (int) env('AI_TIMEOUT_SECONDS', 15),
];
