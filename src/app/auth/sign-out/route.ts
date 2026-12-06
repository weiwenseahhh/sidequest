import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  // 303 makes the browser follow up with a normal page load (GET).
  return NextResponse.redirect(new URL("/sign-in", request.url), { status: 303 });
}
