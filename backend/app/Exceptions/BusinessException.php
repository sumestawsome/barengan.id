<?php

namespace App\Exceptions;

use RuntimeException;

class BusinessException extends RuntimeException
{
    public function __construct(
        string $message,
        protected int $statusCode = 422,
        protected ?string $errorCode = null,
        protected mixed $errors = null
    ) {
        parent::__construct($message, $statusCode);
    }

    public function getStatusCode(): int
    {
        return $this->statusCode;
    }

    public function getErrorCode(): ?string
    {
        return $this->errorCode;
    }

    public function getErrors(): mixed
    {
        if ($this->errors !== null) {
            return $this->errors;
        }

        if ($this->errorCode !== null) {
            return ['code' => $this->errorCode];
        }

        return null;
    }
}
