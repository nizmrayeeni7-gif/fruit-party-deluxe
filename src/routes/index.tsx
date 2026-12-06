import { createFileRoute } from "@tanstack/react-router";

import { FruitParty } from "@/components/FruitParty";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Fruit Party" },
      {
        name: "description",
        content: "Pick your gold, pick a fruit and win up to 45 times your bet every round.",
      },
      { property: "og:title", content: "Fruit Party" },
      {
        property: "og:description",
        content: "Pick your gold, pick a fruit and win up to 45 times your bet every round.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return <FruitParty />;
}
