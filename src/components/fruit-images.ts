import apple from "@/assets/fruits/apple.webp";
import cherries from "@/assets/fruits/cherries.webp";
import grapes from "@/assets/fruits/grapes.webp";
import lemon from "@/assets/fruits/lemon.webp";
import mango from "@/assets/fruits/mango.webp";
import orange from "@/assets/fruits/orange.webp";
import strawberry from "@/assets/fruits/strawberry.webp";
import watermelon from "@/assets/fruits/watermelon.webp";
import type { FruitId } from "@/lib/fruit-party";

export const IMAGES: Record<FruitId, string> = {
  apple,
  cherries,
  grapes,
  lemon,
  mango,
  orange,
  strawberry,
  watermelon,
};

export const gold = (n: number) => n.toLocaleString("en-US");
