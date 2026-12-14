import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  LayoutGrid,
  Loader2,
  Palette,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ApiError } from "@/lib/api";
import { ACCESS_PAGES, menuGroups } from "@/lib/menu-pages";
import { accessProfilesStore } from "@/lib/store";

const HERO_SVG = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 900 260'><defs><radialGradient id='a' cx='82%' cy='18%' r='60%'><stop offset='0%' stop-color='#818cf8' stop-opacity='0.34'/><stop offset='100%' stop-color='#0f172a' stop-opacity='0'/></radialGradient><radialGradient id='b' cx='14%' cy='90%' r='55%'><stop offset='0%' stop-color='#14b8a6' stop-opacity='0.28'/><stop offset='100%' stop-color='#0f172a' stop-opacity='0'/></radialGradient><pattern id='g' width='36' height='36' patternUnits='userSpaceOnUse'><path d='M 36 0 L 0 0 0 36' fill='none' stroke='rgba(255,255,255,0.06)' stroke-width='1'/></pattern></defs><rect width='900' height='260' fill='#020617'/><rect width='900' height='260' fill='url(#g)'/><rect width='900' height='260' fill='url(#a)'/><rect width='900' height='260' fill='url(#b)'/></svg>`,
)}")`;

const COLORS = [
  "oklch(0.6 0.18 260)",
  "oklch(0.65 0.18 25)",
  "oklch(0.62 0.16 155)",
  "oklch(0.7 0.18 340)",
  "oklch(0.65 0.14 230)",
  "oklch(0.7 0.15 70)",
  "oklch(0.6 0.2 295)",
  "oklch(0.65 0.15 190)",
];

const STEPS = [
  { id: 0, title: "Identidade", desc: "Nome, descrição e cor", icon: ShieldCheck },
  { id: 1, title: "Telas", desc: "Acesso por área do sistema", icon: LayoutGrid },
  { id: 2, title: "Revisão", desc: "Confirmar e criar", icon: CheckCircle2 },
] as const;

function defaultAccess() {
  return Object.fromEntries(ACCESS_PAGES.map((page) => [page, true])) as Record<string, boolean>;
}

