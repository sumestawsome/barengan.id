<?php

namespace App\Http\Requests\Auth;

use Illuminate\Foundation\Http\FormRequest;

class RegisterRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('phone')) {
            $trimmedPhone = trim((string) $this->input('phone'));
            $this->merge([
                'phone' => $trimmedPhone === '' ? null : preg_replace('/\s+/', '', $trimmedPhone),
            ]);
        }
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
            'phone' => ['nullable', 'string', 'max:25', 'regex:/^[0-9+\-()]{8,25}$/'],
            'password' => ['required', 'string', 'min:8'],
        ];
    }

    /**
     * Pesan validasi kustom untuk pendaftaran akun.
     *
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'phone.regex' => 'Format nomor WhatsApp harus berisi 8–25 digit angka yang valid.',
        ];
    }
}