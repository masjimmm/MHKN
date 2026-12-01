import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isProduction = process.env.NODE_ENV === 'production';

function resolvePort(): number {
  const portIdx = process.argv.indexOf('--port');
  if (portIdx !== -1 && process.argv[portIdx + 1]) {
    const cliPort = Number(process.argv[portIdx + 1]);
    if (Number.isFinite(cliPort) && cliPort > 0) {
      return cliPort;
    }
  }
  if (!isProduction) {
    const envPort = Number(process.env.PORT);
    // Avoid colliding with the container's external nginx proxy on 8080 during dev
    if (Number.isFinite(envPort) && envPort > 0 && envPort !== 8080) {
      return envPort;
    }
    return 3000;
  }
  return Number(process.env.PORT || 3000);
}

function resolveHost(): string {
  const hostIdx = process.argv.indexOf('--host');
  if (hostIdx !== -1 && process.argv[hostIdx + 1]) {
    return process.argv[hostIdx + 1];
  }
  return '0.0.0.0';
}

const PORT = resolvePort();
const HOST = resolveHost();

interface CompactDoc {
  id: string;
  docNumber: string;
  title: string;
  category: string;
  unit: string;
  description: string;
  tags?: string[];
  status?: string;
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/smart-search', async (req, res) => {
    const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    const documents = Array.isArray(req.body?.documents)
      ? (req.body.documents as CompactDoc[])
      : [];

    if (!query) {
      return res.status(400).json({ error: 'Kata kunci insiden wajib diisi.' });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim().length < 10) {
      return res.status(200).json({
        mode: 'fallback',
        reason: 'GEMINI_API_KEY belum dikonfigurasi di server.',
      });
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const docCatalog = documents.slice(0, 60).map((d) => ({
        id: d.id,
        docNumber: d.docNumber,
        title: d.title,
        category: d.category,
        unit: d.unit,
        description: d.description,
        tags: d.tags ?? [],
      }));
      const validIds = new Set(docCatalog.map((d) => d.id));

      const prompt = [
        `Skenario / Insiden Lapangan Rumah Sakit: "${query}"`,
        '',
        'Daftar Dokumen Resmi Rumah Sakit yang tersedia (JSON):',
        JSON.stringify(docCatalog),
        '',
        'Tugas:',
        '1. Pilih maksimal 5 dokumen (SPO, Kebijakan, Panduan, Pedoman, atau SK) yang paling relevan untuk menangani insiden tersebut.',
        '2. Urutkan dari yang paling prioritas.',
        '3. Berikan ringkasan tindakan cepat darurat/lapangan dalam 3-5 langkah konkret berbahasa Indonesia profesional rumah sakit.',
        '4. Untuk setiap dokumen terpilih, jelaskan alasan relevansinya secara singkat (1 kalimat).',
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'Anda adalah konsultan Quality & Risk (QR) dan keselamatan pasien rumah sakit Indonesia. Jawab selalu dalam Bahasa Indonesia yang ringkas, akurat, dan terstruktur JSON sesuai skema. Hanya pilih ID dokumen yang benar-benar ada di katalog.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              incidentSummary: {
                type: Type.STRING,
                description: 'Ringkasan singkat klasifikasi insiden dan fokus keselamatan.',
              },
              quickActions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '3 sampai 5 langkah tindakan cepat yang harus segera dilakukan petugas.',
              },
              matches: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    documentId: { type: Type.STRING },
                    relevanceScore: { type: Type.INTEGER },
                    reason: { type: Type.STRING },
                  },
                  required: ['documentId', 'relevanceScore', 'reason'],
                },
              },
            },
            required: ['incidentSummary', 'quickActions', 'matches'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      const parsed = JSON.parse(rawText);
      const filteredMatches = Array.isArray(parsed.matches)
        ? parsed.matches.filter(
            (m: { documentId?: string }) =>
              typeof m?.documentId === 'string' && validIds.has(m.documentId)
          )
        : [];

      if (filteredMatches.length === 0) {
        return res.status(200).json({
          mode: 'fallback',
          reason: 'Menggunakan pencocokan semantik lokal untuk melengkapi hasil katalog.',
        });
      }

      return res.json({
        mode: 'gemini',
        incidentSummary: parsed.incidentSummary ?? '',
        quickActions: Array.isArray(parsed.quickActions) ? parsed.quickActions : [],
        matches: filteredMatches,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal menghubungi layanan Gemini.';
      return res.status(200).json({
        mode: 'fallback',
        reason: message,
      });
    }
  });

  let viteServer: { close: () => Promise<void> } | null = null;

  if (!isProduction) {
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: !disableHmr,
        ws: disableHmr ? false : undefined,
        watch: disableHmr ? null : {},
      },
      appType: 'spa',
    });
    viteServer = vite;
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  const httpServer = app.listen(PORT, HOST, () => {
    console.log(`MedDoc QR server listening on http://${HOST}:${PORT}`);
  });

  const shutdown = () => {
    httpServer.close(() => {
      if (viteServer) {
        viteServer.close().finally(() => process.exit(0));
      } else {
        process.exit(0);
      }
    });
  };

  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

createServer().catch((err) => {
  console.error('Failed to start MedDoc QR server:', err);
  process.exit(1);
});
