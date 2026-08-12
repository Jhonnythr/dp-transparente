import { createFileRoute } from "@tanstack/react-router";

import { InfoCard } from "@/components/common/InfoCard";
import { CalculatorLayout } from "@/components/layout/CalculatorLayout";
import { getCalculatorMeta } from "@/config/calculators";

const title = "Calculadora de rescisão trabalhista | CalculaDP";
const description =
  "Cálculo de rescisão trabalhista por tipo de desligamento, com aviso prévio, saldo de salário, férias e 13º proporcionais. Módulo em breve.";

export const Route = createFileRoute("/rescisao")({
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
  component: TerminationPage,
});

function TerminationPage() {
  return (
    <CalculatorLayout
      calculator={getCalculatorMeta("rescisao")!}
      aside={
        <InfoCard tone="accent" title="O que esta calculadora fará">
          Rescisão por tipo de desligamento (sem justa causa, com justa causa, pedido de demissão,
          acordo mútuo e término de experiência), com aviso prévio, saldo de salário, férias e 13º
          proporcionais, FGTS e multa.
        </InfoCard>
      }
      pendingDetail="A calculadora de rescisão é o módulo mais sensível do projeto e será implementada após as demais, para garantir precisão."
    />
  );
}
