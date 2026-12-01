"use client";

import * as React from "react";
import { Eye, EyeOff } from "lucide-react";
import { signIn } from "next-auth/react";
import { cn } from "@/lib/utils";
import { FieldError, authInputClass, authLabelClass } from "@/components/auth/authKit";
import { PASSWORD_HINT } from "@/lib/validations/auth";

export const AuthInput = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => <input ref={ref} className={cn(authInputClass, className)} {...props} />,
);
AuthInput.displayName = "AuthInput";

/** Input password dengan tombol tampilkan/sembunyikan. */
export const AuthPasswordInput = React.forwardRef<HTMLInputElement, Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">>(
  ({ className, ...props }, ref) => {
    const [visible, setVisible] = React.useState(false);
    return (
      <div className="relative">
        <input ref={ref} type={visible ? "text" : "password"} className={cn(authInputClass, "pr-12 sm:pr-11", className)} {...props} />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Sembunyikan password" : "Tampilkan password"}
          aria-pressed={visible}
          className="absolute inset-y-0 right-0 flex w-12 items-center sm:w-11 justify-center rounded-r-lg text-slate-400 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60"
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    );
  },
);
AuthPasswordInput.displayName = "AuthPasswordInput";

/**
 * Definisi field auth (SSOT): label, placeholder, autocomplete, dan bantuan.
 * Semua form (masuk, daftar, lupa/reset password, lengkapi profil) memakai definisi ini,
 * jadi mengubah teks atau perilaku sebuah field cukup di sini.
 */
export const AUTH_FIELDS = {
  name: { label: "Nama lengkap", autoComplete: "name" },
  email: { label: "Alamat email", type: "email", autoComplete: "email", placeholder: "nama@email.com" },
  whatsapp: {
    label: "Nomor WhatsApp",
    type: "tel",
    inputMode: "tel",
    autoComplete: "tel",
    placeholder: "08xxxxxxxxxx",
    hint: "Dipakai admin jika ada kendala pembayaran.",
  },
  password: { label: "Password", secret: true, autoComplete: "current-password" },
  newPassword: { label: "Password", secret: true, autoComplete: "new-password", hint: PASSWORD_HINT },
  resetPassword: { label: "Password baru", secret: true, autoComplete: "new-password", hint: PASSWORD_HINT },
  confirmPassword: { label: "Ulangi password baru", secret: true, autoComplete: "new-password" },
} as const satisfies Record<string, AuthFieldDef>;

type AuthFieldDef = {
  label: string;
  type?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  autoComplete?: string;
  placeholder?: string;
  hint?: string;
  secret?: boolean;
};

export type AuthFieldName = keyof typeof AUTH_FIELDS;

type AuthFieldProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "name"> & {
  /** Nama field di AUTH_FIELDS. Juga dipakai sebagai id dan name jika tidak diisi. */
  field: AuthFieldName;
  /** Nama untuk react-hook-form (otomatis dari register()). */
  name?: string;
  error?: string;
  /** Konten di kanan label, misalnya tautan "Lupa password?". */
  labelAction?: React.ReactNode;
};

/** Label + input + bantuan + pesan error, dengan tanda wajib (*) seragam. */
export const AuthField = React.forwardRef<HTMLInputElement, AuthFieldProps>(
  ({ field, error, labelAction, id, name, ...inputProps }, ref) => {
    const def: AuthFieldDef = AUTH_FIELDS[field];
    const inputId = id ?? field;
    const describedBy = error ? `${inputId}-error` : def.hint ? `${inputId}-hint` : undefined;
    const common = {
      id: inputId,
      name: name ?? field,
      autoComplete: def.autoComplete,
      placeholder: def.placeholder,
      inputMode: def.inputMode,
      "aria-invalid": error ? true : undefined,
      "aria-describedby": describedBy,
      ...inputProps,
    };

    return (
      <div>
        <div className="mb-1.5 flex items-center justify-between gap-3">
          <label htmlFor={inputId} className={cn(authLabelClass, "mb-0")}>
            {def.label} <span className="text-red-500" aria-hidden>*</span>
          </label>
          {labelAction}
        </div>
        {def.secret ? (
          <AuthPasswordInput ref={ref} {...common} />
        ) : (
          <AuthInput ref={ref} type={def.type ?? "text"} {...common} />
        )}
        {error ? (
          <div id={`${inputId}-error`} role="alert">
            <FieldError message={error} />
          </div>
        ) : def.hint ? (
          <p id={`${inputId}-hint`} className="mt-1.5 text-xs text-slate-500">
            {def.hint}
          </p>
        ) : null}
      </div>
    );
  },
);
AuthField.displayName = "AuthField";

type AuthButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary";
  pending?: boolean;
};

export const AuthButton = React.forwardRef<HTMLButtonElement, AuthButtonProps>(
  ({ className, variant = "primary", pending = false, disabled, children, ...props }, ref) => (
    <button
      ref={ref}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      className={cn(
        "inline-flex h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 sm:h-11",
        variant === "primary" && "bg-blue-600 text-white shadow-tremor-input hover:bg-blue-700",
        variant === "secondary" && "border border-slate-200 bg-white text-slate-900 shadow-tremor-input hover:bg-slate-50",
        pending && "btn-sheen",
        pending && variant === "secondary" && "btn-sheen-dark",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  ),
);
AuthButton.displayName = "AuthButton";

export function GoogleButton({ callbackUrl = "/dashboard", label, disabled }: { callbackUrl?: string; label: string; disabled?: boolean }) {
  const [pending, setPending] = React.useState(false);
  return (
    <AuthButton
      type="button"
      variant="secondary"
      pending={pending}
      disabled={disabled}
      onClick={() => {
        setPending(true);
        void signIn("google", { callbackUrl }).catch(() => setPending(false));
      }}
    >
      <GoogleMark />
      {label}
    </AuthButton>
  );
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 48 48">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 36 26.7 37 24 37c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
