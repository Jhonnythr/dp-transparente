import { createFileRoute } from "@tanstack/react-router";

import { CalculatorCard } from "@/components/common/CalculatorCard";
import { PageHeader } from "@/components/common/PageHeader";
import { calculatorCategories, calculatorsByCategory } from "@/config/calculators";

const title = "Calculadoras trabalhistas e de folha de pagamento | CalculaDP";
const description =
  "Lista completa das calculadoras do CalculaDP: folha de pagamento, salário líquido para bruto, férias, 13º salário, custo do funcionário e rescisão.";

export const Route = createFileRoute("/calculadoras")({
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
  component: CalculatorsPage,
});

function CalculatorsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Catálogo"
        title="Calculadoras"
        description="Todas as calculadoras de Departamento Pessoal do CalculaDP, organizadas por categoria."
      />

      <div className="mx-auto w-full max-w-6xl space-y-12 px-4 py-12 sm:px-6">
        {calculatorCategories.map((category) => (
          <section key={category}>
            <h2 className="text-xl font-semibold">{category}</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {calculatorsByCategory(category).map((calculator) => (
                <CalculatorCard key={calculator.id} calculator={calculator} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
