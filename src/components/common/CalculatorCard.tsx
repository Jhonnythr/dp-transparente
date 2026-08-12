import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import { StatusBadge } from "@/components/common/StatusBadge";
import type { CalculatorMeta } from "@/config/calculators";

export function CalculatorCard({ calculator }: { calculator: CalculatorMeta }) {
  return (
    <Link
      to={calculator.path}
      className="group flex h-full flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-5 shadow-card transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-lift"
    >
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-base font-semibold">{calculator.title}</h3>
          <StatusBadge status={calculator.status} />
        </div>
        <p className="text-sm text-muted-foreground">{calculator.description}</p>
      </div>
      <span className="inline-flex items-center gap-1.5 text-sm font-medium text-primary">
        Abrir calculadora
        <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}
