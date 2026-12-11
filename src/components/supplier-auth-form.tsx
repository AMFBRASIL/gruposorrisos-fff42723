import { useState } from 'react';
import { useNavigate, Link } from '@tanstack/react-router';
import { toast } from 'sonner';
import { KeyRound, Loader2, LogIn } from 'lucide-react';
import { ApiError } from '@/lib/api';
import { login as authLogin } from '@/lib/auth';
import { Button } from './ui/button';
import { Input } from './ui/input';

export function SupplierAuthForm({ destination, onEnter }: { destination: '/portal-fornecedor' | '/portal-cliente' | '/fornecedores'; onEnter?: () => void }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await authLogin({ email: email.trim(), password, remember: true });
      if (onEnter) onEnter();
      else await navigate({ to: destination, replace: true });
    } catch (caught) {
      const msg = caught instanceof ApiError ? caught.message : 'E-mail ou senha inválidos.';
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    toast.info('Solicite a redefinição de senha ao setor de Compras do Grupo Sorrisos.');
  }

  return (
    <form onSubmit={handleLogin} className="space-y-4 max-w-md">
      <label className="block text-sm font-medium">
        E-mail
        <Input
          aria-label="E-mail de acesso"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={e => setEmail(e.target.value)}
          className="mt-2 h-11"
        />
      </label>
      <label className="block text-sm font-medium">
        Senha
        <Input
          aria-label="Senha de acesso"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={e => setPassword(e.target.value)}
          className="mt-2 h-11"
        />
      </label>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button disabled={busy} type="submit" className="w-full gap-2">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
        {busy ? 'Validando...' : 'Entrar'}
      </Button>
      <Button disabled={busy} type="button" variant="ghost" onClick={reset} className="gap-2">
        <KeyRound className="h-4 w-4" />
        Esqueci minha senha
      </Button>
      {destination === '/portal-fornecedor' && (
        <p className="text-xs text-muted-foreground">
          Acesso exclusivo para fornecedores cadastrados.
          <Link to="/login" className="block text-primary mt-2">Acesso da equipe interna</Link>
        </p>
      )}
    </form>
  );
}