# Bevarah Solutions website

A website and admin panel with Supabase as its database, hosted on Vercel. There is no build step.

- `artifacts/bevarah-solutions/public`: the website and admin panel
- `artifacts/bevarah-solutions/api`: the AI features
- `database/1-schema.sql`: creates the new tables and rules

## Working on it in VS Code

1. Open this folder in VS Code.
2. Open **Terminal > New Terminal** and run `npm start`. Nothing needs installing except Node.js 22.9 or newer.
3. Open http://localhost:3000, edit a file, save it, and refresh the page.

**The local website uses the real database.** A certificate or message you create there is real.

The AI stays off on your computer unless you make a file called `.env.local` in this folder with `AI_PROVIDER=google`, `AI_MODEL=gemini-3.5-flash-lite` and `AI_API_KEY=your key`. Git ignores that file. Never put the key in any other file.

| To change | Open (inside `artifacts/bevarah-solutions`) |
|---|---|
| Home page text | `public/index.html` |
| Other pages | `public/about.html`, `lms.html`, `ai.html`, `technology.html`, `internships.html`, `contact.html` |
| Colours, fonts, spacing | `public/css/site.css` (colours are at the top, under `:root`) |
| Certificate and offer letter wording | `public/js/pdf.js` |
| Written chat answers | `public/js/chat.js` |
| What the AI chat knows | `api/chat.mjs`, under `FACTS` |
| Admin panel | `public/admin.html` and `public/js/admin.js` |

The menu and footer are repeated in every page, so change them in each file.

## Publishing a change

1. In VS Code, open **Source Control**, write a short message, click **Commit**, then **Sync Changes**. This updates the `new-website` branch, and Vercel makes a private preview.
2. Check the preview in Vercel.
3. On GitHub, open a pull request from `new-website` to `main` and merge it. Vercel then updates the live site.

## First-time setup (already done)

1. In Supabase (project `bevarah`), Authentication > Users > Add user: create your admin sign-in. Turn off public sign-ups.
2. In the SQL Editor, run with your email:
   `insert into public.admins (user_id) select id from auth.users where email = 'you@example.com';`
3. Merge the `new-website` branch into `main`. Vercel deploys it.
4. Open `/admin`, fill in Settings, and create and verify one test certificate.

Certificates from the old website are not in this database. Add them again if people still need to verify them, with their original IDs.

## Turning on the AI features

This switches on the study plan and interview practice (`/ai`) and the chat answers. They stay hidden until these are set in Vercel > Settings > Environment Variables. Redeploy after changing them. Enter keys only there, never in this repository.

| Name | Google | Azure | AWS |
|---|---|---|---|
| `AI_PROVIDER` | `google` | `azure` | `aws` |
| `AI_API_KEY` | Gemini API key | Azure OpenAI key | Amazon Bedrock API key |
| `AI_MODEL` | a Gemini Flash model | your deployment name | a Bedrock model that reads images |
| `AI_ENDPOINT` | | `https://your-resource.openai.azure.com` | |
| `AI_REGION` | | | such as `us-east-1` |

`AI_DAILY_LIMIT` is optional (default 100 AI requests a day for the whole site; each visitor gets 10).

The certificate photo check on `/verify` also needs `AI_DOCUMENTS=on`. Keep it off on Google's free plan, because certificates hold personal details. The privacy page and AI notices describe Google's free plan, so update them when you change plan or provider.

Set a spending alert with the provider first. To move to another provider, change these values and redeploy.

Vercel's Root Directory must be `artifacts/bevarah-solutions` for the AI check to work.
