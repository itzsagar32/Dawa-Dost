# Dawa Dost 🌿

## 🩺 **Problem Statement**
Indian families struggle to understand their medicines — blurred prescriptions, hidden salt names, and confusing price tags prevent informed choices. **Dawa Dost** bridges this gap: upload a prescription or bill photo → extract medicine lines → match to our trusted dataset → plain-language explanations → same‑composition cheaper alternatives with price comparison → daily schedule.

**Every insight is grounded** — we never hallucinate. Data comes only from our curated Jan Aushadhi database. No scraping, no unverified sources.




## ✨ **Features**

| Feature | What It Does |
|---|---|
| **Upload Prescription / Bill** | Drag‑and‑drop or click to upload JPG/PNG. Images are resized & compressed in‑browser — never stored or logged. |
| **Instant Sample** | Click **Try a sample prescription** or **Try a sample bill** to see the flow work instantly — no API key needed. |
| **AI‑Powered Extraction** | Google Gemini Vision reads every medicine line. Strict safety guard rejects price/dosage‑change/stop‑start output. |
| **Same‑Composition Alternatives** | Finds cheaper Jan Aushadhi generics — e.g., Calpol ₹480 → Jan Aushadhi Paracetamol ₹9. Savings banner shows amount and link. |
| **Plain‑Language Explanations** | Gemini text model explains each medicine in simple English/Hindi/Bengali: uses, side‑effects, when to call a doctor. |
| **Daily Medicine Schedule** | Converts frequency (“twice daily”, “once at night”) into a 24‑hour pill chart. Download or copy to WhatsApp. |
| **Multilingual** | Switch between **English / हिन्दी / বাংলা** — UI translates in real time. |
| **Privacy First** | Images processed in memory, never written to disk, never logged, sent to AI only to read text. |
| **Rate‑Limited & Safe** | Per‑IP sliding‑window limiter (30 req/min) protects the API. Safety guard blocks unsafe LLM output. |

## 🧩 **Mermaid Architecture**

```mermaid
flowchart TD
    A[Upload Image] --> B[Resize & Compress]
    B --> C{Vision API / OCR}
    C -- Gemini Vision --> D[Extract JSON]
    C -- Tesseract.js --> D
    D --> E[Match Dataset]
    E --> F[Price / Jan Aushadhi]
    F --> G[Explanations]
    G --> H[Daily Schedule]
    H --> I[User UI]
```

## 🛠️ **Tech Stack**

| Layer | Technology |
|---|---|
| **Framework** | Next.js 15.1.9 (App Router, TypeScript strict) |
| **Styling** | Tailwind CSS, clsx, tailwind‑merge |
| **AI** | Google Gemini Vision (gemini‑2.0‑flash) + Gemini Text (gemini‑2.0‑flash‑lite) |
| **Client‑Side** | Tesseract.js (browser OCR, optional), Fuse.js (fuzzy match), Zod (validation) |
| **Data** | `data/medicines.json` + `data/janaushadhi.json` (local dataset, no external API) |
| **State** | React `useState` / `useEffect`, `localStorage`/`sessionStorage` (SSR‑safe, hydration‑free) |
| **Routing** | Next.js App Router, `/`, `/results` |
| **Deployment** | Vercel‑ready, environment‑variable driven |

##  **Data Sources & Licences**

| Source | Description | Licence |
|---|---|---|
| **`data/medicines.json`** | 35+ Indian medicine brands — composition, salt, strength, form, price, uses, side‑effects, Jan Aushadhi flag | Generated dataset, CC‑BY‑SA for non‑commercial use |
| **`data/janaushadhi.json`** | 12 Jan Aushadhi generic alternatives with approved prices | Open‑access price reference |
| **Google Gemini API** | Vision model for OCR + text model for explanations | Google AI Terms — key required for production uploads |
| **Tesseract.js** | Open‑source OCR library, runs entirely in browser | Apache 2.0 |