export function CreateProfileWizard({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState(COLORS[0]!);
  const [access, setAccess] = useState<Record<string, boolean>>(defaultAccess);
  const [area, setArea] = useState(menuGroups[0]?.label ?? "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setStep(0);
    setName("");
    setDescription("");
    setColor(COLORS[0]!);
    setAccess(defaultAccess());
    setArea(menuGroups[0]?.label ?? "");
    setSaving(false);
  }, [open]);

  const openedCount = useMemo(
    () => ACCESS_PAGES.filter((page) => access[page]).length,
    [access],
  );

  const groups = useMemo(
    () =>
      menuGroups.map((group) => ({
        label: group.label,
        pages: group.items,
      })),
    [],
  );

  const current = groups.find((group) => group.label === area) ?? groups[0];
  const progress = Math.round(((step + 1) / STEPS.length) * 100);
  const canNext =
    step === 0 ? name.trim().length > 0
    : step === 1 ? openedCount > 0
    : name.trim().length > 0 && openedCount > 0;

  const togglePage = (path: string, value: boolean) => {
    setAccess((prev) => ({ ...prev, [path]: value }));
  };

  const toggleArea = (value: boolean) => {
    if (!current) return;
    setAccess((prev) => {
      const next = { ...prev };
      for (const page of current.pages) next[page.to] = value;
      return next;
    });
  };

  const submit = async () => {
    if (!canNext || saving) return;
    setSaving(true);
    try {
      const id = await accessProfilesStore.addProfile({
        id: "",
        name: name.trim(),
        description: description.trim(),
        color,
        access: defaultAccess(),
      });
      for (const page of ACCESS_PAGES) {
        if (!access[page]) accessProfilesStore.setAccess(id, page, false);
      }
      toast.success("Perfil criado com as telas selecionadas.");
      onCreated(id);
      onClose();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Não foi possível criar o perfil.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={(v) => { if (!v && !saving) onClose(); }}>
      <SheetContent side="right" className="w-full sm:max-w-[1040px] p-0 overflow-hidden gap-0 flex flex-col bg-background">
        <div
          className="relative shrink-0 bg-slate-950 text-white px-6 py-5 border-b border-white/10"
          style={{ backgroundImage: HERO_SVG, backgroundSize: "cover", backgroundPosition: "center" }}
        >
          <div className="flex flex-wrap items-start justify-between gap-4 pr-8">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 text-[11px] font-medium text-indigo-200">
                  <Sparkles className="h-3 w-3" /> Novo perfil
                </span>
                <Badge className="bg-white/10 text-slate-200 border border-white/15 hover:bg-white/10">
                  {openedCount}/{ACCESS_PAGES.length} telas
                </Badge>
              </div>
              <div className="flex items-center gap-3.5">
                <div
                  className="h-11 w-11 rounded-xl flex items-center justify-center text-white shrink-0 shadow-md ring-2 ring-white/20"
                  style={{ background: color }}
                >
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <SheetTitle className="text-xl sm:text-2xl font-bold text-white tracking-tight truncate">
                    {name.trim() || "Criar perfil de acesso"}
                  </SheetTitle>
                  <SheetDescription className="text-slate-300 text-sm mt-0.5 truncate">
                    Defina identidade e quais telas este perfil poderá abrir no sistema.
                  </SheetDescription>
                </div>
              </div>
            </div>
            <div className="text-right shrink-0 text-xs font-medium text-slate-300">
              Etapa {step + 1} de {STEPS.length} · {progress}%
            </div>
          </div>
          <div className="mt-4 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-400 to-teal-300 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          <aside className="w-full md:w-64 shrink-0 max-h-[30dvh] md:max-h-none border-b md:border-b-0 md:border-r border-border bg-muted/20 p-4 flex flex-col justify-between gap-4 overflow-y-auto">
            <nav className="space-y-1.5">
              <div className="px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Etapas do processo
              </div>
              {STEPS.map((s, i) => {
                const Icon = s.icon;
                const active = i === step;
                const done = i < step;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => { if (i <= step) setStep(i); }}
                    className={`w-full flex items-start gap-3 rounded-xl border p-2.5 text-left transition-all ${
                      active
                        ? "border-primary bg-primary/5 shadow-sm"
                        : done
                          ? "border-border/60 bg-background hover:bg-muted/40"
                          : "border-transparent hover:bg-muted/40"
                    }`}
                  >
                    <div
                      className={`h-8 w-8 shrink-0 rounded-lg flex items-center justify-center ${
                        active
                          ? "bg-primary text-primary-foreground"
                          : done
                            ? "bg-emerald-500/15 text-emerald-600"
                            : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {done ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                    </div>
                    <div className="min-w-0">
                      <div className={`text-sm font-medium leading-tight ${active ? "text-primary" : ""}`}>
                        {i + 1}. {s.title}
                      </div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">{s.desc}</div>
                    </div>
                  </button>
                );
              })}
            </nav>

            <div className="rounded-xl border border-border bg-card p-3.5 space-y-2 text-xs">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Resumo em tempo real
              </div>
              <Row label="Nome" value={name.trim() || "—"} />
              <Row label="Telas" value={`${openedCount}/${ACCESS_PAGES.length}`} />
              <Row label="Cor" value="Selecionada" swatch={color} />
            </div>
          </aside>

          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <div className="flex-1 min-h-0 overflow-y-auto p-6">
              {step === 0 && (
                <div className="space-y-5 max-w-2xl">
                  <div>
                    <h3 className="text-xl font-semibold">Identidade do perfil</h3>
                    <p className="text-sm text-muted-foreground mt-1">
                      Nome e descrição usados na equipe e no controle de acesso.
                    </p>
                  </div>
                  <div>
                    <Label className="text-xs uppercase tracking-wide text-muted-foreground">Nome</Label>
                    <Input
                      autoFocus
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ex.: Compras · Operacional"
                      className="mt-2 h-12 text-base"
                    />
                  </div>
                  <div>
                    <Label className="text-xs uppercase tracking-wide text-muted-foreground">Descrição</Label>
                    <Input
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Resumo do que este perfil pode fazer"
                      className="mt-2 h-11"
                    />
                  </div>
                  <div>
                    <Label className="text-xs uppercase tracking-wide text-muted-foreground flex items-center gap-1.5">
                      <Palette className="h-3.5 w-3.5" /> Cor do perfil
                    </Label>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {COLORS.map((item) => (
                        <button
                          key={item}
                          type="button"
                          onClick={() => setColor(item)}
                          aria-label={`Cor ${item}`}
                          className={`h-8 w-8 rounded-lg transition-all ${
                            color === item ? "ring-2 ring-offset-2 ring-primary scale-105" : "hover:scale-105"
                          }`}
                          style={{ backgroundColor: item }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {step === 1 && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="text-xl font-semibold">Telas liberadas</h3>
                      <p className="text-sm text-muted-foreground mt-1">
                        O perfil nasce com todas as telas; desligue o que não deve aparecer.
                      </p>
                    </div>
                    <Badge variant="outline">{openedCount} liberadas</Badge>
                  </div>

                  <div className="flex gap-1.5 overflow-x-auto pb-1">
                    {groups.map((group) => {
                      const enabledCount = group.pages.filter((page) => access[page.to]).length;
                      const active = group.label === current?.label;
                      return (
                        <button
                          key={group.label}
                          type="button"
                          onClick={() => setArea(group.label)}
                          className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                            active
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          {group.label} {enabledCount}/{group.pages.length}
                        </button>
                      );
                    })}
                  </div>

                  {current && (
                    <div className="flex items-center justify-between rounded-xl border border-border bg-muted/20 px-3 py-2">
                      <div className="text-sm font-medium">Área {current.label}</div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        Liberar área
                        <Switch
                          checked={current.pages.every((page) => access[page.to])}
                          onCheckedChange={toggleArea}
                          aria-label={`Liberar a área ${current.label}`}
                        />
                      </div>
                    </div>
                  )}

                  <div className="rounded-xl border border-border divide-y divide-border overflow-hidden">
                    {(current?.pages ?? []).map((page) => {
                      const Icon = page.icon;
                      const enabled = access[page.to] ?? false;
                      return (
                        <div
                          key={page.to}
                          className={`flex items-center gap-3 px-3 py-2.5 ${enabled ? "bg-card" : "bg-muted/30"}`}
                        >
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                              enabled ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                            }`}
                          >
                            <Icon className="h-4 w-4" />
                          </span>
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium">{page.label}</div>
                            <div className="text-[11px] text-muted-foreground truncate">{page.description}</div>
                          </div>
                          <Switch
                            checked={enabled}
                            onCheckedChange={(value) => togglePage(page.to, value)}
                            aria-label={`Acesso a ${page.label}`}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-5 max-w-2xl">
                  <div>
                    <h3 className="text-xl font-semibold">Revisão final</h3>
                    <p className="text-sm text-muted-foreground mt-1">
                      Confira antes de gravar o perfil no diretório.
                    </p>
                  </div>
                  <div className="rounded-xl border bg-card/40 p-5 space-y-4">
                    <div className="flex items-start gap-3">
                      <span
                        className="h-12 w-12 rounded-xl flex items-center justify-center text-white shrink-0"
                        style={{ backgroundColor: color }}
                      >
                        <ShieldCheck className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-base font-semibold">{name.trim() || "Sem nome"}</div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          {description.trim() || "Sem descrição"}
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Telas</div>
                        <div className="font-medium mt-0.5">{openedCount} de {ACCESS_PAGES.length}</div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Áreas com acesso</div>
                        <div className="font-medium mt-0.5">
                          {groups.filter((g) => g.pages.some((p) => access[p.to])).length} de {groups.length}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="shrink-0 border-t border-border bg-muted/10 px-6 py-4 flex flex-wrap items-center justify-between gap-3">
              <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
                Cancelar
              </Button>
              <div className="flex items-center gap-2">
                {step > 0 && (
                  <Button type="button" variant="outline" disabled={saving} onClick={() => setStep((s) => s - 1)}>
                    <ArrowLeft className="h-4 w-4 mr-1.5" />
                    Voltar
                  </Button>
                )}
                {step < STEPS.length - 1 ? (
                  <Button type="button" disabled={!canNext || saving} onClick={() => setStep((s) => s + 1)}>
                    Continuar
                    <ArrowRight className="h-4 w-4 ml-1.5" />
                  </Button>
                ) : (
                  <Button type="button" disabled={!canNext || saving} onClick={() => void submit()}>
                    {saving ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                        Criando…
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-4 w-4 mr-1.5" />
                        Criar perfil
                      </>
                    )}
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Row({ label, value, swatch }: { label: string; value: string; swatch?: string }) {
  return (
    <div className="flex justify-between gap-2 items-center">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium truncate max-w-[140px] text-right flex items-center gap-1.5">
        {swatch && <span className="h-3 w-3 rounded-sm shrink-0" style={{ backgroundColor: swatch }} />}
        {value}
      </span>
    </div>
  );
}
