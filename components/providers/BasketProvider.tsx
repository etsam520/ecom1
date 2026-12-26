"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

export type BasketItem = {
  productId: string;
  slug: string;
  name: string;
  category: string;
  categorySlug: string;
  brand: string;
  unit: string;
  moq: number;
  leadTimeDays: number;
  quantity: number;
};

export type BasketProduct = Omit<BasketItem, "quantity">;

type BasketContextValue = {
  items: BasketItem[];
  ready: boolean;
  count: number;
  notice: string | null;
  add: (product: BasketProduct, quantity?: number) => void;
  remove: (productId: string) => void;
  setQuantity: (productId: string, quantity: number) => void;
  clear: () => void;
  dismissNotice: () => void;
};

const STORAGE_KEY = "firmexpo_ecom_inquiry_basket_v1";

const BasketContext = createContext<BasketContextValue | null>(null);

function sanitizeItems(value: unknown): BasketItem[] {
  if (!Array.isArray(value)) return [];
  const items: BasketItem[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;
    const productId = typeof item.productId === "string" ? item.productId : "";
    const name = typeof item.name === "string" ? item.name : "";
    const quantity = Number(item.quantity);
    if (!productId || !name) continue;
    items.push({
      productId,
      slug: typeof item.slug === "string" ? item.slug : "",
      name,
      category: typeof item.category === "string" ? item.category : "",
      categorySlug: typeof item.categorySlug === "string" ? item.categorySlug : "",
      brand: typeof item.brand === "string" ? item.brand : "",
      unit: typeof item.unit === "string" ? item.unit : "units",
      moq: Number.isFinite(Number(item.moq)) ? Math.max(1, Math.trunc(Number(item.moq))) : 1,
      leadTimeDays: Number.isFinite(Number(item.leadTimeDays)) ? Number(item.leadTimeDays) : 14,
      quantity: Number.isInteger(quantity) && quantity > 0 ? Math.min(1_000_000, quantity) : 1,
    });
  }
  return items;
}

export function BasketProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<BasketItem[]>([]);
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) setItems(sanitizeItems(JSON.parse(raw)));
    } catch {
      setItems([]);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Storage can be unavailable (private mode); the basket still works in memory.
    }
  }, [items, ready]);

  useEffect(
    () => () => {
      if (noticeTimer.current) clearTimeout(noticeTimer.current);
    },
    [],
  );

  const showNotice = useCallback((message: string) => {
    setNotice(message);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(null), 3200);
  }, []);

  const add = useCallback(
    (product: BasketProduct, quantity?: number) => {
      const qty = Math.max(
        1,
        Math.min(1_000_000, Math.trunc(Number(quantity) || product.moq || 1)),
      );
      setItems((current) => {
        const existing = current.find((item) => item.productId === product.productId);
        if (existing) {
          return current.map((item) =>
            item.productId === product.productId
              ? { ...item, quantity: Math.min(1_000_000, item.quantity + qty) }
              : item,
          );
        }
        return [...current, { ...product, quantity: qty }];
      });
      showNotice(`Added “${product.name}” to your inquiry — dealers will quote you.`);
    },
    [showNotice],
  );

  const remove = useCallback((productId: string) => {
    setItems((current) => current.filter((item) => item.productId !== productId));
  }, []);

  const setQuantity = useCallback((productId: string, quantity: number) => {
    const qty = Math.trunc(Number(quantity));
    if (!Number.isFinite(qty) || qty < 1) return;
    setItems((current) =>
      current.map((item) =>
        item.productId === productId
          ? { ...item, quantity: Math.min(1_000_000, qty) }
          : item,
      ),
    );
  }, []);

  const clear = useCallback(() => setItems([]), []);
  const dismissNotice = useCallback(() => setNotice(null), []);

  const value = useMemo<BasketContextValue>(
    () => ({
      items,
      ready,
      count: items.length,
      notice,
      add,
      remove,
      setQuantity,
      clear,
      dismissNotice,
    }),
    [items, ready, notice, add, remove, setQuantity, clear, dismissNotice],
  );

  return <BasketContext.Provider value={value}>{children}</BasketContext.Provider>;
}

export function useBasket(): BasketContextValue {
  const context = useContext(BasketContext);
  if (!context) throw new Error("useBasket must be used inside BasketProvider");
  return context;
}
