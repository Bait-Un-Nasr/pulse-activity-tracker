"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Hash, Lock, Loader2 } from "lucide-react";

import { cn } from "@/src/lib/utils";
import { AlertDestructive } from "@/src/components/alerts/alertDestructive";

type LoginType = {
  employeeCode: string;
  password: string;
};

export function LoginForm({ className }: { className?: string }) {
  const router = useRouter();
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginType>();

  const loginMutation = useMutation({
    mutationFn: async (data: LoginType) => {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, rememberMe }),
      });
      const json = await res.json();
      if (!res.ok) throw json;
      return json;
    },
    onSuccess: () => {
      setIsRedirecting(true);
      router.push("/dashboard");
    },
    onError: (err: { message?: string }) => {
      setFormError(err.message ?? "Something went wrong");
    },
  });

  const isLoading = loginMutation.isPending || isRedirecting;

  const onSubmit = (data: LoginType) => {
    setFormError(null);
    loginMutation.mutate(data);
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className={cn("flex flex-col gap-5", className)}
    >
      {/* Header */}
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Welcome back
        </h1>
        <p className="text-sm text-muted-foreground">
          Sign in to your workspace to view today&apos;s activity.
        </p>
      </div>

      {formError && <AlertDestructive title={formError} />}

      {/* Fields */}
      <div className="mt-1 flex flex-col gap-3">
        {/* Employee code */}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="employeeCode"
            className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"
          >
            Employee Code
          </label>
          <div className="relative">
            <Hash aria-hidden className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              id="employeeCode"
              type="text"
              inputMode="text"
              autoCapitalize="characters"
              autoComplete="username"
              placeholder="e.g. EMP001"
              disabled={isLoading}
              aria-invalid={!!errors.employeeCode}
              aria-describedby={errors.employeeCode ? "employeeCode-error" : undefined}
              className={cn(
                "h-12 w-full rounded-xl border-0 bg-muted pl-10 pr-4 text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
                errors.employeeCode && "ring-2 ring-destructive",
              )}
              {...register("employeeCode", {
                required: "Employee code is required",
              })}
            />
          </div>
          {errors.employeeCode && (
            <p id="employeeCode-error" className="text-xs text-destructive">{errors.employeeCode.message}</p>
          )}
        </div>

        {/* Password */}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="password"
            className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"
          >
            Password
          </label>
          <div className="relative">
            <Lock aria-hidden className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              disabled={isLoading}
              aria-invalid={!!errors.password}
              aria-describedby={errors.password ? "password-error" : undefined}
              className={cn(
                "h-12 w-full rounded-xl border-0 bg-muted pl-10 pr-14 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
                errors.password && "ring-2 ring-destructive",
              )}
              {...register("password", {
                required: "Password is required",
              })}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md px-2 py-1.5 text-xs font-semibold text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
          {errors.password && (
            <p id="password-error" className="text-xs text-destructive">{errors.password.message}</p>
          )}
        </div>

        {/* Remember me */}
        <button
          type="button"
          role="checkbox"
          aria-checked={rememberMe}
          onClick={() => setRememberMe((v) => !v)}
          className="group flex w-fit items-center gap-2.5 rounded-md outline-none"
        >
          <div
            className={cn(
              "flex size-4 shrink-0 items-center justify-center rounded-[5px] border-2 transition-all group-focus-visible:ring-2 group-focus-visible:ring-ring group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-card",
              rememberMe
                ? "border-foreground/60 bg-brand"
                : "border-foreground/40 bg-background",
            )}
          >
            {rememberMe && <Check className="size-3 text-foreground" strokeWidth={3} />}
          </div>
          <span className="text-sm text-muted-foreground">
            Keep me signed in for 30 days
          </span>
        </button>
      </div>

      {/* Submit */}
      <button
        type="submit"
        disabled={isLoading}
        className="mt-1 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-foreground text-sm font-semibold text-background dark:bg-primary dark:text-primary-foreground outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card active:scale-[0.98] disabled:opacity-50"
      >
        {isRedirecting ? "Preparing dashboard…" : isLoading ? "Signing in…" : "Sign in to dashboard"}
        {isLoading ? (
          <Loader2 aria-hidden className="size-4 animate-spin" />
        ) : (
          <ArrowRight aria-hidden className="size-4" />
        )}
      </button>

      <p className="text-center text-xs text-muted-foreground">
        Forgot your password? Contact your admin.
      </p>
    </form>
  );
}
