"use client";

import { useState } from "react";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import { FiShoppingCart, FiPlus, FiLink, FiLoader } from "react-icons/fi";
import { toast } from "react-hot-toast";

import { auth } from "@/lib/firebase";

type SetupMode = "create" | "connect";

interface ShoppingListSetupProps {
  onConfigured: () => void;
}

export default function ShoppingListSetup({
  onConfigured,
}: ShoppingListSetupProps) {
  const [mode, setMode] = useState<SetupMode | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function getFirebaseErrorMessage(code: string) {
    const messages: Record<string, string> = {
      "auth/email-already-in-use":
        "Konto z tym adresem e-mail już istnieje. Wybierz połączenie istniejącej listy.",
      "auth/invalid-email": "Podany adres e-mail jest nieprawidłowy.",
      "auth/weak-password": "Hasło musi zawierać co najmniej 6 znaków.",
      "auth/invalid-credential": "Nieprawidłowy e-mail lub hasło.",
      "auth/user-not-found": "Nie znaleziono konta z tym adresem e-mail.",
      "auth/wrong-password": "Nieprawidłowe hasło.",
      "auth/too-many-requests":
        "Zbyt wiele prób logowania. Spróbuj ponownie później.",
      "auth/network-request-failed": "Problem z połączeniem internetowym.",
    };

    return messages[code] || "Wystąpił błąd podczas autoryzacji Firebase.";
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!mode || !email.trim() || !password) return;

    setLoading(true);
    setError("");

    try {
      const credential =
        mode === "create"
          ? await createUserWithEmailAndPassword(auth, email.trim(), password)
          : await signInWithEmailAndPassword(auth, email.trim(), password);

      const idToken = await credential.user.getIdToken();

      const response = await fetch(
        mode === "create"
          ? "/api/buylist/config/create"
          : "/api/buylist/config/connect",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ idToken }),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Nie udało się skonfigurować listy.");
      }

      await signOut(auth);

      toast.success(
        mode === "create"
          ? "Utworzono wspólną listę zakupów!"
          : "Połączono istniejącą listę zakupów!",
      );

      onConfigured();
    } catch (err) {
      console.error("Błąd konfiguracji BuyList:", err);

      let message =
        err instanceof Error ? err.message : "Wystąpił nieoczekiwany błąd.";

      if (
        err &&
        typeof err === "object" &&
        "code" in err &&
        typeof err.code === "string" &&
        err.code.startsWith("auth/")
      ) {
        message = getFirebaseErrorMessage(err.code);
      }

      setError(message);

      // Nie pozostawiamy sesji Firebase w przeglądarce LifeHub.
      try {
        await signOut(auth);
      } catch {
        // Ignorujemy błąd dodatkowego wylogowania.
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="rounded-3xl border border-[#DCE4D9] bg-[#FEFEFA] p-6 sm:p-8">
      <div className="mx-auto max-w-xl">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E2F0EB] text-[#287969]">
          <FiShoppingCart size={26} />
        </div>

        <div className="mb-8 text-center">
          <p className="text-sm font-semibold text-[#287969]">Wspólne zakupy</p>
          <h2 className="mt-2 text-2xl font-bold">Skonfiguruj listę zakupów</h2>
          <p className="mt-2 text-sm leading-6 text-[#839087]">
            Połącz LifeHub z aplikacją BuyList lub utwórz nową listę dostępną
            dla całej rodziny.
          </p>
        </div>

        {!mode ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setMode("create")}
              className="flex cursor-pointer flex-col items-center rounded-2xl border border-[#DCE4D9] p-6 text-center transition hover:border-[#287969] hover:bg-[#F5F6EE]"
            >
              <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#E2F0EB] text-[#287969]">
                <FiPlus size={23} />
              </span>
              <span className="font-bold">Utwórz nową listę</span>
              <span className="mt-2 text-sm text-[#839087]">
                Załóż nowe konto i rozpocznij od pustej listy.
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMode("connect")}
              className="flex cursor-pointer flex-col items-center rounded-2xl border border-[#DCE4D9] p-6 text-center transition hover:border-[#287969] hover:bg-[#F5F6EE]"
            >
              <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#E2F0EB] text-[#287969]">
                <FiLink size={23} />
              </span>
              <span className="font-bold">Połącz istniejącą listę</span>
              <span className="mt-2 text-sm text-[#839087]">
                Zaloguj się na konto używane w BuyList.
              </span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="mb-5">
              <h3 className="font-bold">
                {mode === "create"
                  ? "Tworzenie nowego konta"
                  : "Logowanie do BuyList"}
              </h3>
              <p className="mt-1 text-sm text-[#839087]">
                {mode === "create"
                  ? "Podaj dane nowego konta, które będzie powiązane z listą rodzinną."
                  : "Użyj adresu e-mail i hasła z dotychczasowej aplikacji BuyList."}
              </p>
            </div>

            <div>
              <label
                htmlFor="buylist-email"
                className="mb-1.5 block text-sm font-medium"
              >
                Adres e-mail
              </label>
              <input
                id="buylist-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="adres@email.com"
                className="w-full rounded-xl border border-[#DCE4D9] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#287969] focus:ring-2 focus:ring-[#287969]/10"
              />
            </div>

            <div>
              <label
                htmlFor="buylist-password"
                className="mb-1.5 block text-sm font-medium"
              >
                Hasło
              </label>
              <input
                id="buylist-password"
                type="password"
                autoComplete={
                  mode === "create" ? "new-password" : "current-password"
                }
                required
                minLength={6}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Minimum 6 znaków"
                className="w-full rounded-xl border border-[#DCE4D9] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#287969] focus:ring-2 focus:ring-[#287969]/10"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !email.trim() || !password}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#287969] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#19483D] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? (
                <>
                  <FiLoader className="animate-spin" />
                  Konfiguruję listę...
                </>
              ) : mode === "create" ? (
                "Utwórz listę"
              ) : (
                "Połącz listę"
              )}
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setMode(null);
                setError("");
                setPassword("");
              }}
              className="w-full cursor-pointer py-2 text-sm font-medium text-[#839087] transition hover:text-[#287969] disabled:cursor-not-allowed"
            >
              Wróć do wyboru
            </button>
          </form>
        )}

        <p className="mt-6 text-center text-xs leading-5 text-[#839087]">
          Twoje hasło służy wyłącznie do uwierzytelnienia w Firebase. LifeHub
          nie zapisuje go w swojej bazie danych.
        </p>
      </div>
    </section>
  );
}
