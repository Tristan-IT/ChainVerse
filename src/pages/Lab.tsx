import { Button } from "@/components/ui/button";
import { useI18n } from "@/context/i18n-context";
import { CircuitBoard, Rocket, Globe2, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import type { ComponentType } from "react";

type LabSection = {
  icon: ComponentType<{ className?: string }>;
  title: string;
  description: string;
  cta: { label: string; href: string; external?: boolean };
};

const LabPage = () => {
  const { t } = useI18n();

  const sections: LabSection[] = [
    {
      icon: CircuitBoard,
      title: t("lab.section.emulator.title"),
      description: t("lab.section.emulator.desc"),
      cta: {
        label: t("lab.section.emulator.cta"),
        href: "https://docs.onflow.org/tools/emulator",
        external: true,
      },
    },
    {
      icon: Rocket,
      title: t("lab.section.deployment.title"),
      description: t("lab.section.deployment.desc"),
      cta: {
        label: t("lab.section.deployment.cta"),
        href: "https://docs.onflow.org/flow-cli/",
        external: true,
      },
    },
    {
      icon: Globe2,
      title: t("lab.section.integration.title"),
      description: t("lab.section.integration.desc"),
      cta: {
        label: t("lab.section.integration.cta"),
        href: "https://docs.onflow.org/partners/",
        external: true,
      },
    }
  ];

  return (
    <div className="max-w-5xl mx-auto py-16 px-6 space-y-12">
      <div className="text-center space-y-4">
        <h1 className="text-4xl md:text-5xl font-bold">{t("lab.heading")}</h1>
        <p className="text-lg text-muted-foreground max-w-3xl mx-auto">
          {t("lab.subheading")}
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {sections.map((section) => (
          <div key={section.title} className="crypto-card p-6 space-y-4">
            <div className="flex items-start gap-3">
              <section.icon className="h-6 w-6 text-secondary" aria-hidden="true" />
              <div>
                <h2 className="text-xl font-semibold">{section.title}</h2>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {section.description}
                </p>
              </div>
            </div>
            {section.cta.external ? (
              <Button asChild variant="secondary" className="justify-between">
                <a
                  href={section.cta.href}
                  target="_blank"
                  rel="noreferrer"
                >
                  <span>{section.cta.label}</span>
                  <ArrowRight className="ml-2 h-4 w-4" />
                </a>
              </Button>
            ) : (
              <Button asChild variant="secondary" className="justify-between">
                <Link to={section.cta.href}>
                  <span>{section.cta.label}</span>
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            )}
          </div>
        ))}
      </div>

      <div className="text-center">
        <Button asChild variant="outline" className="px-8 py-4 text-base">
          <Link to="/learn">
            {t("lab.backToRoadmap")}
          </Link>
        </Button>
      </div>
    </div>
  );
};

export default LabPage;
