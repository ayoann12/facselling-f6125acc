export const PRODUCT_TYPES = ["polo", "tshirt", "kid_tshirt"] as const;
export const COLORS = ["white", "black", "yellow", "blue"] as const;
export const ADULT_SIZES = ["S", "M", "L", "XL", "XXL"] as const;
export const KID_SIZES = ["1-2", "3-4", "5-6", "7-8", "9-11"] as const;
export const SIZES = [...ADULT_SIZES, ...KID_SIZES] as const;

export type ProductType = (typeof PRODUCT_TYPES)[number];
export type ProductColor = "white" | "black" | "yellow" | "blue" | "none";
export type ProductSize = (typeof SIZES)[number];

export const TYPE_LABEL: Record<ProductType, string> = {
  polo: "Polo",
  tshirt: "T-shirt",
  kid_tshirt: "T-shirt enfant",
};
export const COLOR_LABEL: Record<ProductColor, string> = {
  white: "Blanc",
  black: "Noir",
  yellow: "Jaune",
  blue: "Bleu",
  none: "Unique",
};
export const COLOR_HEX: Record<ProductColor, string> = {
  white: "#ffffff",
  black: "#0a0a0a",
  yellow: "#facc15",
  blue: "#1d4ed8",
  none: "#e5e7eb",
};

export const sizesForType = (t: ProductType): readonly ProductSize[] =>
  t === "kid_tshirt" ? KID_SIZES : ADULT_SIZES;

export const colorsForType = (t: ProductType): readonly ProductColor[] =>
  t === "kid_tshirt" ? (["none"] as const) : COLORS;

export const CURRENCY = "MAD";
export const formatMoney = (n: number) => `${n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${CURRENCY}`;

export const ORDER_STATUS_LABEL: Record<string, string> = {
  pending: "En attente",
  paid: "Payée",
  delivered: "Livrée",
  cancelled: "Annulée",
};
