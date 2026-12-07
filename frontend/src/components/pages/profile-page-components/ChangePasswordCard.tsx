"use client";

import { useState } from "react";
import { Check, Eye, EyeOff, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useChangePasswordMutation } from "@/redux/api/userApi";
import { performLogout } from "@/utils/logout";

const MIN_LENGTH = 8; // same rule as the backend

const rules = [
    { id: "length", label: `At least ${MIN_LENGTH} characters`, test: (p: string) => p.length >= MIN_LENGTH },
    { id: "letter", label: "Contains a letter", test: (p: string) => /[A-Za-z]/.test(p) },
    { id: "number", label: "Contains a number", test: (p: string) => /\d/.test(p) },
];

function PasswordInput({
    id,
    label,
    value,
    onChange,
    show,
    onToggle,
    autoComplete,
    error,
}: {
    id: string;
    label: string;
    value: string;
    onChange: (v: string) => void;
    show: boolean;
    onToggle: () => void;
    autoComplete: string;
    error?: string;
}) {
    return (
        <div className="space-y-1.5">
            <Label htmlFor={id} className="text-[13px] font-semibold text-[#0B2A40]">{label}</Label>
            <div className="relative">
                <Input
                    id={id}
                    type={show ? "text" : "password"}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    autoComplete={autoComplete}
                    aria-invalid={!!error}
                    className="h-11 rounded-[10px] border-slate-300 pr-10"
                />
                <button
                    type="button"
                    onClick={onToggle}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
                    aria-label={show ? "Hide password" : "Show password"}
                >
                    {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
            </div>
            {error && <p className="text-xs text-red-600">{error}</p>}
        </div>
    );
}

export default function ChangePasswordCard() {
    const [changePassword, { isLoading }] = useChangePasswordMutation();
    const [current, setCurrent] = useState("");
    const [next, setNext] = useState("");
    const [confirm, setConfirm] = useState("");
    const [show, setShow] = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const [serverError, setServerError] = useState("");

    const passed = rules.map((r) => r.test(next));
    const allPassed = passed.every(Boolean);
    const errors = {
        current: submitted && !current ? "Enter your current password" : undefined,
        next:
            submitted && !allPassed
                ? "The new password doesn't meet the rules below"
                : submitted && next && next === current
                    ? "The new password must be different from the current one"
                    : undefined,
        confirm: (submitted || confirm.length >= next.length) && confirm && confirm !== next
            ? "Passwords don't match"
            : submitted && !confirm
                ? "Confirm the new password"
                : undefined,
    };

    const onSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitted(true);
        setServerError("");
        if (errors.current || errors.next || errors.confirm || !current || !allPassed || confirm !== next || next === current) return;
        try {
            await changePassword({
                current_password: current,
                new_password: next,
                confirm_password: confirm,
                confirm_change: true,
            }).unwrap();
            toast.success("Password changed. Please sign in with your new password.");
            setTimeout(() => performLogout(), 1500);
        } catch (err: any) {
            setServerError(err?.data?.message || "Failed to change password");
        }
    };

    return (
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <h3 className="text-[17px] font-semibold text-[#0B2A40]">Change password</h3>
            <p className="mb-5 mt-1 text-[13px] text-slate-500">You will be signed out after changing it.</p>
            <form onSubmit={onSubmit} className="flex max-w-[560px] flex-col gap-4" noValidate>
                <PasswordInput
                    id="current-password"
                    label="Current password"
                    value={current}
                    onChange={setCurrent}
                    show={show}
                    onToggle={() => setShow((s) => !s)}
                    autoComplete="current-password"
                    error={errors.current}
                />
                <div className="grid gap-4 sm:grid-cols-2">
                    <PasswordInput
                        id="new-password"
                        label="New password"
                        value={next}
                        onChange={setNext}
                        show={show}
                        onToggle={() => setShow((s) => !s)}
                        autoComplete="new-password"
                        error={errors.next}
                    />
                    <PasswordInput
                        id="confirm-password"
                        label="Confirm new password"
                        value={confirm}
                        onChange={setConfirm}
                        show={show}
                        onToggle={() => setShow((s) => !s)}
                        autoComplete="new-password"
                        error={errors.confirm}
                    />
                </div>

                <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                    {rules.map((r, i) => (
                        <li
                            key={r.id}
                            className={`flex items-center gap-1 ${passed[i] ? "text-green-700" : "text-slate-500"}`}
                        >
                            {passed[i] ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                            {r.label}
                        </li>
                    ))}
                </ul>

                {serverError && (
                    <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                        {serverError}
                    </p>
                )}

                <div>
                    <Button
                        type="submit"
                        disabled={isLoading}
                        className="h-11 rounded-[10px] bg-[#8C6A0A] px-5 font-semibold text-white hover:bg-[#6B5108]"
                    >
                        {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Update password
                    </Button>
                </div>
            </form>
        </section>
    );
}
