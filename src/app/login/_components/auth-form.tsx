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
  const { signIn } = useStore();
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
      router.push(account.role === "admin" ? "/admin" : "/dashboard");
    } catch (error) {
      setServerError(
        error instanceof ApiError
          ? error.message
          : "We couldn’t connect to the store. Please try again.",
      );
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-art">
        <span className="eyebrow">GOOD TECHNOLOGY, CHOSEN WITH CARE</span>
        <h1>
          Your everyday,
          <br />a little better.
        </h1>
        <p>
          Find the devices that keep you connected and ready for what’s next.
        </p>
      </div>
      <div className="auth-card">
        <span className="eyebrow">
          {signup ? "JOIN ELECTRO HUB" : "WELCOME BACK"}
        </span>
        <h2>{signup ? "Create your account." : "Good to see you."}</h2>
        <p>
          {signup
            ? "Save favorites and keep your picks close."
            : "Sign in to continue to your personal dashboard."}
        </p>
        <form onSubmit={handleSubmit(submit)} noValidate>
          {signup && (
            <label>
              Your name
              <input
                autoComplete="name"
                aria-invalid={Boolean(errors.name)}
                {...register("name")}
                placeholder="Alex Morgan"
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
        <small>
          Demo only. Use any valid email and an 8-character password. Use an
          email containing “admin” for the admin view.
        </small>
        <div className="auth-switch">
          {signup ? "Already have an account?" : "New to Electro Hub?"}{" "}
          <Link href={signup ? "/login" : "/signup"}>
            {signup ? "Sign in" : "Create account"}
          </Link>
        </div>
      </div>
    </main>
  );
}
