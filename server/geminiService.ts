import { GoogleGenAI } from '@google/genai';

function getSharedAi(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY belum dikonfigurasi pada server. Fitur OCR dan TTS neural Gemini memerlukan GEMINI_API_KEY di panel Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getAudioAi(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY belum dikonfigurasi pada server. Gunakan Suara Perangkat (Web Speech API) atau tambahkan GEMINI_API_KEY di panel Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

let cachedAi: GoogleGenAI | null = null;
let cachedAudioAi: GoogleGenAI | null = null;

function aiClient(): GoogleGenAI {
  if (!cachedAi) cachedAi = getSharedAi();
  return cachedAi;
}

function audioAiClient(): GoogleGenAI {
  if (!cachedAudioAi) cachedAudioAi = getAudioAi();
  return cachedAudioAi;
}

export async function extractTextFromPageImageOcr(params: {
  imageBase64: string;
  mimeType: string;
  languageHint?: string;
}): Promise<string> {
  const allowedMimes = ['image/png', 'image/jpeg', 'image/webp'];
  const mimeType = allowedMimes.includes(params.mimeType) ? params.mimeType : 'image/png';
  const cleanBase64 = params.imageBase64.replace(/^data:image\/[a-zA-Z+]+;base64,/, '').trim();
  if (!cleanBase64 || cleanBase64.length > 6_000_000) {
    throw new Error('Gambar halaman PDF untuk OCR tidak valid atau melebihi batas ukuran.');
  }

  const languageLabel =
    params.languageHint?.toLowerCase().includes('inggris') || params.languageHint === 'en'
      ? 'Inggris atau Indonesia'
      : 'Indonesia';

  const interaction = await aiClient().interactions.create({
    model: 'gemini-4-hydrogen',
    input: [
      {
        type: 'text',
        text: `Transkripkan seluruh teks buku/komik dari gambar halaman ini secara akurat dalam urutan baca yang rapi (bahasa utama: ${languageLabel}). Pertahankan paragraf dan dialog, tanpa menambahkan komentar pembuka atau penutup.`,
      },
      {
        type: 'image',
        data: cleanBase64,
        mime_type: mimeType,
      },
    ],
    store: false,
  });

  const extracted = (interaction as { output_text?: string }).output_text?.trim() || '';
  if (!extracted) {
    throw new Error('Tidak ditemukan teks yang terbaca pada gambar halaman ini.');
  }
  return extracted;
}

const ALLOWED_GEMINI_VOICES = new Set(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr']);

export async function synthesizeGeminiTts(params: {
  text: string;
  voice?: string;
  languageCode?: string;
}): Promise<{ audioBase64: string; mimeType: string }> {
  const cleanText = params.text.trim().slice(0, 2200);
  if (!cleanText) {
    throw new Error('Teks yang akan dibacakan tidak boleh kosong.');
  }

  const voice = ALLOWED_GEMINI_VOICES.has(params.voice || '') ? (params.voice as string) : 'Kore';
  const language = params.languageCode === 'en-US' ? 'en-US' : 'id-ID';

  const interaction = await audioAiClient().interactions.create({
    model: 'gemini-3.8-flash-lite-tts',
    input: [
      {
        type: 'text',
        text: cleanText,
        annotations: [
          {
            type: 'speech_metadata',
            style: 'Warm, clear literary audiobook narrator',
          },
        ],
      },
    ],
    response_format: { type: 'audio' },
    generation_config: {
      speech_config: [
        {
          language,
          voice,
        },
      ],
    },
    store: false,
  });

  const audio = (interaction as { output_audio?: { data?: string } }).output_audio;
  if (!audio?.data) {
    throw new Error('Mesin TTS Gemini tidak mengembalikan audio.');
  }
  return {
    audioBase64: audio.data,
    mimeType: 'audio/wav',
  };
}
