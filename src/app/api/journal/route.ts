import { after } from "next/server";
import { getDb } from "@/db/client";
import { prepareJournal } from "@/lib/tracking/journal";

// Receives what the browser module sends. It always answers 204 right away:
// the visitor never waits for the database and never sees its errors. The
// writing happens after the response.
export async function POST(request: Request) {
  try {
    const { DATABASE_URL, VERCEL_ENV, APP_SECRET, ADMIN_PASSWORD } = process.env;
    const env = { DATABASE_URL, VERCEL_ENV, APP_SECRET, ADMIN_PASSWORD };
    const work = await prepareJournal(request, { db: getDb(), now: new Date(), env });
    if (work) after(work);
  } catch (error) {
    console.error("journal", error);
  }
  return new Response(null, { status: 204 });
}
