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
      email: z.string().trim().email("أدخل بريداً إلكترونياً صحيحاً."),
      password: z.string().min(8, "يجب ألا تقل كلمة المرور عن 8 أحرف."),
    })
    .superRefine((values, context) => {
      const name = values.name?.trim() ?? "";
      if (signup && name.length < 2) {
        context.addIssue({
          code: "custom",
          path: ["name"],
          message: "أدخل اسمك (حرفان على الأقل).",
        });
      }
      if (signup && (values.phone?.trim().length ?? 0) < 5) {
        context.addIssue({
          code: "custom",
          path: ["phone"],
          message: "أدخل رقم هاتف صحيحاً.",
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
          : "تعذر الاتصال بالمتجر. حاول مرة أخرى.",
      );
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-art">
        <span className="eyebrow">تقنية مختارة بعناية</span>
        <h1>
          يومك،
          <br />أصبح أفضل.
        </h1>
        <p>
          اكتشف الأجهزة التي تبقيك متصلاً ومستعداً لكل جديد.
        </p>
      </div>
      <div className="auth-card">
        <span className="eyebrow">
          {signup ? "انضم إلى Electro Hub" : "أهلاً بعودتك"}
        </span>
        <h2>{signup ? "أنشئ حسابك." : "سعداء برؤيتك."}</h2>
        <p>
          {signup
            ? "احفظ منتجاتك المفضلة واحتفظ باختياراتك."
            : "سجل الدخول للمتابعة إلى لوحة حسابك."}
        </p>
        <form onSubmit={handleSubmit(submit)} noValidate>
          {signup && (
            <label>
              اسمك
              <input
                autoComplete="name"
                aria-invalid={Boolean(errors.name)}
                {...register("name")}
                placeholder="أحمد محمد"
              />
              {errors.name && (
                <span className="field-error">{errors.name.message}</span>
              )}
            </label>
          )}
          {signup && (
            <label>
              رقم الهاتف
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
              البريد الإلكتروني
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
              كلمة المرور
            <input
              type="password"
              autoComplete={signup ? "new-password" : "current-password"}
              aria-invalid={Boolean(errors.password)}
              {...register("password")}
              placeholder="8 أحرف على الأقل"
            />
            {errors.password && (
              <span className="field-error">{errors.password.message}</span>
            )}
          </label>
          <button className="btn" type="submit">
            {isSubmitting
              ? "يرجى الانتظار…"
              : signup
                ? "إنشاء الحساب"
                : "تسجيل الدخول"}
          </button>
        </form>
        {serverError && (
          <p className="field-error" role="alert">
            {serverError}
          </p>
        )}
        <small>
          للتجربة فقط: استخدم بريداً إلكترونياً صحيحاً وكلمة مرور من 8 أحرف. استخدم بريداً يتضمن “admin” لعرض لوحة الإدارة.
        </small>
        <div className="auth-switch">
          {signup ? "لديك حساب بالفعل؟" : "جديد في Electro Hub؟"}{" "}
          <Link href={signup ? "/login" : "/signup"}>
            {signup ? "تسجيل الدخول" : "إنشاء حساب"}
          </Link>
        </div>
      </div>
    </main>
  );
}
