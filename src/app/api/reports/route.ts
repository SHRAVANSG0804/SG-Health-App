import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { buildReport, toCsv } from "@/lib/report";

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const period = request.nextUrl.searchParams.get("period") === "month" ? "month" : "week";
  const { rows } = await buildReport(supabase, user.id, period);
  return new NextResponse(toCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="sg-health-${period}ly-report-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
