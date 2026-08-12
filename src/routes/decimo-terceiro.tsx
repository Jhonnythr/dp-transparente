import { createFileRoute } from "@tanstack/react-router";

import { InfoCard } from "@/components/common/InfoCard";
import { CalculatorLayout } from "@/components/layout/CalculatorLayout";
import { getCalculatorMeta } from "@/config/calculators";

const title = "Calculadora de 13º salário (décimo terceiro) | CalculaDP";
const description =
  "Cálculo do 13º salário: primeira parcela, segunda parcela e valor proporcional aos meses trabalhados. Módulo em breve no CalculaDP.";

export const Route = createFileRoute("/decimo-terceiro")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ThirteenthPage,
});

function ThirteenthPage() {
  return (
    <CalculatorLayout
      calculator={getCalculatorMeta("decimo-terceiro")!}
      aside={
        <InfoCard tone="accent" title="O que esta calculadora fará">
          13º integral e proporcional, divisão entre primeira e segunda parcela e os descontos
          legais incidentes na parcela final.
        </InfoCard>
      }
      pendingDetail="A calculadora de 13º salário está planejada para uma etapa posterior."
    />
  );
}
