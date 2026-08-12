import { createFileRoute } from "@tanstack/react-router";

import { InfoCard } from "@/components/common/InfoCard";
import { CalculatorLayout } from "@/components/layout/CalculatorLayout";
import { getCalculatorMeta } from "@/config/calculators";

const title = "Calculadora de férias e 1/3 constitucional | CalculaDP";
const description =
  "Cálculo de férias com 1/3 constitucional, abono pecuniário e descontos legais. Módulo em breve no CalculaDP.";

export const Route = createFileRoute("/ferias")({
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
  component: VacationPage,
});

function VacationPage() {
  return (
    <CalculatorLayout
      calculator={getCalculatorMeta("ferias")!}
      aside={
        <InfoCard tone="accent" title="O que esta calculadora fará">
          Férias integrais ou proporcionais, 1/3 constitucional, abono pecuniário (venda de dias),
          adiantamento do 13º e descontos de INSS e IRRF sobre as férias.
        </InfoCard>
      }
      pendingDetail="A calculadora de férias está planejada para uma etapa posterior. Nenhum valor é exibido enquanto as regras não estiverem implementadas."
    />
  );
}
