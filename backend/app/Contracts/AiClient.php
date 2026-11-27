<?php

namespace App\Contracts;

interface AiClient
{
    public function complete(string $systemPrompt, string $userPrompt, array $options = []): string;
}
