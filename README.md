# Dentanes — Online QROC archive

Dentanes is a responsive French/English-ready QROC question archive. Visitors can read questions and reveal model answers. The owner signs in to add, edit, and delete records.

## Architecture
- Frontend: Vite + vanilla JavaScript
- Database and authentication: Supabase
- Hosting: Vercel or Netlify
- Security: Supabase Row Level Security (RLS). Public users can SELECT only. Only the exact admin email configured in `supabase/schema.sql` can INSERT, UPDATE, DELETE.

## 1. Create the database and admin account
1. Create a project at https://supabase.com.
2. In Supabase, open **SQL Editor** and run `supabase/schema.sql`.
3. Before running it, replace `YOUR_ADMIN_EMAIL` in the three policy expressions with your own email address.
4. In **Authentication → Users**, create/invite your admin user. Use an email and password only you control. Disable public sign-ups in Authentication settings.
5. In **Project Settings → API**, copy the Project URL and the `anon` / publishable key. Never put a `service_role` key in this website.

## 2. Configure the frontend
1. Copy `.env.example` to `.env`.
2. Fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. Install Node.js, then run:
   ```bash
   npm install
   npm run dev
   ```
4. Open the local URL printed by Vite. Test that visitors can read but cannot edit, and that your admin login can manage questions.

## 3. Publish online
1. Push this folder to a private or public GitHub repository.
2. Import the repository into https://vercel.com or https://netlify.com.
3. Set build command `npm run build` and output directory `dist`.
4. Add the same two environment variables in the hosting dashboard.
5. Deploy. Your host will provide the public URL.

## Important security notes
- The database—not just the interface—enforces permissions through RLS.
- Replace `YOUR_ADMIN_EMAIL` before running the SQL.
- Turn off public sign-ups. Create the owner account yourself in Supabase.
- Never expose a Supabase `service_role` key in frontend code or environment variables prefixed with `VITE_`.
- This starter restricts write access to one exact email. If you later want multiple admins, create a dedicated admin-role table and policies.

## Adding questions
After deployment, open **Espace administrateur**, sign in, and use the form. Choose subject, exam, year, write the QROC prompt and model answer, then save. Changes are stored in Supabase and visible to visitors.
