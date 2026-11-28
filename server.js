
/**
 * Jarvis AI Backend
 * Requires Node.js 18+
 * Gemini API key is stored securely in .env
 */

require('dotenv').config();

const express = require('express');
const path = require('path');

const app = express();

const PORT = process.env.PORT || 3000;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const DEFAULT_MODEL = process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite';

app.use(express.json({ limit: '1mb' }));

// Serve frontend files
app.use(express.static(__dirname));

// Check server and API key configuration
app.get('/api/status', (req, res) => {
    res.json({
        configured: Boolean(GEMINI_API_KEY)
    });
});

// Gemini chatbot API
app.post('/api/chat', async (req, res) => {
    try {
        if (!GEMINI_API_KEY) {
            return res.status(503).json({
                error: 'Gemini API key is missing. Please configure it in your .env file.'
            });
        }

        const {
            contents,
            model,
            temperature,
            systemInstruction
        } = req.body || {};

        if (!Array.isArray(contents) || contents.length === 0) {
            return res.status(400).json({
                error: 'Conversation contents are required.'
            });
        }

        const selectedModel =
            typeof model === 'string' &&
                /^[a-zA-Z0-9._-]+$/.test(model)
                ? model
                : DEFAULT_MODEL;

        const requestBody = {
            contents,
            generationConfig: {
                temperature: Number.isFinite(Number(temperature))
                    ? Math.min(2, Math.max(0, Number(temperature)))
                    : 0.7
            }
        };

        if (
            typeof systemInstruction === 'string' &&
            systemInstruction.trim()
        ) {
            requestBody.systemInstruction = {
                parts: [{ text: systemInstruction.trim() }]
            };
        }

        const googleResponse = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${selectedModel}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`,
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(requestBody)
            }
        );

        const data = await googleResponse.json();

        if (!googleResponse.ok) {
            console.error('Gemini API error:', data?.error?.message);

            if (
                googleResponse.status === 401 ||
                googleResponse.status === 403
            ) {
                return res.status(502).json({
                    error: 'Gemini rejected the API key. Check your .env file.'
                });
            }

            if (googleResponse.status === 429) {
                return res.status(429).json({
                    error: 'Gemini quota or rate limit reached. Try again later.'
                });
            }

            return res.status(502).json({
                error: data?.error?.message || 'Gemini request failed.'
            });
        }

        const candidate = data?.candidates?.[0];

        if (candidate?.finishReason === 'SAFETY') {
            return res.json({
                reply: 'The response was blocked by safety filters.'
            });
        }

        const reply = candidate?.content?.parts
            ?.map(part => part.text || '')
            .filter(Boolean)
            .join('\n');

        if (!reply) {
            return res.status(502).json({
                error: 'Gemini returned an empty response. Please try again.'
            });
        }

        return res.json({ reply });

    } catch (error) {
        console.error('Chat endpoint error:', error.message);

        return res.status(500).json({
            error: 'Unexpected server error. Check the server terminal.'
        });
    }
});

// Start server
app.listen(PORT, () => {
    console.log(`Jarvis AI running at http://localhost:${PORT}`);

    if (!GEMINI_API_KEY) {
        console.warn('WARNING: GEMINI_API_KEY is missing in .env');
    } else {
        console.log('Gemini API key loaded successfully.');
    }
});
