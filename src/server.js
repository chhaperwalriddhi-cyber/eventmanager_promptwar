'use strict';

const path = require('node:path');
const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const { todayISO } = require('./dates');
const { validateInput } = require('./validate');
const { runPipeline } = require('./pipeline');
const { createDemoEngine } = require('./demo');

/**
 * Build the Express app. The engine is injected so tests can run without a model.
 */
function createApp({ engine, today = todayISO, fallbackEngine = createDemoEngine() } = {}) {
  const app = express();
  app.set('trust proxy', 1); // behind Render / Cloud Run / Vercel proxies
  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: { useDefaults: true, directives: { 'upgrade-insecure-requests': null } },
    }),
  );
  app.use(express.json({ limit: '10kb' }));
  app.use(express.static(path.join(__dirname, '..', 'public'), { maxAge: '1h' }));

  app.get('/api/health', (req, res) => res.json({ status: 'ok', mode: engine.mode }));

  const limiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many requests. Please wait a minute and try again.' },
  });

  app.post('/api/plan', limiter, async (req, res, next) => {
    try {
      const now = today();
      const checked = validateInput(req.body, now);
      if (!checked.ok) {
        return res.status(400).json({ error: 'Please fix the highlighted fields.', errors: checked.errors });
      }

      try {
        const result = await runPipeline({ input: checked.value, engine, today: now });
        return res.json(result);
      } catch (err) {
        if (engine.mode === 'demo') throw err; // nothing simpler to fall back to
        console.error('AI engine failed, using the rule-based fallback:', err.message);
        const result = await runPipeline({ input: checked.value, engine: fallbackEngine, today: now });
        result.mode = 'fallback';
        result.notice = 'The AI service did not respond, so this plan was made by the built-in rule-based planner.';
        return res.json(result);
      }
    } catch (err) {
      return next(err);
    }
  });

  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err && err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Request body must be valid JSON.' });
    if (err && err.type === 'entity.too.large') return res.status(413).json({ error: 'Request is too large.' });
    console.error('Unhandled error:', err && err.message);
    return res.status(500).json({ error: 'Something went wrong. Please try again.' });
  });

  return app;
}

function selectEngine(env = process.env) {
  if (!env.GEMINI_API_KEY) return createDemoEngine();
  // Required lazily so the app starts even if the model modules are never needed.
  const { createGeminiLlm } = require('./llm');
  const { createLlmEngine } = require('./engine-llm');
  const llm = createGeminiLlm({ apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL || undefined });
  return createLlmEngine(llm);
}

if (require.main === module) {
  try {
    process.loadEnvFile(); // reads .env if present
  } catch {
    // no .env file: use real environment variables
  }
  const engine = selectEngine();
  const port = Number(process.env.PORT) || 3000;
  createApp({ engine }).listen(port, '0.0.0.0', () => {
    console.log(`Event Manager AI running on port ${port} in ${engine.mode} mode.`);
    if (engine.mode === 'demo') console.log('No GEMINI_API_KEY set: using the built-in rule-based planner.');
  });
}

module.exports = { createApp, selectEngine };
