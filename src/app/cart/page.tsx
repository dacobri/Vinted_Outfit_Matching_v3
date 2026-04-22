"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Check, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { useCart } from "@/lib/store";
import { formatPrice, imageUrl, truncate } from "@/lib/utils";

export default function CartPage() {
  const cart = useCart();
  const [checkedOut, setCheckedOut] = useState(false);

  if (checkedOut) {
    return (
      <div className="px-4 pt-[calc(var(--safe-top)+24px)]">
        <div className="card mx-auto mt-8 max-w-md p-8 text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-brand-50 text-brand-700">
            <Check className="h-7 w-7" />
          </div>
          <h1 className="mt-3 text-xl font-semibold">Order confirmed</h1>
          <p className="mt-1 text-sm text-neutral-500">
            Thank you — this is a prototype, no real transaction was made.
          </p>
          <Link href="/catalog" className="btn btn-primary mt-4 inline-flex">
            Continue browsing
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 pt-[calc(var(--safe-top)+16px)]">
      <header className="mb-3 flex items-end justify-between">
        <div>
          <p className="text-xs uppercase tracking-widest text-neutral-500">Cart</p>
          <h1 className="text-2xl font-semibold">Your cart</h1>
        </div>
        {cart.items.length > 0 && (
          <button className="btn btn-ghost !py-1.5 text-xs" onClick={cart.clear}>
            <Trash2 className="h-3.5 w-3.5" /> Clear
          </button>
        )}
      </header>

      {cart.items.length === 0 ? (
        <div className="card mt-6 flex flex-col items-center gap-3 p-8 text-center">
          <ShoppingBag className="h-7 w-7 text-neutral-400" />
          <p className="text-sm font-medium">Your cart is empty</p>
          <p className="text-xs text-neutral-500">
            Find pieces in the catalog, then add them here.
          </p>
          <Link href="/catalog" className="btn btn-primary">
            Browse catalog
          </Link>
        </div>
      ) : (
        <>
          <ul className="space-y-2">
            {cart.items.map((it) => (
              <li key={`${it.source}-${it.id}`} className="card flex items-center gap-3 p-3">
                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-neutral-50">
                  {it.source === "catalog" ? (
                    <Image
                      src={imageUrl(it.id)}
                      alt={it.title}
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  ) : null}
                </div>
                <div className="min-w-0 flex-1">
                  <Link href={`/catalog/${it.id}`} className="block">
                    <p className="truncate text-sm font-medium">{truncate(it.title, 44)}</p>
                  </Link>
                  <p className="mt-0.5 text-[11px] text-neutral-500">
                    {[it.color, it.subcategory, it.condition].filter(Boolean).join(" · ")}
                  </p>
                  <div className="mt-1 flex items-center gap-2">
                    <button
                      className="rounded-full p-1 text-neutral-600 ring-1 ring-neutral-200"
                      onClick={() => cart.setQty(it.id, it.source, it.qty - 1)}
                      aria-label="Decrease quantity"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="text-xs font-medium">{it.qty}</span>
                    <button
                      className="rounded-full p-1 text-neutral-600 ring-1 ring-neutral-200"
                      onClick={() => cart.setQty(it.id, it.source, it.qty + 1)}
                      aria-label="Increase quantity"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                    <span className="ml-auto text-sm font-semibold text-brand-700">
                      {it.price ? formatPrice(it.price * it.qty) : "—"}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => cart.remove(it.id, it.source)}
                  className="btn btn-ghost !px-2"
                  aria-label="Remove"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>

          <div className="card mt-4 p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs text-neutral-500">
                {cart.items.reduce((acc, x) => acc + x.qty, 0)} item(s)
              </span>
              <span className="text-2xl font-semibold text-brand-700">
                {formatPrice(cart.total)}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-neutral-500">
              🚚 Free shipping on orders over €50.
            </p>
          </div>

          <div className="mt-3 flex gap-2">
            <button
              className="btn btn-primary flex-1"
              onClick={() => {
                cart.clear();
                setCheckedOut(true);
              }}
            >
              Proceed to checkout
            </button>
            <Link href="/catalog" className="btn btn-outline">
              Continue
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
