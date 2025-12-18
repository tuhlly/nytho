# Investor Reality Check

A brutally honest, investor-style feedback tool for startup founders. Get direct, specific feedback on your startup idea and pitch deck—before you pitch.

## Features

### Idea Reality Check
- Submit your startup idea through a structured form
- Get a viability score (0-100)
- Receive top 3 risks (market, execution, investor appeal)
- See common investor objections (phrased like real VCs)
- Understand why similar ideas usually fail
- Get comparable startup examples (successful + failed)

### Pitch Deck Reality Check
- Upload your pitch deck PDF
- Get slide-by-slide critique
- Identify missing or weak slides
- See red flags (buzzwords, weak claims, no proof)
- Learn what investors will actually ask you
- Get specific rewrite suggestions

### Consistency Check
- Compare your idea submission with your pitch deck
- Identify contradictions and misalignments
- Find unsupported claims
- Spot overstated markets

## Tech Stack

- **Next.js 16** (App Router)
- **TypeScript**
- **Tailwind CSS**
- **OpenAI API** (GPT-4o-mini)
- **pdf-parse** for PDF text extraction

## Setup

1. **Clone and install dependencies:**
   ```bash
   npm install
   ```

2. **Set up environment variables:**
   ```bash
   cp .env.example .env.local
   ```
   Then add your OpenAI API key to `.env.local`:
   ```
   OPENAI_API_KEY=your_key_here
   ```

3. **Run the development server:**
   ```bash
   npm run dev
   ```

4. **Open your browser:**
   Navigate to [http://localhost:3000](http://localhost:3000)

## Project Structure

```
app/
  ├── page.tsx              # Home page
  ├── idea-check/           # Idea submission form
  ├── deck-check/           # PDF upload form
  ├── report/               # Report display page
  └── api/
      ├── analyze-idea/     # Idea analysis endpoint
      ├── analyze-deck/     # Deck analysis endpoint
      └── check-consistency/ # Consistency check endpoint

lib/
  ├── types.ts              # TypeScript types
  ├── pdf-parser.ts         # PDF text extraction
  ├── deck-analyzer.ts      # Rule-based deck analysis
  └── ai-analyzer.ts        # AI-powered analysis
```

## How It Works

1. **Rule-Based Analysis First**: The system performs deterministic checks for:
   - Required slide presence
   - Red flags (buzzwords, weak claims)
   - Missing information
   - Structure issues

2. **AI Analysis Layer**: OpenAI GPT-4o-mini provides:
   - Investor-style feedback
   - Specific critiques
   - Comparable examples
   - Objections and questions

3. **Deterministic Scoring**: Scores combine rule-based metrics with AI insights for consistency.

## MVP Scope

**Included:**
- Idea intake form
- PDF upload and parsing
- AI-generated reports
- Downloadable reports
- Rule-based + AI analysis

**Excluded (intentionally):**
- Deck editor
- Social features
- Investor matching
- Real-time collaboration
- User accounts (uses sessionStorage)

## Development Notes

- Uses sessionStorage for report persistence (no database required for MVP)
- PDF parsing works best with text-based PDFs (not scanned images)
- AI analysis includes fallback responses if API fails
- All analysis is deterministic where possible (not purely AI)

## License

MIT
