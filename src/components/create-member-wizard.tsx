import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  IdCard,
  KeyRound,
  Mail,
  MapPin,
  Palette,
  Pencil,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError } from "@/lib/api";
import { usersStore, useAccessProfiles, ACCESS_PAGES } from "@/lib/store";
import { useDirectory, type DirectoryRole, type DirectoryUser } from "@/lib/directory";
import { useBranches } from "@/lib/branches-live";

const HERO_BG_SVG =
  `url("data:image/svg+xml,%3Csvg width='800' height='260' viewBox='0 0 800 260' xmlns='http://www.w3.org/2000/svg'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0%25' y1='0%25' x2='100%25' y2='100%25'%3E%3Cstop offset='0%25' stop-color='%230b1220'/%3E%3Cstop offset='55%25' stop-color='%23131f36'/%3E%3Cstop offset='100%25' stop-color='%23172554'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='800' height='260' fill='url(%23g)'/%3E%3Ccircle cx='710' cy='30' r='160' fill='%236366f1' fill-opacity='0.14'/%3E%3Ccircle cx='120' cy='240' r='130' fill='%2314b8a6' fill-opacity='0.09'/%3E%3C/svg%3E")`;

const STEPS = [
  { id: 0, title: "Identidade", desc: "Nome, e-mail, cor e senha", icon: IdCard },
  { id: 1, title: "Perfil", desc: "Perfil de acesso e telas", icon: ShieldCheck },
  { id: 2, title: "Departamento", desc: "Área de atuação", icon: Building2 },
  { id: 3, title: "Filial", desc: "Unidade ou todas", icon: MapPin },
  { id: 4, title: "Revisão", desc: "Confirme e salve", icon: CheckCircle2 },
] as const;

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

const DEPARTMENTS = ["Operações", "Diretoria", "Financeiro", "TI", "Marketing", "RH", "Comercial", "Jurídico"];

const initialsOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "?";

const folded = (value: string) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

function roleFor(roles: DirectoryRole[], profileName: string, allBranches: boolean) {
  const name = folded(profileName);
  const preferred = name.includes("diretor")
    ? "diret"
    : name.includes("gerente")
      ? "geren"
      : name.includes("supervisor") || name.includes("estoqu")
        ? "estoqu"
        : "colabor";
  const named = (list: DirectoryRole[]) => list.find((role) => folded(role.name).includes(preferred));
  const assigned = roles.filter((role) => role.scope === "assigned");
  const global = roles.filter((role) => role.scope === "all");
  const fallback =
    named(assigned) ?? assigned.find((role) => folded(role.name).includes("colabor")) ?? assigned[0] ?? roles[0];
  if (allBranches && preferred === "diret") return named(global) ?? fallback;
  return fallback;
}

