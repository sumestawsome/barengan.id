<?php

namespace App\Services\Ai;

use App\Contracts\AiClient;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class LlmAiClient implements AiClient
{
    public function complete(string $systemPrompt, string $userPrompt, array $options = []): string
    {
        $apiKey = trim((string) config('ai.api_key', ''));
        if ($apiKey === '') {
            throw new RuntimeException('AI_API_KEY belum dikonfigurasi pada backend/.env.');
        }

        $provider = strtolower(trim((string) config('ai.provider', 'gemini')));
        $model = trim((string) ($options['model'] ?? config('ai.model', 'gemini-2.5-flash')));
        $baseUrl = rtrim((string) config('ai.base_url', 'https://generativelanguage.googleapis.com/v1beta'), '/');
        $timeout = max(1, (int) ($options['timeout_seconds'] ?? config('ai.timeout_seconds', 15)));

        try {
            if ($provider === 'gemini') {
                return $this->completeWithGemini($baseUrl, $model, $apiKey, $timeout, $systemPrompt, $userPrompt, $options);
            }

            return $this->completeWithOpenAiCompatible($baseUrl, $model, $apiKey, $timeout, $systemPrompt, $userPrompt, $options);
        } catch (ConnectionException $e) {
            throw new RuntimeException('Koneksi ke server LLM gagal atau timeout: '.$this->sanitizeMessage($e->getMessage(), $apiKey), 0, $e);
        }
    }

    private function completeWithGemini(
        string $baseUrl,
        string $model,
        string $apiKey,
        int $timeout,
        string $systemPrompt,
        string $userPrompt,
        array $options
    ): string {
        $payload = [
            'system_instruction' => [
                'parts' => [
                    ['text' => $systemPrompt],
                ],
            ],
            'contents' => [
                [
                    'role' => 'user',
                    'parts' => [
                        ['text' => $userPrompt],
                    ],
                ],
            ],
        ];

        if (! empty($options['json'])) {
            $payload['generationConfig']['responseMimeType'] = 'application/json';
        }
        if (isset($options['temperature'])) {
            $payload['generationConfig']['temperature'] = (float) $options['temperature'];
        }

        $response = Http::timeout($timeout)
            ->acceptJson()
            ->withHeaders(['x-goog-api-key' => $apiKey])
            ->post("{$baseUrl}/models/{$model}:generateContent", $payload);

        $this->assertSuccessfulResponse($response, 'Gemini', $apiKey);

        $text = data_get($response->json(), 'candidates.0.content.parts.0.text');
        if (! is_string($text) || trim($text) === '') {
            throw new RuntimeException('Respons dari Gemini tidak mengandung teks output.');
        }

        return trim($text);
    }

    private function completeWithOpenAiCompatible(
        string $baseUrl,
        string $model,
        string $apiKey,
        int $timeout,
        string $systemPrompt,
        string $userPrompt,
        array $options
    ): string {
        $payload = [
            'model' => $model,
            'messages' => [
                ['role' => 'system', 'content' => $systemPrompt],
                ['role' => 'user', 'content' => $userPrompt],
            ],
        ];

        if (! empty($options['json'])) {
            $payload['response_format'] = ['type' => 'json_object'];
        }
        if (isset($options['temperature'])) {
            $payload['temperature'] = (float) $options['temperature'];
        }

        $response = Http::timeout($timeout)
            ->acceptJson()
            ->withToken($apiKey)
            ->post("{$baseUrl}/chat/completions", $payload);

        $this->assertSuccessfulResponse($response, 'LLM', $apiKey);

        $text = data_get($response->json(), 'choices.0.message.content');
        if (! is_string($text) || trim($text) === '') {
            throw new RuntimeException('Respons dari provider LLM tidak mengandung teks output.');
        }

        return trim($text);
    }

    private function assertSuccessfulResponse(Response $response, string $providerLabel, string $apiKey): void
    {
        if (! $response->failed()) {
            return;
        }

        $apiMessage = (string) (data_get($response->json(), 'error.message') ?? $response->reason());
        $safeMessage = $this->sanitizeMessage($apiMessage, $apiKey);

        throw new RuntimeException(
            sprintf('Permintaan ke %s gagal (HTTP %d): %s', $providerLabel, $response->status(), $safeMessage)
        );
    }

    private function sanitizeMessage(string $message, string $apiKey): string
    {
        if ($apiKey === '') {
            return $message;
        }

        return str_replace($apiKey, '[REDACTED]', $message);
    }
}
