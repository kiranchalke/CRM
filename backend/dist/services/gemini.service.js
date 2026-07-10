"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GeminiService = void 0;
const env_1 = require("../config/env");
const gemini_import_prompt_1 = require("../prompts/gemini-import.prompt");
const app_error_1 = require("../utils/app-error");
const import_validator_1 = require("../validators/import.validator");
function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
function extractJsonObject(text) {
    const trimmed = text.trim();
    if (trimmed.startsWith("{") && trimmed.endsWith("}"))
        return trimmed;
    const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fencedMatch?.[1])
        return extractJsonObject(fencedMatch[1]);
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) {
        return trimmed.slice(start, end + 1);
    }
    throw new Error("Gemini did not return a JSON object");
}
function parseGeminiText(text) {
    const jsonText = extractJsonObject(text);
    const parsed = JSON.parse(jsonText);
    const validated = import_validator_1.aiBatchResponseSchema.safeParse(parsed);
    if (!validated.success) {
        throw new Error("Gemini JSON did not match the expected import schema");
    }
    return validated.data;
}
function trimProviderError(text) {
    const trimmed = text.trim();
    return trimmed.length > 800 ? `${trimmed.slice(0, 800)}...` : trimmed;
}
class GeminiService {
    async mapBatch(rows) {
        if (!env_1.env.GEMINI_API_KEY) {
            throw new app_error_1.AppError(503, "Gemini API key is not configured. Set GEMINI_API_KEY and restart the backend.", "GEMINI_NOT_CONFIGURED");
        }
        let lastError;
        for (let attempt = 0; attempt <= env_1.env.AI_MAX_RETRIES; attempt += 1) {
            try {
                return await this.requestBatch(rows);
            }
            catch (error) {
                lastError = error;
                if (attempt < env_1.env.AI_MAX_RETRIES) {
                    await sleep(500 * 2 ** attempt);
                }
            }
        }
        throw lastError instanceof Error
            ? lastError
            : new Error("Gemini batch mapping failed");
    }
    async requestBatch(rows) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), env_1.env.AI_TIMEOUT_MS);
        try {
            const model = encodeURIComponent(env_1.env.GEMINI_MODEL);
            const key = encodeURIComponent(env_1.env.GEMINI_API_KEY ?? "");
            const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    contents: [
                        {
                            role: "user",
                            parts: [{ text: (0, gemini_import_prompt_1.buildGeminiImportPrompt)(rows) }],
                        },
                    ],
                    generationConfig: {
                        temperature: 0.1,
                        responseMimeType: "application/json",
                    },
                }),
                signal: controller.signal,
            });
            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`Gemini request failed with ${response.status}: ${trimProviderError(errorText)}`);
            }
            const data = (await response.json());
            const text = data.candidates?.[0]?.content?.parts
                ?.map((part) => part.text ?? "")
                .join("\n")
                .trim() ?? "";
            if (!text) {
                throw new Error("Gemini returned an empty response");
            }
            return parseGeminiText(text);
        }
        catch (error) {
            if (error instanceof Error && error.name === "AbortError") {
                throw new Error("Gemini request timed out");
            }
            throw error;
        }
        finally {
            clearTimeout(timeout);
        }
    }
}
exports.GeminiService = GeminiService;
