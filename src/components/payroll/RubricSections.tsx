import { Info, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";

import { findRubric, incidenceLabels, type RubricDefinition } from "@/calculations/rubricas";
import type { DiscountItem, EarningItem } from "@/calculations/salary";
import { InfoModal } from "@/components/common/InfoModal";
import { RubricSelector } from "@/components/common/RubricSelector";
import { MoneyInput } from "@/components/form/MoneyInput";
import { NumberField } from "@/components/form/NumberField";
import { SelectField } from "@/components/form/SelectField";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { formatCurrency } from "@/lib/format";
import { DEFAULT_MONTHLY_HOURS } from "@/calculations/salary";
import { HOURLY_RUBRIC_FACTORS, computeHourlyAmount, isHourlyRubric } from "@/calculations/rubricas/hourly";

export function newRubricId() {
  return Math.random().toString(36).slice(2, 9);
}

export function earningFromRubric(rubric: RubricDefinition): EarningItem {
  return {
    id: newRubricId(),
    description: rubric.name,
    amount: 0,
    inss: rubric.incidence.inss,
    irrf: rubric.incidence.irrf,
    fgts: rubric.incidence.fgts,
    rubricId: rubric.id,
    ...(isHourlyRubric(rubric.id) ? { hours: "" } : {}),
  };
}

export function customEarning(): EarningItem {
  return {
    id: newRubricId(),
    description: "",
    amount: 0,
    inss: true,
    irrf: true,
    fgts: true,
    overridden: true,
  };
}

export function discountFromRubric(rubric: RubricDefinition): DiscountItem {
  return {
    id: newRubricId(),
    description: rubric.name,
    amount: 0,
    irrfDeductible: rubric.incidence.irrfDeductible ?? false,
    rubricId: rubric.id,
    ...(rubric.id === "falta"
      ? { absence: { days: 1, type: "dia" as const, discountDsr: false } }
      : {}),
  };
}

export function customDiscount(): DiscountItem {
  return {
    id: newRubricId(),
    description: "",
    amount: 0,
    irrfDeductible: false,
    overridden: true,
  };
}

function IncidenceInfo({ rubric }: { rubric: RubricDefinition | null }) {
  if (!rubric) return null;
  return (
    <InfoModal
      trigger={
        <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs">
          <Info className="size-3.5" />
          Ver incidências
        </Button>
      }
      title={rubric.name}
      description={rubric.description}
    >
      <p>{rubric.incidenceNote}</p>
      {rubric.esocialNature ? (
        <p className="text-xs">Natureza (eSocial): {rubric.esocialNature}</p>
      ) : null}
      {rubric.sourceLabel ? <p className="text-xs">ⓘ Fonte: {rubric.sourceLabel}</p> : null}
      <p className="text-xs">
        A incidência pode depender da natureza específica da verba e da situação do trabalhador.
        Esta informação é de apoio e não substitui análise do caso concreto.
      </p>
    </InfoModal>
  );
}

function ItemHeader({
  title,
  subtitle,
  amountLabel,
  expanded,
  onToggle,
  onRemove,
  removeLabel,
}: {
  title: string;
  subtitle: string;
  amountLabel: string;
  expanded: boolean;
  onToggle: () => void;
  onRemove: () => void;
  removeLabel: string;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{title}</p>
        <p className="text-xs text-muted-foreground">{subtitle}</p>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <span className="text-numeric text-sm font-semibold">{amountLabel}</span>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={expanded ? "Fechar edição" : "Editar"}
          onClick={onToggle}
        >
          <Pencil className="size-4" />
        </Button>
        <Button type="button" variant="ghost" size="icon" aria-label={removeLabel} onClick={onRemove}>
          <Trash2 className="size-4" />
        </Button>
      </div>
    </div>
  );
}

/** Lista compacta de proventos + seletor em dropdown. */
export function EarningsSection({
  items,
  referenceDate,
  advanced,
  baseSalary = 0,
  monthlyHours = DEFAULT_MONTHLY_HOURS,
  onAdd,
  onUpdate,
  onRemove,
}: {
  items: EarningItem[];
  referenceDate: string;
  advanced: boolean;
  baseSalary?: number;
  monthlyHours?: number;
  onAdd: (item: EarningItem) => void;
  onUpdate: (id: string, patch: Partial<EarningItem>) => void;
  onRemove: (id: string) => void;
}) {
  const [expanded, setExpanded] = useState<string[]>([]);
  const toggle = (id: string) =>
    setExpanded((current) =>
      current.includes(id) ? current.filter((each) => each !== id) : [...current, id],
    );

  const add = (item: EarningItem) => {
    onAdd(item);
    setExpanded((current) => [...current, item.id]);
  };

  return (
    <section className="space-y-3">
      <h3 className="text-sm font-semibold">Proventos</h3>

      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhuma rubrica adicional. O salário base já incide INSS, IRRF e FGTS.
        </p>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => {
            const rubric = item.rubricId ? findRubric(item.rubricId) : null;
            const isOpen = expanded.includes(item.id);
            const hourly = isHourlyRubric(item.rubricId) && item.hours !== undefined;
            const hourlyAmount = hourly
              ? (computeHourlyAmount(item.rubricId!, item.hours, baseSalary, monthlyHours) ?? 0)
              : item.amount;
            return (
              <li key={item.id} className="rounded-lg border border-border p-3">
                <ItemHeader
                  title={item.description || "Rubrica personalizada"}
                  subtitle={`Incidências: ${incidenceLabels(item).join(" · ") || "nenhuma"}`}
                  amountLabel={formatCurrency(hourlyAmount)}
                  expanded={isOpen}
                  onToggle={() => toggle(item.id)}
                  onRemove={() => onRemove(item.id)}
                  removeLabel="Remover rubrica"
                />

                {isOpen ? (
                  <div className="mt-3 space-y-3">
                    {rubric && !advanced ? null : (
                      <Input
                        aria-label="Descrição da rubrica"
                        placeholder="Descrição (ex.: triênio)"
                        value={item.description}
                        onChange={(event) => onUpdate(item.id, { description: event.target.value })}
                      />
                    )}
                    <div className="grid gap-3 sm:grid-cols-[9rem_1fr]">
                      {hourly ? (
                        <Input
                          id={`provento-${item.id}`}
                          aria-label="Quantidade de horas (HH:MM)"
                          placeholder="HH:MM"
                          inputMode="numeric"
                          className="text-numeric text-right"
                          value={item.hours ?? ""}
                          onChange={(event) =>
                            onUpdate(item.id, { hours: event.target.value.replace(/[^\d:]/g, "") })
                          }
                        />
                      ) : (
                        <MoneyInput
                          id={`provento-${item.id}`}
                          label=""
                          value={item.amount}
                          onChange={(value) => onUpdate(item.id, { amount: value })}
                        />
                      )}
                      <div className="self-center">
                        <IncidenceInfo rubric={rubric} />
                      </div>
                    </div>
                    {hourly ? (
                      <p className="text-numeric text-xs text-muted-foreground">
                        Valor da hora: {formatCurrency(monthlyHours > 0 ? baseSalary / monthlyHours : 0)}{" "}
                        ({formatCurrency(baseSalary)} ÷ {monthlyHours} h) · Regra:{" "}
                        {HOURLY_RUBRIC_FACTORS[item.rubricId!]!.rule} · {item.hours || "00:00"} h ={" "}
                        <span className="font-semibold text-foreground">{formatCurrency(hourlyAmount)}</span>
                      </p>
                    ) : null}

                    {advanced ? (
                      <div className="flex flex-wrap gap-4">
                        {(["inss", "irrf", "fgts"] as const).map((field) => (
                          <label
                            key={field}
                            className="flex items-center gap-2 text-sm text-muted-foreground"
                          >
                            <Checkbox
                              checked={item[field]}
                              onCheckedChange={(checked) =>
                                onUpdate(item.id, { [field]: checked === true, overridden: true })
                              }
                            />
                            Incide {field.toUpperCase()}
                          </label>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <RubricSelector
        kind="earning"
        referenceDate={referenceDate}
        onSelect={(rubric) => add(earningFromRubric(rubric))}
        onSelectCustom={() => add(customEarning())}
        placeholder="Pesquisar rubrica (ex.: grat, hora)"
      />
    </section>
  );
}

/** Lista compacta de descontos + seletor em dropdown. */
export function DiscountsSection({
  items,
  referenceDate,
  advanced,
  onAdd,
  onUpdate,
  onRemove,
}: {
  items: DiscountItem[];
  referenceDate: string;
  advanced: boolean;
  onAdd: (item: DiscountItem) => void;
  onUpdate: (id: string, patch: Partial<DiscountItem>) => void;
  onRemove: (id: string) => void;
}) {
  const [expanded, setExpanded] = useState<string[]>([]);
  const toggle = (id: string) =>
    setExpanded((current) =>
      current.includes(id) ? current.filter((each) => each !== id) : [...current, id],
    );

  const add = (item: DiscountItem) => {
    onAdd(item);
    setExpanded((current) => [...current, item.id]);
  };

  return (
    <section className="space-y-3">
      <h3 className="text-sm font-semibold">Descontos</h3>

      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhum desconto informado (falta, plano de saúde, vale-transporte, pensão...).
        </p>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => {
            const rubric = item.rubricId ? findRubric(item.rubricId) : null;
            const isOpen = expanded.includes(item.id);
            return (
              <li key={item.id} className="rounded-lg border border-border p-3">
                <ItemHeader
                  title={item.description || "Desconto personalizado"}
                  subtitle={item.absence ? "Cálculo automático (falta)" : "Valor manual"}
                  amountLabel={item.absence ? `${item.absence.days} dia(s)` : formatCurrency(item.amount)}
                  expanded={isOpen}
                  onToggle={() => toggle(item.id)}
                  onRemove={() => onRemove(item.id)}
                  removeLabel="Remover desconto"
                />

                {isOpen ? (
                  <div className="mt-3 space-y-3">
                    {rubric ? null : (
                      <Input
                        aria-label="Descrição do desconto"
                        placeholder="Descrição (ex.: plano de saúde)"
                        value={item.description}
                        onChange={(event) => onUpdate(item.id, { description: event.target.value })}
                      />
                    )}
                    <IncidenceInfo rubric={rubric} />

                    {item.absence ? (
                      <div className="space-y-3">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <NumberField
                            id={`falta-dias-${item.id}`}
                            label="Quantidade de dias de falta"
                            value={item.absence.days}
                            onChange={(value) =>
                              onUpdate(item.id, { absence: { ...item.absence!, days: value } })
                            }
                          />
                          <SelectField
                            id={`falta-tipo-${item.id}`}
                            label="Tipo"
                            value={item.absence.type ?? "dia"}
                            onChange={(value) =>
                              onUpdate(item.id, {
                                absence: { ...item.absence!, type: value as "dia" | "horas" },
                              })
                            }
                            options={[
                              { value: "dia", label: "Dia completo" },
                              { value: "horas", label: "Horas (em breve)" },
                            ]}
                          />
                        </div>
                        {item.absence.type === "horas" ? (
                          <p className="text-xs text-muted-foreground">
                            O cálculo de falta em horas está em desenvolvimento; nesta versão o
                            desconto considera dias completos.
                          </p>
                        ) : null}
                        <label className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Checkbox
                            checked={item.absence.discountDsr}
                            onCheckedChange={(checked) =>
                              onUpdate(item.id, {
                                absence: { ...item.absence!, discountDsr: checked === true },
                              })
                            }
                          />
                          Descontar DSR referente à falta
                        </label>
                        {advanced ? (
                          <NumberField
                            id={`falta-dsr-${item.id}`}
                            label="DSRs a descontar (opcional)"
                            value={item.absence.dsrDays ?? 0}
                            onChange={(value) =>
                              onUpdate(item.id, { absence: { ...item.absence!, dsrDays: value } })
                            }
                            hint="Deixe 0 para usar o parâmetro padrão da regra."
                          />
                        ) : null}
                      </div>
                    ) : (
                      <div className="grid gap-3 sm:grid-cols-[9rem_1fr]">
                        <MoneyInput
                          id={`desconto-${item.id}`}
                          label=""
                          value={item.amount}
                          onChange={(value) => onUpdate(item.id, { amount: value })}
                        />
                        {advanced || !rubric ? (
                          <label className="flex items-center gap-2 text-sm text-muted-foreground">
                            <Checkbox
                              checked={item.irrfDeductible}
                              onCheckedChange={(checked) =>
                                onUpdate(item.id, {
                                  irrfDeductible: checked === true,
                                  overridden: true,
                                })
                              }
                            />
                            Dedutível para IRRF
                          </label>
                        ) : (
                          <p className="self-center text-xs text-muted-foreground">
                            {item.irrfDeductible
                              ? "Dedutível da base do IRRF."
                              : "Não reduz a base do IRRF."}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <RubricSelector
        kind="discount"
        referenceDate={referenceDate}
        onSelect={(rubric) => add(discountFromRubric(rubric))}
        onSelectCustom={() => add(customDiscount())}
        placeholder="Pesquisar desconto (ex.: falta, plano, pensão)"
      />
    </section>
  );
}
