<?php

namespace App\Services\Stubs;

use App\Contracts\AiClient;

class StubAiClient implements AiClient
{
    public function complete(string $systemPrompt, string $userPrompt, array $options = []): string
    {
        return json_encode([
            'stub' => true,
            'message' => 'AI Client stub aktif. Akan digantikan oleh LlmAiClient / FakeAiClient di fase akhir.',
        ], JSON_THROW_ON_ERROR);
    }
}
