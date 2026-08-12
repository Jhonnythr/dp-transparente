import type { ReactNode } from "react";

import { CalculationMemory } from "@/components/common/CalculationMemory";
import { PageHeader } from "@/components/common/PageHeader";
import { PendingCalculation } from "@/components/common/PendingCalculation";
import type { CalculatorMeta } from "@/config/calculators";

/**
 * Layout padrão de uma página de calculadora:
 * formulário (entradas) → resultado → memória de cálculo.
 * Quando a fórmula ainda não existe, o slot de resultado mostra o aviso de
 * cálculo em desenvolvimento — nunca valores fictícios.
 */
export function CalculatorLayout({
  calculator,
  form,
  result,
  aside,
  memory,
  pendingDetail,
}: {
  calculator: CalculatorMeta;
  form?: ReactNode;
  result?: ReactNode;
  aside?: ReactNode;
  memory?: ReactNode;
  pendingDetail?: string;
}) {
  return (
    <>
      <PageHeader
        eyebrow={calculator.category}
        title={calculator.title}
        description={calculator.description}
        status={calculator.status}
      />

      <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[1.1fr_0.9fr]">
        <section aria-label="Dados de entrada" className="space-y-6">
          {form ?? (
            <div className="rounded-xl border border-dashed border-border bg-card p-6 text-sm text-muted-foreground">
              O formulário desta calculadora será montado com os componentes reutilizáveis do
              projeto na próxima etapa.
            </div>
          )}
          {aside}
        </section>

        <section aria-label="Resultado" className="space-y-6">
          {result ?? <PendingCalculation detail={pendingDetail} />}
          {memory ?? <CalculationMemory />}
        </section>
      </div>
    </>
  );
}
