export const PRODUCT_TYPES = ["polo", "tshirt", "tshirt_enfant"] as const;
export const COLORS = ["white", "black", "yellow", "blue"] as const;
export const SIZES = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"] as const;

export type ProductType = (typeof PRODUCT_TYPES)[number];
export type ProductColor = (typeof COLORS)[number];
export type ProductSize = (typeof SIZES)[number];

export const TYPE_LABEL: Record<ProductType, string> = { polo: "Polo", tshirt: "T-shirt", tshirt_enfant: "T-shirt Enfant" };
export const COLOR_LABEL: Record<ProductColor, string> = { white: "Blanc", black: "Noir", yellow: "Jaune", blue: "Bleu" };
export const COLOR_HEX: Record<ProductColor, string> = { white: "#ffffff", black: "#0a0a0a", yellow: "#facc15", blue: "#1d4ed8" };

export const CURRENCY = "MAD";
export const formatMoney = (n: number) => `${n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${CURRENCY}`;

export const ORDER_STATUS_LABEL: Record<string, string> = {
  pending: "En attente",
  paid: "Payée",
  delivered: "Livrée",
  cancelled: "Annulée",
};
