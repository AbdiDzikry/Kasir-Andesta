import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { OLSHOP_ROOT } from "@/lib/olshop";

const PROMPT_PATH = path.join(OLSHOP_ROOT, "0.Workspace", "prompt.txt");

export async function GET() {
  const content = fs.existsSync(PROMPT_PATH)
    ? fs.readFileSync(PROMPT_PATH, "utf-8")
    : "";
  return NextResponse.json({ content });
}

export async function POST(req: Request) {
  const { content } = (await req.json()) as { content: string };
  fs.writeFileSync(PROMPT_PATH, content || "", "utf-8");
  return NextResponse.json({ ok: true });
}
