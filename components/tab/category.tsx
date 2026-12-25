import {
  BedDouble,
  Car,
  Coffee,
  Plane,
  Receipt,
  ShoppingBag,
  Ticket,
  UtensilsCrossed,
  Zap,
  type LucideIcon,
} from "lucide-react";

export interface Category {
  icon: LucideIcon;
  /** Tile background and icon colour. */
  tone: string;
}

const categories: { match: RegExp; category: Category }[] = [
  {
    match: /coffee|caf[eé]|starbucks|milk ?tea|boba|drinks?|beer|alak|wine|\bbar\b/,
    category: { icon: Coffee, tone: "bg-amber-500/14 text-amber-700 dark:text-amber-300" },
  },
  {
    match:
      /food|lunch|dinner|breakfast|brunch|meal|samgyup|resto|jollibee|mcdo|kfc|pizza|burger|\beat\b|kain|ulam|grill|bbq|snack|merienda|lechon|buffet|sushi|ramen|chicken/,
    category: { icon: UtensilsCrossed, tone: "bg-orange-500/14 text-orange-600 dark:text-orange-300" },
  },
  {
    match:
      /grab|taxi|\bgas\b|fuel|toll|parking|fare|\bbus\b|jeep|train|mrt|lrt|angkas|joyride|\bvan\b|boat|ferry|car rental/,
    category: { icon: Car, tone: "bg-teal-500/14 text-teal-700 dark:text-teal-300" },
  },
  {
    match: /flight|plane|airfare|airport|cebu pac|airasia|\bpal\b|terminal fee|travel tax/,
    category: { icon: Plane, tone: "bg-sky-500/14 text-sky-700 dark:text-sky-300" },
  },
  {
    match: /hotel|airbnb|resort|\broom\b|stay|lodging|\brent\b|bnb|condo|cabin|villa/,
    category: { icon: BedDouble, tone: "bg-violet-500/14 text-violet-700 dark:text-violet-300" },
  },
  {
    match: /bill|electric|meralco|water|wifi|internet|\bload\b|utilit|netflix|spotify|subscription/,
    category: { icon: Zap, tone: "bg-yellow-500/16 text-yellow-700 dark:text-yellow-300" },
  },
  {
    match: /movie|cinema|ktv|karaoke|videoke|game|concert|entrance|tour|ticket|museum|park/,
    category: { icon: Ticket, tone: "bg-pink-500/14 text-pink-700 dark:text-pink-300" },
  },
  {
    match: /grocer|market|palengke|supplies|shop|mall|materials|hardware|sandpaper|print|gift|pasalubong|lazada|shopee/,
    category: { icon: ShoppingBag, tone: "bg-blue-500/14 text-blue-700 dark:text-blue-300" },
  },
];

const fallback: Category = {
  icon: Receipt,
  tone: "bg-brand-500/12 text-brand-600 dark:bg-brand-500/20 dark:text-brand-200",
};

/** A best guess at what an expense was for, from its title. */
export function categoryFor(title: string): Category {
  const text = title.toLowerCase();
  return categories.find((c) => c.match.test(text))?.category ?? fallback;
}
