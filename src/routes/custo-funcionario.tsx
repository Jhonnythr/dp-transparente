import { createFileRoute } from "@tanstack/react-router";

import { InfoCard } from "@/components/common/InfoCard";
import { CalculatorLayout } from "@/components/layout/CalculatorLayout";
import { getCalculatorMeta } from "@/config/calculators";

const title = "Custo do funcionário para a empresa: mensal e anual | CalculaDP";
const description =
  "Descubra o custo real de um funcionário para a empresa, somando salário, encargos, FGTS, férias, 13º e benefícios. Módulo em breve.";

export const Route = createFileRoute("/custo-funcionario")({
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
  component: EmployerCostPage,
});

function EmployerCostPage() {
  return (
    <CalculatorLayout
      calculator={getCalculatorMeta("custo-funcionario")!}
      aside={
        <InfoCard tone="accent" title="O que esta calculadora fará">
          Custo mensal e anual do funcionário: salário, encargos patronais, FGTS, provisões de
          férias e 13º e benefícios concedidos pela empresa.
        </InfoCard>
      }
      pendingDetail="A calculadora de custo do funcionário depende das tabelas de encargos, que serão cadastradas em uma etapa posterior."
    />
  );
}
