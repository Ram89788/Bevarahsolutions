# Bevarah Solutions website

A website and admin panel with Supabase as its database, hosted on Vercel. There is no build step.

- `artifacts/bevarah-solutions/public`: the website and admin panel
- `artifacts/bevarah-solutions/api`: the AI features
- `database/1-schema.sql`: creates the new tables and rules

## Going live

1. In Supabase (project `bevarah`), Authentication > Users > Add user: create your admin sign-in. Turn off public sign-ups.
2. In the SQL Editor, run with your email:
   `insert into public.admins (user_id) select id from auth.users where email = 'you@example.com';`
3. Merge the `new-website` branch into `main`. Vercel deploys it.
4. Open `/admin`, fill in Settings, and create and verify one test certificate.

Certificates from the old website are not in this database. Add them again if people still need to verify them, with their original IDs.

## Turning on the AI features

This switches on the study plan and interview practice (`/ai`) and the certificate document check (`/verify`). They stay hidden until these are set in Vercel > Settings > Environment Variables. Redeploy after changing them. Enter keys only there, never in this repository.

| Name | Google | Azure | AWS |
|---|---|---|---|
| `AI_PROVIDER` | `google` | `azure` | `aws` |
| `AI_API_KEY` | Gemini API key | Azure OpenAI key | Amazon Bedrock API key |
| `AI_MODEL` | a Gemini Flash model | your deployment name | a Bedrock model that reads images |
| `AI_ENDPOINT` | | `https://your-resource.openai.azure.com` | |
| `AI_REGION` | | | such as `us-east-1` |

`AI_DAILY_LIMIT` is optional (default 100 AI requests a day for the whole site; each visitor gets 10).

Set a spending alert with the provider first. To move to another provider, change these values and redeploy.

Vercel's Root Directory must be `artifacts/bevarah-solutions` for the AI check to work.