> **Grounding guarantee**: Every medicine match, price, and Jan Aushadhi alternative comes **only** from the JSON files above. The LLM only *explains* — it never invents composition, price, or availability.

##  **Safety Design**

| Safeguard | Description |
|---|---|
| **Output Guard** | LLM output is rejected if it mentions price, dosage change, or stop/start/directives — regenerated once. |
| **Per‑IP Rate Limit** | 30 requests/minute sliding window on `/api/extract` and `/api/explain`. |
| **No Logging** | Request bodies and image data are never written to disk or logged. |
| **Privacy Promise** | “Your images are processed in memory and never stored or logged.” — visible on consent card and privacy policy. |
| **Consent Modal** | Users must acknowledge before any image is sent to the AI. |

## ⚠️ **Limitations & Known Issues**

| Limitation | Details |
|---|---|
| **Demo mode by default** | When no `GEMINI_API_KEY` is configured (or `DEMO_MODE=true`), the app runs in demo mode: AI reading is switched off and sample results are shown instead of your uploaded image. Set `GEMINI_API_KEY` (and optionally `FALLBACK_API_KEY`) in `.env` to enable live image reading via Gemini Vision. |
| **OCR accuracy** | Depends on image quality — flat paper, good light, no shadows (see tip). Blurry or handwritten‑heavy images may yield low confidence. |
| **Language coverage** | Real Hindi/Bengali dictionary entries are commented out — only English UI is fully functional today. |
| **Gemini quota** | Free tier has request limits; exceeded quota shows fallback UI with sample‑button workaround. |
| **No handwriting OCR** (Tesseract) | Tesseract.js is marked “not for handwriting” — use printed text only. |
| **Regional prices** | Jan Aushadhi prices are approximate; always verify with local pharmacy. |

##  **Setup & Running**

```bash
# 1️ Install
npm install

#  Environment
# Create .env (copy from .env.example) and add your Gemini API key:
#   GEMINI_API_KEY=your_key_from_ai_studio
#   LLM_PROVIDER=gemini
#   GEMINI_MODEL_VISION=gemini-2.0-flash
#   GEMINI_MODEL_TEXT=gemini-2.0-flash-lite

#  Run locally
npm run dev     # opens http://localhost:3000

#  Or run with samples only (no key needed)
#    Click “Try a sample bill” / “Try a sample prescription”
```

### Environment Variables (`.env`)

```
LLM_PROVIDER=gemini
GEMINI_API_KEY= ya ur key here
GEMINI_MODEL_VISION=gemini-2.0-flash
GEMINI_MODEL_TEXT=gemini-2.0-flash-lite
```

## **Roadmap**

| Priority | Feature |
|---|---|
| 🟢 **Done** | Core extraction, matching, schedule, Jan Aushadhi prices |
| 🟡 **Next** | Real Hindi/Bengali UI translations (dictionary blocks) |
| 🟡 **Next** | Voice‑reading of medicine instructions (Web Speech API) |
| 🟡 **Next** | Pharmacy‑price API integration (optional, behind key) |
| 🟣 **Future** | Family profiles — save multiple members, dosage history |
| 🟣 **Future** | Batch‑process multi‑page prescriptions |

## 📜 **Privacy Policy (Concise)**

> Dawa Dost does **not** store or log any uploaded images. Images are resized and compressed in your browser, then sent **once** to Google Gemini Vision solely to read the text. The extracted text is matched against our local dataset — composition, price, and Jan Aushadhi alternatives come from JSON files, never from the AI. No third‑party analytics, no cookies tracking uploads. See the consent card on first visit for full details.

##  **Acknowledgements**

- Google Gemini team for Vision + Text models
- Tesseract.js community for browser OCR
- Jan Aushadhi Yojana for generic medicine price data
- All contributors who enriched the medicine dataset

---

*Made with ❤️ for Indian families — because understanding your medicine should be simple, affordable, and safe.*