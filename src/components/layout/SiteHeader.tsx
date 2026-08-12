import { Link } from "@tanstack/react-router";
import { Calculator, Menu } from "lucide-react";
import { useState } from "react";

import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { calculatorCategories, calculatorsByCategory } from "@/config/calculators";
import { cn } from "@/lib/utils";

const mainLinks = [
  { label: "Início", to: "/" },
  { label: "Calculadoras", to: "/calculadoras" },
  { label: "Sobre", to: "/sobre" },
];

function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2.5">
      <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <Calculator className="size-5" />
      </span>
      <span className="font-display text-lg font-semibold tracking-tight">CalculaDP</span>
    </Link>
  );
}

export function SiteHeader() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface/90 backdrop-blur supports-[backdrop-filter]:bg-surface/75">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo />

        <nav aria-label="Navegação principal" className="hidden items-center gap-1 md:flex">
          {mainLinks.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              activeOptions={{ exact: link.to === "/" }}
              className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              activeProps={{ className: "bg-muted text-foreground" }}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden md:block">
          <Button asChild size="sm">
            <Link to="/folha">Calcular agora</Link>
          </Button>
        </div>

        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild className="md:hidden">
            <Button variant="outline" size="icon" aria-label="Abrir menu">
              <Menu className="size-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="w-[86vw] max-w-sm overflow-y-auto">
            <nav aria-label="Navegação" className="mt-8 flex flex-col gap-6">
              <div className="flex flex-col">
                {mainLinks.map((link) => (
                  <Link
                    key={link.to}
                    to={link.to}
                    onClick={() => setOpen(false)}
                    className="rounded-md px-3 py-2.5 text-base font-medium transition-colors hover:bg-muted"
                  >
                    {link.label}
                  </Link>
                ))}
              </div>

              {calculatorCategories.map((category) => (
                <div key={category}>
                  <p className="px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {category}
                  </p>
                  <div className="mt-1 flex flex-col">
                    {calculatorsByCategory(category).map((calculator) => (
                      <Link
                        key={calculator.id}
                        to={calculator.path}
                        onClick={() => setOpen(false)}
                        className={cn(
                          "flex items-center justify-between gap-2 rounded-md px-3 py-2.5 text-sm transition-colors hover:bg-muted",
                        )}
                      >
                        {calculator.shortTitle}
                        {calculator.status !== "available" ? (
                          <StatusBadge status={calculator.status} />
                        ) : null}
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </nav>
          </SheetContent>
        </Sheet>
      </div>

      <div className="hidden border-t border-border bg-surface md:block">
        <div className="mx-auto flex w-full max-w-6xl items-center gap-4 overflow-x-auto px-4 py-2 sm:px-6">
          {calculatorCategories.map((category) => (
            <div key={category} className="flex shrink-0 items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {category}
              </span>
              {calculatorsByCategory(category).map((calculator) => (
                <Link
                  key={calculator.id}
                  to={calculator.path}
                  className="flex items-center gap-1.5 rounded-md px-2 py-1 text-[13px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  activeProps={{ className: "bg-muted text-foreground" }}
                >
                  {calculator.shortTitle}
                  {calculator.status === "coming-soon" ? (
                    <span className="text-[10px] font-semibold uppercase text-accent-foreground/70">
                      em breve
                    </span>
                  ) : null}
                </Link>
              ))}
            </div>
          ))}
        </div>
      </div>
    </header>
  );
}
