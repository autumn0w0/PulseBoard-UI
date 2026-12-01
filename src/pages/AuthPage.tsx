import { useMutation } from "@tanstack/react-query";
import { BarChart3, Bot, FileSpreadsheet, Loader2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { Logo } from "@/components/layout/Logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export function AuthPage({ mode }: { mode: "login" | "register" }) {
  const isLogin = mode === "login";
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ first_name: "", last_name: "", email: "", password: "" });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  const mutation = useMutation({
    mutationFn: async () => {
      if (!isLogin) await api.register(form);
      return api.login({ email: form.email, password: form.password });
    },
    onSuccess: (user) => {
      signIn(user);
      navigate("/");
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    mutation.mutate();
  };

  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-primary p-10 text-primary-foreground lg:flex">
        <Logo className="text-lg [&_rect]:fill-white/20" />
        <div className="space-y-6">
          <h1 className="text-4xl leading-tight font-semibold tracking-tight">Data in.<br />Dashboard out.<br />In under a minute.</h1>
          <ul className="space-y-3 text-primary-foreground/85">
            <li className="flex items-center gap-3"><BarChart3 className="size-5" /> Upload CSV, Excel or JSON — charts and KPIs are built for you</li>
            <li className="flex items-center gap-3"><Bot className="size-5" /> Ask questions about your data like you'd ask an analyst</li>
            <li className="flex items-center gap-3"><FileSpreadsheet className="size-5" /> Download the whole dashboard as an Excel file</li>
          </ul>
        </div>
        <p className="text-sm text-primary-foreground/60">© PulseBoard</p>
      </div>

      <div className="flex items-center justify-center p-6">
        <Card className="w-full max-w-sm">
          <CardHeader>
            <div className="mb-2 lg:hidden"><Logo /></div>
            <CardTitle className="text-xl">{isLogin ? "Welcome back" : "Create your account"}</CardTitle>
            <CardDescription>{isLogin ? "Log in to your dashboards." : "Start turning data into dashboards."}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit} className="space-y-4">
              {!isLogin && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="first">First name</Label>
                    <Input id="first" value={form.first_name} onChange={set("first_name")} required autoComplete="given-name" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="last">Last name</Label>
                    <Input id="last" value={form.last_name} onChange={set("last_name")} required autoComplete="family-name" />
                  </div>
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" value={form.email} onChange={set("email")} required autoComplete="email" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input id="password" type="password" value={form.password} onChange={set("password")} required
                  autoComplete={isLogin ? "current-password" : "new-password"} minLength={isLogin ? undefined : 8} />
                {!isLogin && <p className="text-xs text-muted-foreground">8+ characters with an uppercase letter, a lowercase letter and a number.</p>}
              </div>
              {mutation.isError && <p className="text-sm text-destructive" role="alert">{mutation.error.message}</p>}
              <Button type="submit" className="w-full" disabled={mutation.isPending}>
                {mutation.isPending && <Loader2 className="animate-spin" />}
                {isLogin ? "Log in" : "Create account"}
              </Button>
              <p className="text-center text-sm text-muted-foreground">
                {isLogin ? "No account yet? " : "Already have an account? "}
                <Link to={isLogin ? "/register" : "/login"} className="font-medium text-primary hover:underline">
                  {isLogin ? "Sign up" : "Log in"}
                </Link>
              </p>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
