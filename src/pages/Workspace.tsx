import { Button } from "@/components/ui/button";
import { useI18n } from "@/context/i18n-context";
import { Code2, Link2, Workflow, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import type { ComponentType } from "react";

type WorkspaceSection = {
  icon: ComponentType<{ className?: string }>;
  title: string;
  description: string;
  cta: { label: string; href: string; external?: boolean };
};

const WorkspacePage = () => {
  const { t } = useI18n();

  const sections: WorkspaceSection[] = [
    {
      icon: Code2,
      title: t("workspace.section.editor.title"),
      description: t("workspace.section.editor.desc"),
      cta: {
        label: t("workspace.section.editor.cta"),
        href: "https://stackblitz.com/github/onflow/cadence-examples",
        external: true,
      },
    },
    {
      icon: Link2,
      title: t("workspace.section.vscode.title"),
      description: t("workspace.section.vscode.desc"),
      cta: {
        label: t("workspace.section.vscode.cta"),
        href: "https://code.visualstudio.com/docs/remote/tunnels",
        external: true,
      },
    },
    {
      icon: Workflow,
      title: t("workspace.section.automation.title"),
      description: t("workspace.section.automation.desc"),
      cta: { label: t("workspace.section.automation.cta"), href: "/profile" },
    }
  ];

  return (
    <div className="max-w-5xl mx-auto py-16 px-6 space-y-12">
      <div className="text-center space-y-4">
        <h1 className="text-4xl md:text-5xl font-bold">{t("workspace.heading")}</h1>
        <p className="text-lg text-muted-foreground max-w-3xl mx-auto">
          {t("workspace.subheading")}
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {sections.map((section) => (
          <div key={section.title} className="crypto-card p-6 space-y-4">
            <div className="flex items-start gap-3">
              <section.icon className="h-6 w-6 text-accent" aria-hidden="true" />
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
            {t("workspace.backToRoadmap")}
          </Link>
        </Button>
      </div>
    </div>
  );
};

export default WorkspacePage;
