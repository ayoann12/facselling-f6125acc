export const PRODUCT_TYPES = ["polo", "tshirt", "kid_tshirt", "tote_bag", "cap", "agenda"] as const;
export const COLORS = ["white", "black", "yellow", "blue"] as const;
export const ADULT_SIZES = ["S", "M", "L", "XL", "XXL"] as const;
export const KID_SIZES = ["1-2", "3-4", "5-6", "7-8", "9-11"] as const;
export const UNIQUE_SIZES = ["unique"] as const;
export const SIZES = [...ADULT_SIZES, ...KID_SIZES, ...UNIQUE_SIZES] as const;

export type ProductType = (typeof PRODUCT_TYPES)[number];
export type ProductColor = "white" | "black" | "yellow" | "blue" | "none";
export type ProductSize = (typeof SIZES)[number];

export const TYPE_LABEL: Record<ProductType, string> = {
  polo: "Polo",
  tshirt: "T-shirt",
  kid_tshirt: "T-shirt enfant",
  tote_bag: "Tote bag",
  cap: "Casquette",
  agenda: "Agenda",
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

const SINGLE_VARIANT_TYPES: ReadonlySet<ProductType> = new Set(["kid_tshirt", "tote_bag", "cap", "agenda"]);
const NO_COLOR_TYPES: ReadonlySet<ProductType> = new Set(["kid_tshirt", "tote_bag", "cap", "agenda"]);

export const sizesForType = (t: ProductType): readonly ProductSize[] => {
  if (t === "kid_tshirt") return KID_SIZES;
  if (SINGLE_VARIANT_TYPES.has(t)) return UNIQUE_SIZES;
  return ADULT_SIZES;
};

export const colorsForType = (t: ProductType): readonly ProductColor[] =>
  NO_COLOR_TYPES.has(t) ? (["none"] as const) : COLORS;

export const CURRENCY = "MAD";
export const formatMoney = (n: number) => `${n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${CURRENCY}`;

export const ORDER_STATUS_LABEL: Record<string, string> = {
  pending: "En attente",
  paid: "Payée",
  delivered: "Livrée",
  cancelled: "Annulée",
};

export const AMAD_PRODUCT_TYPES = ["crewneck_sweatshirt", "hooded_sweatshirt", "polo", "tshirt", "pin"] as const;
export type AmadProductType = (typeof AMAD_PRODUCT_TYPES)[number];

export const AMAD_PRODUCT_LABEL: Record<AmadProductType, string> = {
  crewneck_sweatshirt: "Pull sans capuche",
  hooded_sweatshirt: "Pull avec capuche",
  polo: "Polo",
  tshirt: "T-shirt",
  pin: "Pin",
};

export const AMAD_CLOTHING_SIZES = ["S", "M", "L", "XL", "XXL", "3XL"] as const;
export const AMAD_PIN_SIZE = "unique" as const;
export const amadSizesForType = (type: AmadProductType): readonly string[] =>
  type === "pin" ? [AMAD_PIN_SIZE] : AMAD_CLOTHING_SIZES;

export const isAmadProductType = (value: string): value is AmadProductType =>
  AMAD_PRODUCT_TYPES.includes(value as AmadProductType);

export const AMAD_LOGO_URL = "/__l5e/assets-v1/517c8314-2d26-4244-8c2b-44999f82e17a/amad-logo.png";
