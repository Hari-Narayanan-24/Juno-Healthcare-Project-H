import { NextResponse } from "next/server";
import { appConfig } from "@/config/app.config";

export const runtime = "nodejs";

/** Tells the app (and the Keys page) which keys are in place.
 *  Only booleans ever leave the server. */
export async function GET() {
  return NextResponse.json({
    openai: Boolean(appConfig.llm.apiKey),
    elevenlabs: Boolean(appConfig.elevenlabs.apiKey),
    demoForced: process.env.NEXT_PUBLIC_FORCE_DEMO === "true",
  });
}
