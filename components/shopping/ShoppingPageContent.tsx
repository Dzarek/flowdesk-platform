"use client";

import { useEffect, useState } from "react";
import ShoppingListSetup from "@/components/shopping/ShoppingListSetup";
import { toast } from "react-hot-toast";
import {
  FiShoppingCart,
  FiPlus,
  FiTrash2,
  FiCheck,
  FiLoader,
} from "react-icons/fi";

import QuickAddGrid from "@/components/shopping/QuickAddGrid";
import { useShoppingList } from "@/lib/shopping/useShoppingList";
import VoiceForm from "./VoiceForm";
import Image from "next/image";
import { FiRefreshCw } from "react-icons/fi";

function ShoppingListContent() {
  const {
    products,
    loading,
    error,
    addProduct,
    toggleProductStatus,
    deleteProduct,
    clearList,
    refresh,
  } = useShoppingList();

  const [name, setName] = useState("");
  const [adding, setAdding] = useState(false);
  const [confirmation, setConfirmation] = useState<
    { type: "product"; id: string; name: string } | { type: "clear" } | null
  >(null);

  const [confirming, setConfirming] = useState(false);

  const pendingProducts = products
    .filter((product) => !product.completed)
    .reverse();
  const completedProducts = products.filter((product) => product.completed);

  async function handleAddProduct(
    productName: string,
    category: "spożywcze" | "chemia" | "inne" = "inne",
  ) {
    if (!productName.trim()) return;

    try {
      setAdding(true);
      await addProduct(productName, category);
      toast.success(`Dodano: ${productName}`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Nie udało się dodać produktu.",
      );
    } finally {
      setAdding(false);
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!name.trim()) return;

    const productName = name.trim();

    try {
      await handleAddProduct(productName);
      setName("");
    } catch {
      // Błąd jest już obsługiwany w handleAddProduct.
    }
  }

  async function handleToggle(id: string, completed: boolean) {
    try {
      await toggleProductStatus(id, completed);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Nie udało się zmienić statusu.",
      );
    }
  }

  function handleDelete(id: string, name: string) {
    setConfirmation({
      type: "product",
      id,
      name,
    });
  }

  function handleClearList() {
    if (products.length === 0) return;

    setConfirmation({ type: "clear" });
  }

  async function handleConfirmDelete() {
    if (!confirmation || confirming) return;

    try {
      setConfirming(true);

      if (confirmation.type === "product") {
        await deleteProduct(confirmation.id);
        toast.success(`Usunięto: ${confirmation.name}`);
      } else {
        await clearList();
        toast.success("Lista zakupów została wyczyszczona.");
      }

      setConfirmation(null);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Nie udało się wykonać operacji.",
      );
    } finally {
      setConfirming(false);
    }
  }

  return (
    <div className="space-y-6 text-[#263C35]">
      {/* Nagłówek */}
      <section className="relative isolate overflow-hidden rounded-3xl bg-[#F5F6EE] p-6 sm:px-8 lg:p-10">
        <div className="pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full bg-[#E2EBD9]/60 -z-10" />
        <div className="pointer-events-none absolute -bottom-24 right-36 h-48 w-48 rounded-full bg-[#E2F0EB]/60 -z-10" />

        <div className="z-10 flex flex-col xl:grid items-center gap-10 px-2 xl:px-5 lg:min-h-[250px] lg:grid-cols-[1fr_2fr_1fr] ">
          <Image
            src="/images/shop.svg"
            alt="schedule"
            width={300}
            height={300}
            className="h-full hidden xl:block object-contain rotate-y-180 order-1"
          />
          <div className="max-w-2xl order-2 flex flex-col items-center text-center">
            <div className="mb-10 flex items-center  xl:ml-0 gap-2 text-sm font-semibold text-[var(--greenTextLight)]">
              <FiShoppingCart size={20} />
              <span>Domowe zapasy</span>
            </div>

            <h1 className="text-2xl uppercase text-center xl:text-left font-bold xl:font-extrabold tracking-tight text-[var(--greenText)] sm:text-4xl">
              Lista zakupów
            </h1>

            <p className="mt-4 text-center xl:text-left max-w-lg mx-auto xl:mx-0 text-base leading-7 text-[#647069]">
              Wszystko, co pragnie zjeść Twoja rodzina.
            </p>

            <div className="mt-5 flex flex-wrap gap-2 text-sm">
              <span className="rounded-xl bg-white/80 w-[130px] px-3 py-2">
                Do kupienia: <strong>{pendingProducts.length}</strong>
              </span>
              <span className="rounded-xl bg-white/80 w-[130px] px-3 py-2">
                Kupione: <strong>{completedProducts.length}</strong>
              </span>
            </div>
          </div>
          <div className="flex items-center justify-between w-full order-3">
            <Image
              src="/images/shoppingHeader.svg"
              alt="schedule"
              width={300}
              height={300}
              className="h-full w-[40%] pr-4 xl:w-[85%] object-contain rotate-y-180 xl:rotate-y-0"
            />
            <div className="h-10 w-[2px] bg-zinc-500 xl:hidden"></div>
            <Image
              src="/images/shop.svg"
              alt="schedule"
              width={300}
              height={300}
              className="h-full w-[40%]  xl:hidden object-contain "
            />
          </div>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
        >
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 items-strech gap-6 xl:grid-cols-[0.85fr_1.15fr]">
        {/* Lista produktów */}
        <section className="rounded-3xl border border-[#DCE4D9] bg-[#FEFEFA] p-5 sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">Twoja lista</h2>
              <p className="mt-1 text-sm text-[#839087]">
                {pendingProducts.length} produktów do kupienia
              </p>
            </div>

            <div className="flex items-center gap-5">
              <button
                type="button"
                onClick={() => void refresh()}
                disabled={loading}
                aria-label="Odśwież listę zakupów"
                className="cursor-pointer rounded-xl border border-[#DCE4D9] p-3 text-[var(--greenText)] transition hover:bg-[#E2F0EB] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <FiRefreshCw size={18} />
              </button>
              <button
                type="button"
                onClick={handleClearList}
                disabled={products.length === 0}
                className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#DCE4D9] px-3 py-2 text-sm text-[#839087] transition hover:bg-[#F5F6EE] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <FiTrash2 />

                <span className="hidden sm:inline">Wyczyść</span>
              </button>
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-[#839087]">
              <FiLoader className="animate-spin" />
              Ładowanie listy...
            </div>
          ) : products.length === 0 ? (
            <div className="rounded-2xl bg-[#F5F6EE] px-4 py-12 text-center">
              <FiShoppingCart
                className="mx-auto mb-3 text-[var(--greenText)]"
                size={32}
              />
              <p className="font-semibold">Lista jest pusta</p>
              <p className="mt-1 text-sm text-[#839087]">
                Dodaj pierwszy produkt z formularza lub szybkiego dodawania.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {pendingProducts.map((product) => (
                <div
                  key={product.id}
                  className="flex items-center gap-3 rounded-2xl border border-[#DCE4D9] p-3 transition hover:bg-[#F5F6EE]/70"
                >
                  <button
                    type="button"
                    aria-label={`Oznacz ${product.name} jako kupione`}
                    onClick={() =>
                      void handleToggle(product.id, product.completed)
                    }
                    className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-lg border-2 border-[#B8C8BA] text-white transition hover:border-[var(--greenText)] hover:bg-[#E2F0EB]"
                  />

                  <span className="min-w-0 flex-1 break-words text-sm font-medium">
                    {product.name}
                  </span>

                  <button
                    type="button"
                    aria-label={`Usuń ${product.name}`}
                    onClick={() => handleDelete(product.id, product.name)}
                    className="cursor-pointer rounded-lg p-2 text-[#839087] transition hover:bg-red-50 hover:text-red-800"
                  >
                    <FiTrash2 size={16} />
                  </button>
                </div>
              ))}

              {completedProducts.length > 0 && (
                <div className="pt-4">
                  <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-[#839087]">
                    Kupione ({completedProducts.length})
                  </h3>

                  <div className="space-y-2">
                    {completedProducts.map((product) => (
                      <div
                        key={product.id}
                        className="flex items-center gap-3 rounded-2xl bg-[#F5F6EE] p-3"
                      >
                        <button
                          type="button"
                          aria-label={`Przywróć ${product.name} na listę`}
                          onClick={() =>
                            void handleToggle(product.id, product.completed)
                          }
                          className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-[var(--greenText)] text-white"
                        >
                          <FiCheck size={15} />
                        </button>

                        <span className="min-w-0 flex-1 break-words text-sm text-[#839087] line-through">
                          {product.name}
                        </span>

                        <button
                          type="button"
                          aria-label={`Usuń ${product.name}`}
                          onClick={() => handleDelete(product.id, product.name)}
                          className="cursor-pointer rounded-lg p-2 text-[#839087] transition hover:bg-red-50 hover:text-red-600"
                        >
                          <FiTrash2 size={16} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Dodawanie produktów */}
        <div className="space-y-6">
          <div className="flex flex-col xl:flex-row items-strech justify-between gap-2">
            <section className="flex-1 rounded-3xl border border-[#DCE4D9] bg-[#FEFEFA] p-5 sm:p-6">
              <h2 className="mb-4 text-lg font-bold">Dodaj produkt</h2>

              <form onSubmit={handleSubmit} className="flex gap-2">
                <input
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Np. mleko, chleb, jabłka..."
                  maxLength={120}
                  className="min-w-0 flex-1 rounded-xl border border-[#DCE4D9] bg-white px-4 py-3 text-sm outline-none transition placeholder:text-[#A0AAA2] focus:border-[var(--greenText)] focus:ring-2 focus:ring-[var(--greenText)]/10"
                />

                <button
                  type="submit"
                  disabled={!name.trim() || adding}
                  className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--greenText)] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#19483D] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <FiPlus size={18} />
                  <span className="hidden sm:inline">Dodaj</span>
                </button>
              </form>
            </section>
            <VoiceForm
              onAddProduct={(productName) => {
                void handleAddProduct(productName, "inne");
              }}
            />
          </div>
          <section>
            <div className="mb-3 text-center">
              <h2 className="text-lg font-bold">Szybkie dodawanie</h2>
              <p className="mt-1 text-sm text-[#839087]">
                Wybierz produkt, aby dodać go do listy.
              </p>
            </div>

            <QuickAddGrid
              onAddProduct={(productName, category) => {
                void handleAddProduct(productName, category);
              }}
            />
          </section>
        </div>
      </div>

      {confirmation && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !confirming) {
              setConfirmation(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-modal-title"
            className="w-full max-w-md animate-in fade-in zoom-in-95 rounded-3xl border border-[#DCE4D9] bg-[#FEFEFA] p-6 shadow-2xl"
          >
            <div className="mb-5 flex items-start justify-between">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
                <FiTrash2 size={23} />
              </div>

              <button
                type="button"
                disabled={confirming}
                onClick={() => setConfirmation(null)}
                aria-label="Zamknij modal"
                className="cursor-pointer rounded-xl p-2 text-[#839087] transition hover:bg-[#F5F6EE] hover:text-[#263C35] disabled:cursor-not-allowed"
              >
                <span className="text-xl">×</span>
              </button>
            </div>

            <h2
              id="delete-modal-title"
              className="text-xl font-bold text-[#263C35]"
            >
              {confirmation.type === "product"
                ? "Usunąć produkt?"
                : "Wyczyścić całą listę?"}
            </h2>

            <p className="mt-3 text-sm leading-6 text-[#839087]">
              {confirmation.type === "product" ? (
                <>
                  Czy na pewno chcesz usunąć produkt{" "}
                  <strong className="text-[#263C35]">
                    {confirmation.name}
                  </strong>
                  ?
                </>
              ) : (
                <>
                  Czy na pewno chcesz usunąć wszystkie{" "}
                  <strong className="text-[#263C35]">
                    {products.length} produktów
                  </strong>{" "}
                  z listy zakupów?
                </>
              )}{" "}
              Tej operacji nie można cofnąć.
            </p>

            <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={confirming}
                onClick={() => setConfirmation(null)}
                className="cursor-pointer rounded-xl border border-[#DCE4D9] px-5 py-3 text-sm font-semibold text-[#647069] transition hover:bg-[#F5F6EE] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Anuluj
              </button>

              <button
                type="button"
                disabled={confirming}
                onClick={() => void handleConfirmDelete()}
                className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-red-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {confirming ? (
                  <>
                    <FiLoader className="animate-spin" />
                    Usuwanie...
                  </>
                ) : (
                  <>
                    <FiTrash2 size={16} />
                    Usuń
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ShoppingPageContent() {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [canConfigure, setCanConfigure] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function checkConfiguration() {
    try {
      setLoading(true);
      setError("");

      const response = await fetch("/api/buylist/config", {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Nie udało się sprawdzić konfiguracji.");
      }

      setConfigured(data.configured);
      setCanConfigure(data.canConfigure ?? false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Wystąpił błąd podczas sprawdzania listy.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void checkConfiguration();
  }, []);

  if (loading) {
    return (
      <>
        {/* Nagłówek */}
        <section className="relative isolate overflow-hidden rounded-3xl bg-[#F5F6EE] p-6 sm:px-8 lg:px-10">
          <div className="pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full bg-[#E2EBD9]/60 -z-10" />
          <div className="pointer-events-none absolute -bottom-24 right-36 h-48 w-48 rounded-full bg-[#E2F0EB]/60 -z-10" />

          <div className="z-10 flex flex-col xl:grid items-center gap-10 px-2 xl:px-5 lg:min-h-[250px] lg:grid-cols-[1fr_2fr_1fr] ">
            <Image
              src="/images/shop.svg"
              alt="schedule"
              width={300}
              height={300}
              className="h-full hidden xl:block object-contain rotate-y-180 order-1"
            />
            <div className="max-w-2xl order-2 flex flex-col items-center text-center">
              <div className="mb-10 flex items-center  xl:ml-0 gap-2 text-sm font-semibold text-[var(--greenTextLight)]">
                <FiShoppingCart size={20} />
                <span>Domowe zapasy</span>
              </div>

              <h1 className="text-2xl uppercase text-center xl:text-left font-bold xl:font-extrabold tracking-tight text-[var(--greenText)] sm:text-4xl">
                Lista zakupów
              </h1>

              <p className="mt-4 text-center xl:text-left max-w-lg mx-auto xl:mx-0 text-base leading-7 text-[#647069]">
                Wszystko, co pragnie zjeść Twoja rodzina.
              </p>
            </div>
            <div className="flex items-center justify-between w-full order-3">
              <Image
                src="/images/shoppingHeader.svg"
                alt="schedule"
                width={300}
                height={300}
                className="h-full w-[40%] xl:w-[90%] object-contain"
              />
              <div className="h-10 w-[2px] bg-zinc-500 xl:hidden"></div>
              <Image
                src="/images/shoppingHeader2.svg"
                alt="schedule"
                width={300}
                height={300}
                className="h-full w-[40%] xl:hidden object-contain rotate-y-180"
              />
            </div>
          </div>
        </section>

        <div className="flex items-center justify-center gap-2 py-20 text-xl text-[#616161]">
          <FiLoader className="animate-spin" />
          <p className="text-center">Sprawdzanie listy zakupów...</p>
        </div>
      </>
    );
  }

  if (error) {
    return (
      <div className="rounded-3xl border border-[#DCE4D9] bg-[#FEFEFA] p-8 text-center">
        <p className="text-sm text-red-800">{error}</p>

        <button
          type="button"
          onClick={() => void checkConfiguration()}
          className="mt-4 cursor-pointer rounded-xl bg-[var(--greenText)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#19483D]"
        >
          Spróbuj ponownie
        </button>
      </div>
    );
  }

  if (!configured) {
    if (!canConfigure) {
      return (
        <div className="rounded-3xl border border-[#DCE4D9] bg-[#FEFEFA] p-8 text-center">
          <FiShoppingCart
            size={32}
            className="mx-auto mb-3 text-[var(--greenText)]"
          />
          <h2 className="text-lg font-bold">
            Lista zakupów nie jest jeszcze skonfigurowana
          </h2>
          <p className="mt-2 text-sm text-[#839087]">
            Poproś dorosłego członka rodziny o połączenie lub utworzenie
            wspólnej listy zakupów.
          </p>
        </div>
      );
    }

    return <ShoppingListSetup onConfigured={() => setConfigured(true)} />;
  }

  return <ShoppingListContent />;
}
