
/**
 * Jarvis AI Backend
 * Node.js 18+
 * Local development + Vercel deployment
 * Gemini API key is stored securely in environment variables.
 */

require('dotenv').config();

const express = require('express');
const path = require('path');

const app = express();

const PORT = process.env.PORT || 3000;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const DEFAULT_MODEL = process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite';

const PUBLIC_DIR = path.join(__dirname, 'public');

// Middleware
app.use(express.json({ limit: '1mb' }));

// Serve frontend files locally.
// On Vercel, files inside public/ are served by Vercel's CDN.
if (!process.env.VERCEL) {
    app.use(express.static(PUBLIC_DIR));
}

// Homepage fallback
app.get('/', (req, res) => {
    res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

// Health check
app.get('/api/status', (req, res) => {
    res.json({
        success: true,
        configured: Boolean(GEMINI_API_KEY),
        model: DEFAULT_MODEL,
        message: 'Jarvis AI backend is running.'
    });
});

// Gemini chatbot API
app.post('/api/chat', async (req, res) => {
    try {
        if (!GEMINI_API_KEY) {
            return res.status(503).json({
                error: 'Gemini API key is missing. Configure GEMINI_API_KEY in your environment variables.'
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
            console.error(
                'Gemini API error:',
                googleResponse.status,
                data?.error?.message
            );

            if (
                googleResponse.status === 401 ||
                googleResponse.status === 403
            ) {
                return res.status(502).json({
                    error: 'Gemini rejected the API key. Check your Vercel environment variable.'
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
            console.error('Gemini returned no text:', JSON.stringify(data));

            return res.status(502).json({
                error: 'Gemini returned an empty response. Please try again.'
            });
        }

        return res.json({ reply });

    } catch (error) {
        console.error('Chat endpoint error:', error);

        return res.status(500).json({
            error: 'Unexpected server error. Please try again.'
        });
    }
});

// Unknown API routes
app.use('/api', (req, res) => {
    res.status(404).json({
        error: 'API endpoint not found.'
    });
});

// General error handler
app.use((err, req, res, next) => {
    console.error('Server error:', err);

    if (res.headersSent) {
        return next(err);
    }

    res.status(500).json({
        error: 'Internal server error.'
    });
});

// Local development only.
// Vercel imports the exported Express app.
if (!process.env.VERCEL) {
    app.listen(PORT, () => {
        console.log(`Jarvis AI running at http://localhost:${PORT}`);

        if (!GEMINI_API_KEY) {
            console.warn('WARNING: GEMINI_API_KEY is missing in .env');
        } else {
            console.log('Gemini API key loaded successfully.');
        }
    });
}

// Export Express app for Vercel
module.exports = app;