export function CreateMemberWizard({
  open,
  onClose,
  member = null,
}: {
  open: boolean;
  onClose: () => void;
  member?: DirectoryUser | null;
}) {
  const profiles = useAccessProfiles();
  const directory = useDirectory();
  const liveBranches = useBranches();
  const units = (liveBranches.length ? liveBranches.filter((branch) => branch.active) : directory.branches).map(
    (branch) => ({ id: branch.id, name: branch.name }),
  );
  const editing = Boolean(member?.id);

  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [color, setColor] = useState(COLORS[0]);
  const [profileId, setProfileId] = useState<string>(profiles[0]?.id ?? "");
  const [department, setDepartment] = useState(DEPARTMENTS[0]);
  const [branchChoice, setBranchChoice] = useState("all");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);

  const reset = () => {
    setStep(0);
    setName("");
    setEmail("");
    setColor(COLORS[0]);
    setProfileId(profiles[0]?.id ?? "");
    setDepartment(DEPARTMENTS[0]);
    setBranchChoice("all");
    setPassword("");
    setPasswordConfirm("");
    setShowPassword(false);
    setSaving(false);
  };

  useEffect(() => {
    if (!open) return;
    if (!member) {
      reset();
      return;
    }
    setStep(0);
    setName(member.name);
    setEmail(member.email);
    setColor(member.color || COLORS[0]);
    setProfileId(member.profileId || profiles[0]?.id || "");
    setDepartment(member.department || DEPARTMENTS[0]);
    setBranchChoice(member.seesAllBranches ? "all" : member.memberships[0]?.branchId || "all");
    setPassword("");
    setPasswordConfirm("");
    setShowPassword(false);
    setSaving(false);
  }, [open, member?.id]);

  const departmentOptions = department && !DEPARTMENTS.includes(department) ? [department, ...DEPARTMENTS] : DEPARTMENTS;
  const colorOptions = color && !COLORS.includes(color) ? [color, ...COLORS] : COLORS;

  const close = () => {
    reset();
    onClose();
  };

  const selectedProfile = profiles.find((p) => p.id === profileId) ?? profiles[0];
  const enabledPagesCount = selectedProfile
    ? ACCESS_PAGES.filter((page) => selectedProfile.access[page]).length
    : 0;
  const branchReady = branchChoice === "all" ? units.length > 0 : units.some((unit) => unit.id === branchChoice);
  const branchText =
    branchChoice === "all"
      ? "Todas as filiais"
      : units.find((unit) => unit.id === branchChoice)?.name ?? "Filial";
  const passwordValue = password.trim();
  const passwordOk = !passwordValue || (passwordValue.length >= 8 && passwordValue === passwordConfirm.trim());
  const passwordHint = !passwordValue
    ? editing
      ? "Deixe em branco para manter a senha atual."
      : "Se ficar vazio, o sistema gera uma senha temporária."
    : passwordValue.length < 8
      ? "A senha precisa ter ao menos 8 caracteres."
      : passwordValue !== passwordConfirm.trim()
        ? "A confirmação precisa ser igual à senha."
        : editing
          ? "A senha será atualizada ao salvar."
          : "Essa senha será usada no primeiro acesso.";

  const submit = async () => {
    if (saving || !name.trim() || !selectedProfile || !branchReady || !passwordOk) return;
    setSaving(true);
    try {
      const role = roleFor(directory.roles, selectedProfile.name, branchChoice === "all");
      const anchor = branchChoice === "all" ? units[0]?.id : branchChoice;
      if (!role || !anchor) {
        toast.error("Não foi possível definir a filial desse membro.");
        return;
      }
      const memberships = [{ branchId: anchor, roleId: role.id }];
      const payload = {
        name: name.trim(),
        email: email.trim() || `${name.trim().split(/\s+/)[0]?.toLowerCase()}@gruposorrisos.com.br`,
        role: selectedProfile.name,
        department,
        initials: initialsOf(name),
        color,
        profileId: selectedProfile.id,
        memberships,
        seesAllBranches: branchChoice === "all",
        ...(passwordValue ? { password: passwordValue } : {}),
      };
      if (editing && member) {
        await usersStore.updateUser({ ...payload, id: member.id }, { ...selectedProfile.access });
        toast.success(passwordValue ? "Membro e senha atualizados" : "Membro atualizado");
      } else {
        const temporary = await usersStore.addUser(
          { ...payload, id: `u_${Date.now().toString(36)}` },
          { ...selectedProfile.access },
        );
        toast.success(
          passwordValue
            ? "Membro cadastrado com a senha informada"
            : temporary
              ? `Membro cadastrado. Senha inicial: ${temporary}`
              : "Membro cadastrado",
        );
      }
      close();
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : editing
            ? "Não foi possível atualizar o membro."
            : "Não foi possível cadastrar o membro.",
      );
    } finally {
      setSaving(false);
    }
  };

  const canNext = step === 0 ? name.trim().length > 0 && passwordOk : step === 3 ? branchReady : true;
  const progress = Math.round(((step + 1) / STEPS.length) * 100);

  return (
    <Sheet open={open} onOpenChange={(next) => !next && close()}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-[960px] p-0 gap-0 flex flex-col overflow-hidden bg-background"
      >
        {/* Dark Hero Header */}
        <div
          className="relative shrink-0 px-6 pt-6 pb-5 text-white border-b border-white/10 bg-slate-950"
          style={{ backgroundImage: HERO_BG_SVG, backgroundSize: "cover", backgroundPosition: "center" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pr-10">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-indigo-500/20 text-indigo-200 border border-indigo-400/30 hover:bg-indigo-500/20">
                {editing ? <Pencil className="h-3 w-3 mr-1" /> : <Sparkles className="h-3 w-3 mr-1" />}
                {editing ? "Editar Membro" : "Novo Membro"}
              </Badge>
              {selectedProfile && (
                <Badge className="bg-white/10 text-slate-200 border border-white/15 hover:bg-white/10">
                  {selectedProfile.name}
                </Badge>
              )}
            </div>
            <span className="text-xs text-slate-300 font-medium">
              Etapa {step + 1} de {STEPS.length} · {progress}%
            </span>
          </div>

          <div className="mt-3 flex items-center gap-3.5">
            <div
              className="h-11 w-11 rounded-xl flex items-center justify-center text-white font-bold text-sm shrink-0 shadow-md ring-2 ring-white/20"
              style={{ background: color }}
            >
              {initialsOf(name)}
            </div>
            <div className="min-w-0">
              <SheetTitle className="text-xl sm:text-2xl font-bold text-white tracking-tight truncate">
                {name.trim() || (editing ? "Editar membro da equipe" : "Cadastrar novo membro")}
              </SheetTitle>
              <SheetDescription className="text-slate-300 text-sm mt-0.5 truncate">
                {editing
                  ? "Atualize dados de acesso, perfil, departamento e unidade vinculada."
                  : "Defina identidade, perfil de acesso, departamento e escopo de filiais."}
              </SheetDescription>
            </div>
          </div>

          <div className="mt-4 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-400 to-teal-400 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* Two-Column Body */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          {/* Left Navigation Rail */}
          <aside className="w-full md:w-[270px] shrink-0 max-h-[30dvh] md:max-h-none border-b md:border-b-0 md:border-r border-border bg-muted/20 p-4 flex flex-col justify-between gap-4 overflow-y-auto">
            <nav className="space-y-1.5">
              {STEPS.map((s) => {
                const Icon = s.icon;
                const isActive = s.id === step;
                const isDone = s.id < step;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStep(s.id)}
                    className={`w-full text-left rounded-xl px-3 py-2.5 transition-all flex items-start gap-3 border ${
                      isActive
                        ? "bg-background border-primary/40 shadow-sm text-foreground"
                        : isDone
                          ? "bg-background/60 border-transparent hover:border-border text-foreground"
                          : "border-transparent text-muted-foreground hover:bg-background/40"
                    }`}
                  >
                    <div
                      className={`mt-0.5 h-7 w-7 rounded-lg flex items-center justify-center shrink-0 ${
                        isActive
                          ? "bg-primary text-primary-foreground"
                          : isDone
                            ? "bg-emerald-500/15 text-emerald-600"
                            : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {isDone ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold leading-tight truncate">{s.title}</div>
                      <div className="text-xs text-muted-foreground mt-0.5 leading-snug">{s.desc}</div>
                    </div>
                  </button>
                );
              })}
            </nav>

            {/* Live Member Summary Card */}
            <div className="rounded-xl border border-border bg-background p-3.5 space-y-2.5 text-xs">
              <div className="font-semibold text-foreground uppercase tracking-wider text-[10px]">
                Resumo do cadastro
              </div>
              <div className="space-y-1.5 text-muted-foreground">
                <div className="flex justify-between gap-2">
                  <span>Perfil</span>
                  <span className="font-medium text-foreground truncate max-w-[140px]">
                    {selectedProfile?.name ?? "—"}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Departamento</span>
                  <span className="font-medium text-foreground truncate max-w-[140px]">{department}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Filial</span>
                  <span className="font-medium text-foreground truncate max-w-[140px]">{branchText}</span>
                </div>
                <div className="pt-1.5 border-t border-border flex justify-between gap-2">
                  <span>Telas liberadas</span>
                  <span className="font-semibold text-primary">
                    {enabledPagesCount} / {ACCESS_PAGES.length}
                  </span>
                </div>
              </div>
            </div>
          </aside>

          {/* Right Content Area */}
          <div className="flex-1 min-h-0 overflow-y-auto p-6">
            {step === 0 && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Identidade e credenciais</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Informe nome completo, e-mail corporativo, cor do avatar e senha de acesso.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="member-name">Nome completo *</Label>
                    <Input
                      id="member-name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ex.: Dra. Mariana Souza"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="member-email" className="flex items-center gap-1.5">
                      <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                      E-mail corporativo
                    </Label>
                    <Input
                      id="member-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="mariana@gruposorrisos.com.br"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="flex items-center gap-1.5">
                    <Palette className="h-3.5 w-3.5 text-muted-foreground" />
                    Cor do avatar
                  </Label>
                  <div className="flex flex-wrap gap-2.5">
                    {colorOptions.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setColor(c)}
                        className={`h-9 w-9 rounded-xl transition-all flex items-center justify-center ${
                          color === c ? "ring-2 ring-offset-2 ring-primary scale-105" : "opacity-80 hover:opacity-100"
                        }`}
                        style={{ background: c }}
                        aria-label={`Selecionar cor ${c}`}
                      >
                        {color === c && <Check className="h-4 w-4 text-white" />}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-card p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <KeyRound className="h-3.5 w-3.5" />
                      Senha de acesso
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
                    >
                      {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      {showPassword ? "Ocultar" : "Mostrar"}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="member-pass">{editing ? "Nova senha (opcional)" : "Senha inicial (opcional)"}</Label>
                      <Input
                        id="member-pass"
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Mínimo 8 caracteres"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="member-pass-confirm">Confirmar senha</Label>
                      <Input
                        id="member-pass-confirm"
                        type={showPassword ? "text" : "password"}
                        value={passwordConfirm}
                        onChange={(e) => setPasswordConfirm(e.target.value)}
                        placeholder="Repita a senha"
                      />
                    </div>
                  </div>
                  <p className={`text-xs ${passwordOk ? "text-muted-foreground" : "text-destructive"}`}>
                    {passwordHint}
                  </p>
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Perfil de acesso</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Define quais módulos e telas este membro poderá visualizar e operar.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {profiles.map((p) => {
                    const isSelected = selectedProfile?.id === p.id;
                    const count = ACCESS_PAGES.filter((page) => p.access[page]).length;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setProfileId(p.id)}
                        className={`text-left rounded-xl border p-4 transition-all ${
                          isSelected
                            ? "border-primary bg-primary/5 ring-1 ring-primary/30 shadow-sm"
                            : "border-border bg-card hover:border-primary/40 hover:bg-muted/30"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <div
                              className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                                isSelected ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                              }`}
                            >
                              <ShieldCheck className="h-4 w-4" />
                            </div>
                            <div>
                              <div className="text-sm font-semibold text-foreground">{p.name}</div>
                              <div className="text-xs text-muted-foreground">
                                {count} de {ACCESS_PAGES.length} telas liberadas
                              </div>
                            </div>
                          </div>
                          {isSelected && (
                            <div className="h-5 w-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0">
                              <Check className="h-3 w-3" />
                            </div>
                          )}
                        </div>
                        {p.description && (
                          <p className="text-xs text-muted-foreground mt-2 line-clamp-2">{p.description}</p>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Departamento</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Selecione a área principal de atuação do colaborador.
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {departmentOptions.map((dept) => {
                    const isSelected = department === dept;
                    return (
                      <button
                        key={dept}
                        type="button"
                        onClick={() => setDepartment(dept)}
                        className={`text-left rounded-xl border p-3.5 transition-all ${
                          isSelected
                            ? "border-primary bg-primary/5 ring-1 ring-primary/30 shadow-sm"
                            : "border-border bg-card hover:border-primary/40 hover:bg-muted/30"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <Building2 className={`h-4 w-4 ${isSelected ? "text-primary" : "text-muted-foreground"}`} />
                          {isSelected && <Check className="h-4 w-4 text-primary" />}
                        </div>
                        <div className="text-sm font-semibold text-foreground mt-2.5">{dept}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Escopo de filiais</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Escolha se o membro terá acesso global a todas as unidades ou a uma filial específica.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setBranchChoice("all")}
                    className={`text-left rounded-xl border p-4 transition-all ${
                      branchChoice === "all"
                        ? "border-primary bg-primary/5 ring-1 ring-primary/30 shadow-sm"
                        : "border-border bg-card hover:border-primary/40 hover:bg-muted/30"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-sm font-semibold text-foreground">Todas as filiais</div>
                      {branchChoice === "all" && (
                        <div className="h-5 w-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center">
                          <Check className="h-3 w-3" />
                        </div>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Visualiza e opera todas as unidades ativas ({units.length} filiais).
                    </p>
                  </button>

                  {units.map((unit) => {
                    const isSelected = branchChoice === unit.id;
                    return (
                      <button
                        key={unit.id}
                        type="button"
                        onClick={() => setBranchChoice(unit.id)}
                        className={`text-left rounded-xl border p-4 transition-all ${
                          isSelected
                            ? "border-primary bg-primary/5 ring-1 ring-primary/30 shadow-sm"
                            : "border-border bg-card hover:border-primary/40 hover:bg-muted/30"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-sm font-semibold text-foreground truncate">{unit.name}</div>
                          {isSelected && (
                            <div className="h-5 w-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0">
                              <Check className="h-3 w-3" />
                            </div>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">Acesso restrito a esta unidade.</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Revisão final</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Confira os dados do membro antes de {editing ? "salvar as alterações." : "concluir o cadastro."}
                  </p>
                </div>

                <div className="rounded-xl border border-border bg-card p-4 flex items-center gap-4">
                  <div
                    className="h-12 w-12 rounded-xl flex items-center justify-center text-white font-bold text-base shrink-0"
                    style={{ background: color }}
                  >
                    {initialsOf(name)}
                  </div>
                  <div className="min-w-0">
                    <div className="text-base font-semibold text-foreground truncate">{name.trim()}</div>
                    <div className="text-xs text-muted-foreground truncate">
                      {email.trim() || `${name.trim().split(/\s+/)[0]?.toLowerCase()}@gruposorrisos.com.br`}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-border bg-card p-3.5">
                    <div className="text-xs text-muted-foreground">Perfil de acesso</div>
                    <div className="text-sm font-semibold mt-1">{selectedProfile?.name ?? "—"}</div>
                  </div>
                  <div className="rounded-xl border border-border bg-card p-3.5">
                    <div className="text-xs text-muted-foreground">Departamento</div>
                    <div className="text-sm font-semibold mt-1">{department}</div>
                  </div>
                  <div className="rounded-xl border border-border bg-card p-3.5">
                    <div className="text-xs text-muted-foreground">Filial / Escopo</div>
                    <div className="text-sm font-semibold mt-1">{branchText}</div>
                  </div>
                  <div className="rounded-xl border border-border bg-card p-3.5">
                    <div className="text-xs text-muted-foreground">Senha</div>
                    <div className="text-sm font-semibold mt-1">
                      {passwordValue
                        ? editing
                          ? "Será atualizada"
                          : "Definida manualmente"
                        : editing
                          ? "Mantida sem alteração"
                          : "Gerada automaticamente"}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="shrink-0 border-t border-border bg-background px-6 py-4 flex items-center justify-between gap-3">
          <div>
            {step > 0 ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                disabled={saving}
              >
                <ArrowLeft className="h-4 w-4 mr-1.5" />
                Voltar
              </Button>
            ) : (
              <Button type="button" variant="ghost" onClick={close} disabled={saving}>
                Cancelar
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {step < STEPS.length - 1 ? (
              <Button type="button" onClick={() => setStep((s) => s + 1)} disabled={!canNext}>
                Avançar
                <ArrowRight className="h-4 w-4 ml-1.5" />
              </Button>
            ) : (
              <Button type="button" onClick={submit} disabled={saving || !name.trim() || !branchReady || !passwordOk}>
                {editing ? <Check className="h-4 w-4 mr-1.5" /> : <UserPlus className="h-4 w-4 mr-1.5" />}
                {saving ? "Salvando..." : editing ? "Salvar alterações" : "Cadastrar membro"}
              </Button>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
