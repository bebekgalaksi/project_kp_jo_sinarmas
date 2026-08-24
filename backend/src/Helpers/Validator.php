<?php

declare(strict_types=1);

namespace App\Helpers;

/**
 * Validator - Input validation helper.
 *
 * Provides a simple fluent-style validation for request body fields.
 *
 * Usage:
 *
 *   $errors = Validator::make($request->all(), [
 *       'nama_lengkap' => 'required|string|max:150',
 *       'email'        => 'nullable|email|max:150',
 *       'password'     => 'required|string|min:3',
 *   ]);
 *
 *   if (!empty($errors)) {
 *       Response::validationError($errors);
 *   }
 */
class Validator
{
    /**
     * Validate $data against a set of $rules.
     *
     * @param array $data   Input data (e.g. $request->all())
     * @param array $rules  Field => pipe-separated rule string
     * @return array        Associative array of field => error message (empty = valid)
     */
    public static function make(array $data, array $rules): array
    {
        $errors = [];

        foreach ($rules as $field => $ruleString) {
            $fieldRules = explode('|', $ruleString);
            $value      = $data[$field] ?? null;
            $isNullable = in_array('nullable', $fieldRules, true);

            foreach ($fieldRules as $rule) {
                // Skip nullable and already-errored fields
                if ($rule === 'nullable' || isset($errors[$field])) {
                    continue;
                }

                // If nullable and value is null/empty, skip other validations
                if ($isNullable && ($value === null || $value === '')) {
                    break;
                }

                $error = self::applyRule($field, $value, $rule, $data);
                if ($error !== null) {
                    $errors[$field] = $error;
                    break;
                }
            }
        }

        return $errors;
    }

    // -------------------------------------------------------------------------
    // Private rule application
    // -------------------------------------------------------------------------

    private static function applyRule(string $field, mixed $value, string $rule, array $data): ?string
    {
        // Rules with parameters: max:150, min:3, in:a,b,c
        if (str_contains($rule, ':')) {
            [$ruleName, $param] = explode(':', $rule, 2);
        } else {
            $ruleName = $rule;
            $param    = null;
        }

        return match ($ruleName) {
            'required' => self::validateRequired($field, $value),
            'string'   => self::validateString($field, $value),
            'integer'  => self::validateInteger($field, $value),
            'numeric'  => self::validateNumeric($field, $value),
            'boolean'  => self::validateBoolean($field, $value),
            'email'    => self::validateEmail($field, $value),
            'min'      => self::validateMin($field, $value, (int) $param),
            'max'      => self::validateMax($field, $value, (int) $param),
            'in'       => self::validateIn($field, $value, explode(',', $param ?? '')),
            'date'     => self::validateDate($field, $value),
            'nullable' => null, // handled above
            default    => null, // unknown rule: skip
        };
    }

    private static function validateRequired(string $field, mixed $value): ?string
    {
        if ($value === null || $value === '') {
            return "The {$field} field is required.";
        }
        return null;
    }

    private static function validateString(string $field, mixed $value): ?string
    {
        if ($value !== null && !is_string($value)) {
            return "The {$field} field must be a string.";
        }
        return null;
    }

    private static function validateInteger(string $field, mixed $value): ?string
    {
        if ($value !== null && !filter_var($value, FILTER_VALIDATE_INT)) {
            return "The {$field} field must be an integer.";
        }
        return null;
    }

    private static function validateNumeric(string $field, mixed $value): ?string
    {
        if ($value !== null && !is_numeric($value)) {
            return "The {$field} field must be numeric.";
        }
        return null;
    }

    private static function validateBoolean(string $field, mixed $value): ?string
    {
        if ($value !== null && !in_array($value, [true, false, 1, 0, '1', '0', 'true', 'false'], true)) {
            return "The {$field} field must be a boolean.";
        }
        return null;
    }

    private static function validateEmail(string $field, mixed $value): ?string
    {
        if ($value !== null && !filter_var($value, FILTER_VALIDATE_EMAIL)) {
            return "The {$field} field must be a valid email address.";
        }
        return null;
    }

    private static function validateMin(string $field, mixed $value, int $min): ?string
    {
        if ($value === null) {
            return null;
        }
        if (is_string($value) && mb_strlen($value) < $min) {
            return "The {$field} field must be at least {$min} characters.";
        }
        if (is_numeric($value) && (float) $value < $min) {
            return "The {$field} field must be at least {$min}.";
        }
        return null;
    }

    private static function validateMax(string $field, mixed $value, int $max): ?string
    {
        if ($value === null) {
            return null;
        }
        if (is_string($value) && mb_strlen($value) > $max) {
            return "The {$field} field must not exceed {$max} characters.";
        }
        if (is_numeric($value) && (float) $value > $max) {
            return "The {$field} field must not exceed {$max}.";
        }
        return null;
    }

    private static function validateIn(string $field, mixed $value, array $allowed): ?string
    {
        if ($value !== null && !in_array((string) $value, $allowed, true)) {
            $list = implode(', ', $allowed);
            return "The {$field} field must be one of: {$list}.";
        }
        return null;
    }

    private static function validateDate(string $field, mixed $value): ?string
    {
        if ($value !== null) {
            $d = \DateTime::createFromFormat('Y-m-d', (string) $value);
            if (!$d || $d->format('Y-m-d') !== $value) {
                return "The {$field} field must be a valid date (YYYY-MM-DD).";
            }
        }
        return null;
    }
}
