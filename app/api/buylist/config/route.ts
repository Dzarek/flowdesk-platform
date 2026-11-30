import { NextResponse } from "next/server";

import { getFamilyContext } from "@/lib/auth/get-family-context";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET() {
  try {
    const context = await getFamilyContext();

    if (!context.authenticated) {
      return NextResponse.json({ error: "Brak autoryzacji." }, { status: 401 });
    }

    if (!context.hasFamily) {
      return NextResponse.json(
        { error: "Nie należysz do żadnej rodziny." },
        { status: 400 },
      );
    }

    const family = await prisma.family.findUnique({
      where: { id: context.familyId },
      select: {
        buylistFirebaseUid: true,
      },
    });

    if (!family) {
      return NextResponse.json(
        { error: "Nie znaleziono rodziny." },
        { status: 404 },
      );
    }

    return NextResponse.json({
      configured: Boolean(family.buylistFirebaseUid),
      canConfigure: ["HEAD", "ADULT"].includes(context.memberRole),
    });
  } catch (error) {
    console.error("Błąd sprawdzania konfiguracji BuyList:", error);

    return NextResponse.json(
      { error: "Nie udało się sprawdzić konfiguracji listy zakupów." },
      { status: 500 },
    );
  }
}
