# AI providers: free and open-source only

Rule (SKILL.md section 5): use only models with free, open weights that run on our own machine,
or free tiers of hosted services that need no payment details. No paid API, paid tier or
pay-as-you-go plan, even for small amounts.

Checked on 2026-12-23. Free tiers, model names and licences change often: re-check the linked
pages before integrating. Every provider sits behind an interface in `backend/app/providers/`, so
switching is a configuration change.

## Development machine

The team laptop has an NVIDIA RTX A1000 laptop GPU (6 GB video memory), an Intel i7-13800H, and
32 GB of RAM, running Windows. That is enough for small open models (up to roughly 4B parameters
on the GPU) and for OCR and speech models. It is too small to run a 20-30B language model fast
enough for the 60-second target.

## Decision for the prototype (December 2026)

The team laptop is an office machine: company policy allows no AI model installs and no calls to
hosted AI services from it. The comparison below was therefore not run, and the prototype runs no
AI model of its own:

| Service | Prototype |
|---|---|
| Content generation | Ready-made packs, made ahead of time with Claude Code and the `myway` skill from the downloaded textbook text, checked by the app's validator and reviewed by the team. Stored in `backend/data/packs` (git-ignored). |
| Text extraction from images | A demo photo library: each prepared photo is stored with its extracted text and pack, and an upload is matched by a perceptual hash (Pillow, no AI). |
| Text-to-speech | The browser's built-in voices (Web Speech API) read the audio scripts. No MP3 files. |
| Speech-to-text | Not needed before P2. |

The candidates below remain the plan for a real product, run on the team's own server. Every
provider sits behind an interface, so they can replace the ready-made library without changing
the screens.

## Candidates for a real product

| Service | Candidates | Lead before the comparison |
|---|---|---|
| Content generation (pathways, exit tickets, audio scripts, SVG visuals) | A. Google Gemini Flash, free tier (hosted, not open source)<br>B. Groq free plan, open-weight models (gpt-oss-120b, Qwen3.8-27B)<br>C. Gemma 4 locally through Ollama | A for quality and speed; B as the open-weight option; C as the offline fallback |
| Text extraction from images | A. Gemini Flash vision, free tier<br>B. Bodhan Indic OCR, open weights, run locally<br>C. Tesseract (printed text only) | A or B, decided by the comparison on our own photos |
| Text-to-speech | A. AI4Bharat Indic Parler-TTS, run locally<br>B. Bodhan Indic Speak, open weights, run locally<br>C. Browser speech (Web Speech API) as the fallback | A (smaller, Apache 2.0) |
| Speech-to-text (voice tutor, P2) | Bodhan Indic Transcribe or Whisper, open weights | Not needed before P2 |

No student username, name or answer is ever sent to any of these services: only textbook content.

Textbook content is copyright too. NCERT's books say "all rights reserved", so the downloaded
chapter text stays on the team's machines (see `npm run textbooks`). A free hosted tier that uses
what it receives to train its models (Gemini's free tier says so) would get NCERT text with every
preset chapter: weigh that in the M3 comparison, and prefer a local model or a service that does
not train on inputs for preset chapters.

## Candidates in detail

### Google Gemini API, free tier (generation and image reading)

- **Free:** current Flash and Flash-Lite models and Gemma 4 have a free tier in Google AI Studio, using an API key from a Google account with no billing set up. Source: <https://aistudio.google.com/docs/pricing>.
- **Not open source.** On the free tier, Google states content is "used to improve our products". That is acceptable only because we send textbook content and never student data.
- **Fits:** image input, JSON-schema structured output, and strong English, Tamil and Hindi.
- **Watch:** free rate limits per model were not confirmed on the official page (third-party lists give roughly hundreds to 1,500 requests a day). That is enough for 3-5 users, but generate the three pathways with care around per-minute limits. SDK: `google-genai`.

### Groq free plan (open-weight models, hosted)

- **Models:** gpt-oss-120b, gpt-oss-20b and Qwen3.8-27B on the free plan, with strict JSON-schema output. Sources: <https://console.groq.com/docs/models>, <https://console.groq.com/docs/structured-outputs>.
- **Free limits:** the docs table shows about 10 requests a minute, 100 a day and 8K tokens a minute for these models. That is tight: one pack is 4-5 requests. Confirm at <https://console.groq.com/docs/rate-limits>.
- **Fits:** open weights and very fast.
- **Watch:** Tamil and Hindi quality must be tested. The models take no image input, so they would need a separate OCR model.

### Gemma 4 through Ollama (fully local)

- **Fits:** free, private and offline. Sizes in Ollama: e2b (4.6 GB and up), e4b (6.6 GB and up), 12b (about 8 GB), and 26b, a mixture-of-experts model with about 4B active (16 GB and up). Source: <https://ollama.com/library/gemma4>.
- **Watch:** on a 6 GB GPU only the small variants run fast. Larger ones spill into system memory and are likely too slow for 60 seconds. Ollama supports JSON-schema output.

### Sarvam open weights (not the paid API)

- **Models:** sarvam-30b, sarvam-105b and sarvam-m (24B) are on Hugging Face, with community GGUF builds for Ollama. Source: <https://huggingface.co/sarvamai>.
- **Fits:** built for Indian languages.
- **Watch:** too large for our GPU at useful speed. Licence not confirmed on the org page; check each model card.

### Bodhan AI open weights (not the paid API)

- **Licence:** Indic Open Model License v1.0, gated on Hugging Face. It allows no-cost research, government, nonprofit and commercial use, with attribution and the same licence for derived models. Hosting the model as an API or service for others needs Bodhan's written approval, except for nonprofit, government and academic users. A local hackathon demo is probably fine; confirm with the organisers or Bodhan before any public deployment.
- **Indic OCR:** printed and handwritten text in English and 22 Indian languages. It pairs a 33M-parameter layout model with a 0.8B text-reading model (about 1.9 GB in total), and takes 10-24 seconds per page on a GPU. Source: <https://huggingface.co/bodhan-ai/indic-ocr>.
- **Indic Speak:** text-to-speech in 22 Indian languages plus English, 3.78B parameters, based on Llama 3.2 3B (check the Llama and SNAC terms too). Probably too large for 6 GB without quantisation. Source: <https://huggingface.co/bodhan-ai/indic-speak>.

### AI4Bharat Indic Parler-TTS (speech)

- **Licence and languages:** Apache 2.0, gated, 0.9B parameters, 21 languages including Tamil, Hindi and English. Source: <https://huggingface.co/ai4bharat/indic-parler-tts>.
- **Fits:** small enough for our GPU. Audio is generated in the background and saved as MP3.
- **Watch:** a community comparison reports only female Tamil voices.

### Ruled out

- **Paid APIs:** Sarvam AI hosted APIs, Bodhan AI hosted APIs, the Claude API, Google Cloud Text-to-Speech and Azure Speech all charge for use.
- **Edge read-aloud voices** (the `edge-tts` package): free but an unofficial use of a Microsoft service, so not reliable for a demo.

## Comparison to run (for a real product)

On 10 of our own photos (English, Tamil and Hindi; printed pages, blackboard and handwritten notes)
and 2 preset chapters:
- **Text extraction:** character error rate, seconds per page.
- **Generation:** schema-valid output rate, seconds per pack, and a team review of the Tamil and Hindi wording and grade level.
- **Speech:** seconds per minute of audio on the laptop GPU, and a native-speaker rating of naturalness and pronunciation of textbook terms.

Record the results and the chosen provider for each service in this file.
