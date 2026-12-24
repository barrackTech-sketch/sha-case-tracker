# SHA Citizen Support System

A static, mobile-friendly demonstration of citizen case submission and tracking with an authenticated SHA officer workspace. This demo uses Supabase as its backend and does not connect to live government systems.

## Citizen submission

Open the site and choose **Submit a case**. Enter the citizen's name and phone, optional ID number, case type, county/location, and issue description. The form submits a new case with status `Received` and displays a tracking reference. No citizen login is required.

## Citizen tracking

Choose **Track a case** and enter the reference and phone number used on the case. The page calls the Supabase `get_case_by_tracking` RPC and shows the case category, location, status, and dates. No citizen login is required.

## Officer login

Choose **Officer login** and sign in with an account created in Supabase Auth. Officers can review cases, search and filter, update a case to `Received`, `In Progress`, or `Resolved`, and save officer notes. There are no built-in demo passwords.

## Supabase backend

The client is loaded from the Supabase JavaScript CDN in the root `index.html`. The Supabase project URL and **publishable** key are configured in that file. A publishable key is intended for browser use; never add a `service_role` or other secret key to this repository.

The app expects a `public.cases` table with the columns used by the client and a `get_case_by_tracking` RPC that accepts `{ code: trackingCode }`. Configure and test Supabase Row Level Security and grants before deployment. At minimum, allow citizen inserts, restrict officer reads and updates to authenticated users, and expose only safe tracking fields through the RPC. Do not grant public access to unrestricted case records.

## Deploy to Render

Create a **Static Site** in Render from this repository. Set the root directory to the repository root, leave the build command blank, and set the publish directory to `.` (the repository root). Render will serve the root `index.html` directly. The site needs internet access to load the Supabase CDN and call Supabase.

For local preview, run `py -m http.server 8000` from the repository root and open `http://localhost:8000`.

## Demo notice

Demo system - official approval is done by authorized SHA/government officers. Sample data and workflow do not represent official government decisions.
