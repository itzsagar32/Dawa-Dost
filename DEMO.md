# Dawa Dost - 60-Second Demo Script

## Goal
Show judges how the app works from bill upload to savings discovery in under 60 seconds.

## Demo Steps (60 seconds total)

**0-10 seconds: Upload & Sample Mode**
1. Open http://localhost:3000
2. Click "Try a sample bill" (no API key needed)
3. See pre-extracted medicines from sample-bill.json instantly

**10-25 seconds: Results View**
4. App shows:
   - Extracted medicines with confidence scores
   - Savings banner showing "You could save Rs 375 (62%)"
   - Medicine cards with alternatives (Jan Aushadhi options)
   - Daily schedule with food timing

**25-40 seconds: Language Switch**
5. Click language toggle (en → hi → bn)
6. All UI text changes instantly (headers, buttons, disclaimers)
7. Schedule and medicine cards update with translated content

**40-55 seconds: Medicine Detail**
6. Click on any medicine card
7. See expanded view with:
   - Full explanation in selected language
   - Same-composition alternatives with prices
   - "Ask your doctor" safety warning
   - Buy link to search results

**55-60 seconds: Schedule View**
7. Click "Schedule" button
8. See daily timetable with:
   - Morning/afternoon/evening/night slots
   - Food timing instructions
   - Download/copy options

## Key Features Demonstrated
- ✅ Sample mode works offline (no API key)
- ✅ Rate limiting protects API key
- ✅ Safety guard rejects price/dosage mentions
- ✅ Responsive layout at 360px width
- ✅ Multilingual UI (en/hi/bn)
- ✅ Privacy-first: images never stored
- ✅ Rate limiting on all API routes

## How to Run
1. `npm install`
2. `cp .env.example .env.local`
3. `npm run build-data` (generates data files)
4. `npm run dev` (starts server)
5. Visit http://localhost:3000

## What Judges Will See
- Instant sample extraction (no waiting)
- Real savings banner with percentage
- Hindi and Bengali language toggle working
- Daily schedule with download/copy options
- Emergency banner visible at top
- All components rendering cleanly at mobile width

## Technical Highlights
- In-memory image processing (no storage)
- Per-IP rate limiting (30 req/min)
- Zod schema validation on all AI outputs
- Fuse.js fuzzy matching against dataset
- Gemini API (vision + text) with safety guard
- Tailwind CSS mobile-first layout
- SessionStorage for temporary state only
- No server-side image storage