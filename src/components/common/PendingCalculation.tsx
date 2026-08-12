import { Construction } from "lucide-react";

import { NOT_IMPLEMENTED_MESSAGE } from "@/calculations/types";
import { InfoCard } from "@/components/common/InfoCard";

/**
 * Estado exibido enquanto uma calculadora não possui fórmula implementada.
 * Nunca exibe números fictícios.
 */
export function PendingCalculation({
  message = NOT_IMPLEMENTED_MESSAGE,
  detail,
}: {
  message?: string | undefined;
  detail?: string | undefined;
}) {
  return (
    <InfoCard tone="warning" title={message} icon={<Construction className="size-5" />}>
      {detail ??
        "As fórmulas e as tabelas legais vigentes serão implementadas nas próximas etapas do projeto. Nenhum valor é estimado ou simulado até então."}
    </InfoCard>
  );
}
