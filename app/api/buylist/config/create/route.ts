import { NextResponse } from "next/server";
import { adminAuth } from "@/lib/firebase-admin";
import { Prisma } from "@prisma/client";

import { getFamilyContext } from "@/lib/auth/get-family-context";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST(request: Request) {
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

    if (!["HEAD", "ADULT"].includes(context.memberRole)) {
      return NextResponse.json(
        { error: "Nie masz uprawnień do konfiguracji listy." },
        { status: 403 },
      );
    }

    const body = await request.json();
    const idToken = typeof body.idToken === "string" ? body.idToken : "";

    if (!idToken) {
      return NextResponse.json(
        { error: "Brak tokenu Firebase." },
        { status: 400 },
      );
    }

    const decodedToken = await adminAuth.verifyIdToken(idToken);
    const firebaseUid = decodedToken.uid;

    await adminAuth.getUser(firebaseUid);

    // Transakcja chroni przed nadpisaniem konfiguracji rodziny.
    const result = await prisma.$transaction(async (tx) => {
      const family = await tx.family.findUnique({
        where: { id: context.familyId },
        select: { buylistFirebaseUid: true },
      });

      if (!family) {
        throw new Error("FAMILY_NOT_FOUND");
      }

      if (family.buylistFirebaseUid) {
        throw new Error("ALREADY_CONFIGURED");
      }

      const existingFamily = await tx.family.findFirst({
        where: { buylistFirebaseUid: firebaseUid },
        select: { id: true },
      });

      if (existingFamily) {
        throw new Error("FIREBASE_ACCOUNT_ALREADY_LINKED");
      }

      await tx.family.update({
        where: { id: context.familyId },
        data: { buylistFirebaseUid: firebaseUid },
      });

      return { success: true };
    });

    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "FAMILY_NOT_FOUND") {
        return NextResponse.json(
          { error: "Nie znaleziono rodziny." },
          { status: 404 },
        );
      }

      if (error.message === "ALREADY_CONFIGURED") {
        return NextResponse.json(
          { error: "Rodzina ma już skonfigurowaną listę." },
          { status: 409 },
        );
      }

      if (error.message === "FIREBASE_ACCOUNT_ALREADY_LINKED") {
        return NextResponse.json(
          { error: "To konto Firebase jest już przypisane do innej rodziny." },
          { status: 409 },
        );
      }
    }

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "To konto Firebase jest już przypisane do innej rodziny." },
        { status: 409 },
      );
    }

    console.error("Błąd tworzenia listy zakupów:", error);

    return NextResponse.json(
      { error: "Nie udało się utworzyć listy zakupów." },
      { status: 500 },
    );
  }
}
