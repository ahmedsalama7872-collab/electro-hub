"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useStore } from "@/components/providers";
import { ApiError, signUp as apiSignUp } from "@/lib/api";

const authSchema = (signup: boolean) =>
  z
    .object({
      name: z.string().optional(),
      phone: z.string().optional(),
      email: z.string().trim().email("Enter a valid email address."),
      password: z.string().min(8, "Password must be at least 8 characters."),
    })
    .superRefine((values, context) => {
      const name = values.name?.trim() ?? "";
      if (signup && name.length < 2) {
        context.addIssue({
          code: "custom",
          path: ["name"],
          message: "Enter your name (at least 2 characters).",
        });
      }
      if (signup && (values.phone?.trim().length ?? 0) < 5) {
        context.addIssue({
          code: "custom",
          path: ["phone"],
          message: "Enter a valid phone number.",
        });
      }
    });

type AuthValues = {
  name?: string;
  phone?: string;
  email: string;
  password: string;
};

export default function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const { signIn, consumePendingPath } = useStore();
  const [serverError, setServerError] = useState("");
  const signup = mode === "signup";
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AuthValues>({
    resolver: zodResolver(authSchema(signup)),
    defaultValues: { name: "", phone: "", email: "", password: "" },
  });

  async function submit(values: AuthValues) {
    setServerError("");
    try {
      if (signup) {
        await apiSignUp({
          name: values.name?.trim() ?? "",
          phone: values.phone?.trim() ?? "",
          email: values.email,
          password: values.password,
        });
      }
      const account = await signIn({
        email: values.email,
        password: values.password,
      });
      // Back to the page they were on if signing in finished a save, otherwise
      // on to their account.
      const returnTo = consumePendingPath();
      router.push(
        returnTo ?? (account.role === "admin" ? "/admin" : "/dashboard"),
      );
    } catch (error) {
      setServerError(
        error instanceof ApiError
          ? error.message
          : "We couldn't reach the store. Please try again.",
      );
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-art">
        <span className="eyebrow">Thoughtfully chosen technology</span>
        <h1>
          Your day,
          <br />
          only better.
        </h1>
        <p>
          Discover devices that keep you connected and ready for whatever comes
          next.
        </p>
      </div>
      <div className="auth-card">
        <span className="eyebrow">
          {signup ? "Join Electro Hub" : "Welcome back"}
        </span>
        <h2>{signup ? "Create your account." : "Good to see you."}</h2>
        <p>
          {signup
            ? "Save your favorite products and keep your picks in one place."
            : "Sign in to continue to your account."}
        </p>
        <form onSubmit={handleSubmit(submit)} noValidate>
          {signup && (
            <label>
              Your name
              <input
                autoComplete="name"
                aria-invalid={Boolean(errors.name)}
                {...register("name")}
                placeholder="Ahmed Mohamed"
              />
              {errors.name && (
                <span className="field-error">{errors.name.message}</span>
              )}
            </label>
          )}
          {signup && (
            <label>
              Phone number
              <input
                type="tel"
                autoComplete="tel"
                aria-invalid={Boolean(errors.phone)}
                {...register("phone")}
                placeholder="+20 …"
              />
              {errors.phone && (
                <span className="field-error">{errors.phone.message}</span>
              )}
            </label>
          )}
          <label>
              Email address
            <input
              type="email"
              autoComplete="email"
              aria-invalid={Boolean(errors.email)}
              {...register("email")}
              placeholder="you@example.com"
            />
            {errors.email && (
              <span className="field-error">{errors.email.message}</span>
            )}
          </label>
          <label>
              Password
            <input
              type="password"
              autoComplete={signup ? "new-password" : "current-password"}
              aria-invalid={Boolean(errors.password)}
              {...register("password")}
              placeholder="At least 8 characters"
            />
            {errors.password && (
              <span className="field-error">{errors.password.message}</span>
            )}
          </label>
          <button className="btn" type="submit">
            {isSubmitting
              ? "Please wait…"
              : signup
                ? "Create account"
                : "Sign in"}
          </button>
        </form>
        {serverError && (
          <p className="field-error" role="alert">
            {serverError}
          </p>
        )}
        <div className="auth-switch">
          {signup ? "Already have an account?" : "New to Electro Hub?"}{" "}
          <Link href={signup ? "/login" : "/signup"}>
            {signup ? "Sign in" : "Create an account"}
          </Link>
        </div>
      </div>
    </main>
  );
}
