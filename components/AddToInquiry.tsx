"use client";

import { useState } from "react";
import { useBasket, type BasketProduct } from "@/components/providers/BasketProvider";
import { formatNumber } from "@/lib/format";

export default function AddToInquiry({
  product,
  withQuantity = false,
  size = "sm",
  className = "",
}: {
  product: BasketProduct;
  withQuantity?: boolean;
  size?: "sm" | "lg";
  className?: string;
}) {
  const { add } = useBasket();
  const [quantity, setQuantity] = useState<number>(product.moq || 1);

  const clamp = (value: number) => {
    const next = Math.trunc(Number(value) || 0);
    return Math.max(product.moq || 1, Math.min(1_000_000, next));
  };

  return (
    <div className={`flex flex-col gap-3 ${className}`}>
      {withQuantity && (
        <div>
          <label className="label" htmlFor={`inquiry-qty-${product.productId}`}>
            Quantity ({product.unit})
          </label>
          <div className="flex items-stretch gap-2">
            <button
              type="button"
              className="btn btn-outline w-11 px-0 text-lg"
              aria-label="Decrease quantity"
              onClick={() => setQuantity((current) => clamp(current - 1))}
            >
              −
            </button>
            <input
              id={`inquiry-qty-${product.productId}`}
              type="number"
              inputMode="numeric"
              min={product.moq || 1}
              max={1_000_000}
              value={quantity}
              onChange={(event) => setQuantity(clamp(Number(event.target.value)))}
              className="input w-28 text-center font-semibold"
            />
            <button
              type="button"
              className="btn btn-outline w-11 px-0 text-lg"
              aria-label="Increase quantity"
              onClick={() => setQuantity((current) => clamp(current + 1))}
            >
              +
            </button>
          </div>
          <p className="mt-1.5 text-xs text-ink-soft">
            Minimum order: {formatNumber(product.moq)} {product.unit}
          </p>
        </div>
      )}
      <button
        type="button"
        onClick={() => add(product, withQuantity ? quantity : product.moq)}
        className={`btn btn-primary w-full ${size === "lg" ? "btn-lg" : "btn-sm"}`}
      >
        Add to inquiry
      </button>
    </div>
  );
}
