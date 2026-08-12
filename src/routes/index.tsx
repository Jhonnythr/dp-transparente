import { Link, createFileRoute } from "@tanstack/react-router";
import { BadgeCheck, Layers, LockOpen, ShieldCheck } from "lucide-react";

import { CalculatorCard } from "@/components/common/CalculatorCard";
import { InfoCard } from "@/components/common/InfoCard";
import { Button } from "@/components/ui/button";
import { calculators } from "@/config/calculators";

const title = "Calculadora de Departamento Pessoal | CalculaDP";
const description =
  "Calculadora gratuita de folha de pagamento, INSS, IRRF, FGTS, férias, 13º salário e custo do funcionário. Cálculo trabalhista simples e transparente, sem cadastro.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      {
        name: "keywords",
        content:
          "calculadora de salário, cálculo de INSS, cálculo de IRRF, calculadora de folha de pagamento, cálculo trabalhista, calculadora de Departamento Pessoal",
      },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

const pillars = [
  {
    icon: LockOpen,
    title: "Sem login e sem cadastro",
    text: "Ferramenta pública e gratuita. Basta abrir e calcular.",
  },
  {
    icon: ShieldCheck,
    title: "Regras por vigência",
    text: "Cada cálculo indica qual tabela legal foi utilizada e seu período de vigência.",
  },
  {
    icon: Layers,
    title: "Memória de cálculo",
    text: "Você vê passo a passo de onde veio cada valor, faixa por faixa.",
  },
  {
    icon: BadgeCheck,
    title: "Sem números inventados",
    text: "Enquanto uma fórmula não estiver implementada, nada é estimado.",
  },
];

function HomePage() {
  return (
    <>
      <section className="bg-hero text-primary-foreground">
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] opacity-80">
            CalculaDP · Departamento Pessoal
          </p>
          <h1 className="mt-4 max-w-3xl text-4xl font-semibold leading-tight sm:text-5xl">
            Calculadora de Departamento Pessoal
          </h1>
          <p className="mt-5 max-w-2xl text-base opacity-90 sm:text-lg">
            Calcule salários, descontos, encargos e outros valores trabalhistas de forma simples
            e transparente.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" variant="secondary">
              <Link to="/folha">Calcular folha de pagamento</Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-primary-foreground/40 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
            >
              <Link to="/calculadoras">Ver todas as calculadoras</Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {pillars.map((pillar) => (
            <div key={pillar.title} className="rounded-xl border border-border bg-card p-5 shadow-card">
              <pillar.icon className="size-5 text-primary" />
              <p className="mt-3 text-sm font-semibold">{pillar.title}</p>
              <p className="mt-1 text-sm text-muted-foreground">{pillar.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 pb-8 sm:px-6">
        <h2 className="text-2xl font-semibold sm:text-3xl">Principais calculadoras</h2>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Os módulos são liberados progressivamente. Calculadoras marcadas como “Em breve” ainda
          não produzem resultados.
        </p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {calculators.map((calculator) => (
            <CalculatorCard key={calculator.id} calculator={calculator} />
          ))}
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
        <InfoCard tone="accent" title="Em que fase o CalculaDP está?">
          Esta é a fundação do projeto: navegação, componentes, motor de cálculo e a camada de
          regras legais por vigência já estão preparados. As fórmulas de INSS, IRRF, FGTS, folha,
          férias, 13º, custo do funcionário e rescisão serão implementadas nas próximas etapas,
          sempre com memória de cálculo e indicação da tabela aplicada.
        </InfoCard>
      </section>
    </>
  );
}
