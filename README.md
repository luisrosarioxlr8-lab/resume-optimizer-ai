# Resume Optimizer AI

Tailor any resume to any job, honestly. Upload a resume and paste a job description to get a transparent match score, evidence-backed rewrite suggestions that never fabricate, and a tailored cover letter. Download both as PDF or DOCX.

**Public, free, and open-source.** The complete source code is available here for anyone to use, improve, or run locally. No hidden fees, no paywalls, no account required.

Built around a simple promise: it will not lie on your resume.

## Why this exists

Most resume tools are black boxes. They show you a mysterious "ATS score" that no real employer applicant tracking system actually exposes, and their AI rewrites happily invent metrics, tools, and achievements you never had. That can get a real person rejected, or worse, fired after a background check.

This app does the opposite:

- **Transparent scoring.** The Job Match Score is broken into seven weighted dimensions. Each one shows its weight, whether it was computed by rules or by the language model, and the evidence behind it.
- **Honest optimization.** Every suggested change is typed. A `safe_rewrite` is grounded in your existing resume and applied automatically. Anything that would add an unverified claim is marked `needs_confirmation`, shown to you, and never written into the exported file until you accept it.
- **Truthful by construction.** Server code, not the model, assembles your optimized resume. The model returns located edits; the code only applies the ones vouched as grounded in your real text.

## How it works

1. **Bring your own API key.** Works with Claude, ChatGPT, Gemini, or any OpenAI-compatible LLM. Paste your key once and it is stored only in your browser (localStorage) and sent with each request. It is never written to a server, a log, or a database. This is what keeps the app free to host at any scale. Every user pays only for their own usage.
2. **Parse.** Your resume (PDF, DOCX, or text) and the job description are turned into structured JSON.
3. **Score.** A deterministic engine computes the mechanical subscores (keyword coverage, format, education, seniority). The model contributes the semantic ones (skill equivalence, experience relevance, impact) plus plain-language rationales. Weights and the final total are computed by code so the number is always reproducible.
4. **Optimize.** Get located bullet rewrites, a sharpened summary, and skill suggestions, each labeled safe or needing your confirmation.
5. **Cover letter.** Generate a tailored letter grounded entirely in your real resume.
6. **Export.** Download a Harvard-style resume and the cover letter as PDF or DOCX.

Everything you do is stored locally in your browser (IndexedDB) so you can revisit past runs. There is no account and no server-side database.

## The Job Match Score

| Dimension | Weight | Method |
| --- | --- | --- |
| Skills match | 25 | AI + rules |
| Keyword coverage | 20 | rules |
| Relevant experience | 20 | AI + rules |
| Impact and metrics | 15 | AI + rules |
| ATS-friendly format | 10 | rules |
| Education fit | 5 | rules |
| Seniority alignment | 5 | rules |

A score of 80 or above is a Strong match, 60 to 79 is Moderate, below 60 is Weak. These weights live in [`src/config/scoring.ts`](src/config/scoring.ts) and are guaranteed to sum to 100.

## Run it locally

Requirements: Node 20 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000, paste your API key for your preferred LLM provider (Claude, OpenAI, Google Gemini, or any OpenAI-compatible model), and go.

There are no server environment variables to set. The app is bring-your-own-key by design.

## Deploy to Vercel

1. Push this repository to GitHub.
2. Import it at [vercel.com/new](https://vercel.com/new). Vercel detects Next.js automatically.
3. Deploy. No environment variables are required.

Because keys are supplied by each user at request time, you can host this publicly without paying for anyone's model usage.

## Tech

- Next.js 16 (App Router) and React 19
- TypeScript and Tailwind CSS v4
- Zod for validating every model input and output
- `@anthropic-ai/sdk` with forced tool use for structured output
- `unpdf` and `mammoth` for parsing, `@react-pdf/renderer` and `docx` for export
- `idb` for browser history

## Privacy

- Your API key: browser only, sent per request, never persisted server-side, never logged.
- Your resume and job text: processed in memory to fulfill a request, then discarded. Saved history lives only in your own browser.
- No analytics, no tracking, no account.

## Contributing

This is an open-source project and improvements are welcome. If you'd like to contribute:

1. Fork this repository
2. Make your changes
3. Test thoroughly
4. Submit a pull request with a clear description

All contributions remain under the same license terms. You're free to improve, extend, or adapt this code for non-commercial use. If you use this code commercially, you need explicit permission. See the License section below.

## Open Source & Free to Use

Resume Optimizer AI is completely public and free. You can:

- Run it locally on your machine
- Fork it and modify it for your own needs
- Deploy it to your own server
- Contribute improvements back to the project
- Share it with others

The entire codebase is open for you to study, learn from, and build upon. We believe in transparent, honest tools that don't lock people into closed systems.

## Attribution & Creator Notice

**Created by Luis Rivera** (luisrosarioxlr8@gmail.com)
**Parts of the prompt originated from TheMindGobblin**

If you use, modify, or distribute this code, please:
- Credit Luis Rivera as the original creator and TheMindGobblin for creating portions of the prompt that make this work. 
- Link back to this repository
- Include this LICENSE file
- Retain this attribution notice

**Important:** This tool is provided free for non-commercial use. If you want to offer it as a commercial service or product, you need an explicit commercial license agreement. Contact the creator for details.

## License

MIT License with Commons Clause. See [LICENSE](LICENSE) for full terms.

The Commons Clause protects the creator's attribution and prevents direct commercial use without permission. The code stays free for improvements, learning, and personal use.

Key points:
- ✓ Free for personal use
- ✓ Free to modify and improve
- ✓ Free to share (with attribution)
- ✗ Cannot sell or charge for access
- ✗ Cannot use to offer a paid service without permission

For commercial use inquiries, contact: luisrosarioxlr8@gmail.com
