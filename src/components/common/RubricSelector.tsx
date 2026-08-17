import { Info, Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";

import { incidenceLabels, searchRubrics, type RubricDefinition, type RubricKind } from "@/calculations/rubricas";
import { InfoModal } from "@/components/common/InfoModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

/**
 * Seletor compacto de rubricas usado em TODAS as páginas do CalculaDP.
 * A biblioteca nunca fica aberta na página: ela vive dentro deste popover,
 * com pesquisa por nome, parte do nome e sinônimos.
 */
export function RubricSelector({
  kind,
  referenceDate,
  onSelect,
  onSelectCustom,
  label,
  placeholder,
}: {
  kind: RubricKind;
  referenceDate: string;
  onSelect: (rubric: RubricDefinition) => void;
  onSelectCustom?: () => void;
  label?: string;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const results = useMemo(
    () => searchRubrics(kind, query, referenceDate).slice(0, 40),
    [kind, query, referenceDate],
  );

  const triggerLabel = label ?? (kind === "earning" ? "Adicionar rendimento" : "Adicionar desconto");

  const close = () => {
    setOpen(false);
    setQuery("");
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
    >
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="sm">
          <Plus className="size-4" />
          {triggerLabel}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[22rem] p-0">
        <div className="relative border-b border-border p-2">
          <Search className="pointer-events-none absolute inset-y-0 left-4 my-auto size-4 text-muted-foreground" />
          <Input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={placeholder ?? "Pesquisar rubrica..."}
            aria-label={kind === "earning" ? "Pesquisar rendimento" : "Pesquisar desconto"}
            className="h-9 pl-8"
          />
        </div>

        <ul className="max-h-64 overflow-y-auto p-1">
          {results.map((rubric) => (
            <li key={rubric.id}>
              <div className="flex items-center justify-between gap-1 rounded-md px-2 py-1.5 hover:bg-muted">
                <button
                  type="button"
                  disabled={rubric.status === "coming-soon"}
                  className="min-w-0 flex-1 text-left disabled:opacity-50"
                  onClick={() => {
                    onSelect(rubric);
                    close();
                  }}
                >
                  <span className="block truncate text-sm font-medium">
                    {rubric.name}
                    {rubric.status === "coming-soon" ? (
                      <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                        Em breve
                      </span>
                    ) : null}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {incidenceLabels(rubric.incidence).join(" · ") || "Sem incidências"}
                  </span>
                </button>
                <InfoModal
                  trigger={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-7 shrink-0"
                      aria-label={`Ver incidências de ${rubric.name}`}
                    >
                      <Info className="size-4" />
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
                    Vigência das regras cadastradas: desde {rubric.startDate}
                    {rubric.endDate ? ` até ${rubric.endDate}` : " (atual)"}.
                  </p>
                  <p className="text-xs">
                    Esta informação é uma referência de apoio: a incidência pode depender da
                    natureza específica da verba e da situação do trabalhador.
                  </p>
                </InfoModal>
              </div>
            </li>
          ))}
          {results.length === 0 ? (
            <li className="px-2 py-3 text-sm text-muted-foreground">
              Nenhuma rubrica encontrada para “{query}”.
            </li>
          ) : null}
        </ul>

        {onSelectCustom ? (
          <div className="border-t border-border p-1">
            <button
              type="button"
              className="w-full rounded-md px-2 py-2 text-left text-sm font-medium hover:bg-muted"
              onClick={() => {
                onSelectCustom();
                close();
              }}
            >
              + Outra rubrica
            </button>
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
