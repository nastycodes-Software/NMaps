<?php

declare(strict_types=1);

namespace NMaps;

use WordPress\AiClient\AiClient;
use WordPress\AiClient\Providers\Http\DTO\RequestOptions;
use WordPress\AiClient\Providers\Models\DTO\ModelConfig;

/**
 * Asks a language model through the AI client of WordPress 7.0 and later. Providers and
 * their keys belong to WordPress (Settings > Connectors); this plugin never sees them.
 */
final class Ai
{
    /** Seconds. A model on one's own computer has to be loaded first. */
    private const TIMEOUT = 180;

    /** Whether the interface offers AI. Cheap: whether a provider answers shows on the first question. */
    public static function available(): bool
    {
        return function_exists('wp_ai_client_prompt') && function_exists('wp_supports_ai') && wp_supports_ai();
    }

    /**
     * What the model answers, in the form of `$schema`.
     *
     * @param array<string, mixed> $schema
     * @return array<string, mixed>|\WP_Error
     */
    public static function answer(string $instructions, string $prompt, array $schema): array|\WP_Error
    {
        if (!self::available()) {
            return new \WP_Error('nmaps_ai_unavailable', __('AI needs WordPress 7.0 or later and must not be switched off there.', 'nmaps'), ['status' => 501]);
        }

        $builder = self::prompt($instructions, $prompt)->as_json_response($schema);

        // Not every model can promise JSON.
        if (!$builder->is_supported_for_text_generation()) {
            $builder = self::prompt($instructions . "\nAnswer only with JSON that follows this schema: " . wp_json_encode($schema), $prompt);
        }

        if (!$builder->is_supported_for_text_generation()) {
            return new \WP_Error('nmaps_ai_unconnected', __('No AI model answers. Connect a provider under Settings > Connectors.', 'nmaps'), ['status' => 503]);
        }

        // A small model sometimes loses its thread and never closes its JSON. The second try nearly always works.
        for ($try = 1; ; $try++) {
            $text = $builder->generate_text();

            if (is_wp_error($text)) {
                /* translators: %s: what the AI provider answered */
                return new \WP_Error('nmaps_ai_failed', sprintf(__('The AI did not answer: %s', 'nmaps'), $text->get_error_message()), ['status' => 502]);
            }

            $answer = self::read($text, $schema);

            if ($try === 2 || !is_wp_error($answer)) {
                return $answer;
            }
        }
    }

    /**
     * A model may answer anything, so only what fits the schema gets through.
     *
     * @param array<string, mixed> $schema
     * @return array<string, mixed>|\WP_Error
     */
    public static function read(string $text, array $schema): array|\WP_Error
    {
        // Some wrap their JSON in a code block or a sentence.
        $data = preg_match('/\{.*\}/s', $text, $json) ? json_decode($json[0], true) : null;

        if (!is_array($data) || is_wp_error(rest_validate_value_from_schema($data, $schema))) {
            return new \WP_Error('nmaps_ai_unreadable', __('The answer of the AI could not be read. Try again.', 'nmaps'), ['status' => 502]);
        }

        return rest_sanitize_value_from_schema($data, $schema);
    }

    private static function prompt(string $instructions, string $prompt): \WP_AI_Client_Prompt_Builder
    {
        $builder = wp_ai_client_prompt($prompt)
            ->using_system_instruction($instructions)
            ->using_request_options(RequestOptions::fromArray([RequestOptions::KEY_TIMEOUT => (float) self::TIMEOUT]));
        $registry = AiClient::defaultRegistry();

        // One's own computer comes first: nothing leaves it.
        if ($registry->hasProvider('ollama') && $registry->isProviderConfigured('ollama')) {
            $builder = $builder
                ->using_provider('ollama')
                ->using_model_preference(['ollama', 'qwen3:8b'])
                // Thinking takes minutes and does not fit in the small context of Ollama.
                // The limit ends an answer that lost its thread, before it fills the memory for a minute.
                ->using_model_config(ModelConfig::fromArray([ModelConfig::KEY_TEMPERATURE => 0.4, ModelConfig::KEY_MAX_TOKENS => 2000, ModelConfig::KEY_CUSTOM_OPTIONS => ['reasoning_effort' => 'none', 'ollama.request_timeout' => self::TIMEOUT]]));
        }

        // For example to choose another provider or model.
        $filtered = apply_filters('nmaps_ai_prompt', $builder);

        return $filtered instanceof \WP_AI_Client_Prompt_Builder ? $filtered : $builder;
    }
}
