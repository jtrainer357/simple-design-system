"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/design-system/components/ui/button";
import { Input } from "@/design-system/components/ui/input";
import { Label } from "@/design-system/components/ui/label";
import { Checkbox } from "@/design-system/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/design-system/components/ui/select";
import { Alert, AlertDescription } from "@/design-system/components/ui/alert";
import { AlertCircle, Loader2, Eye, EyeOff, Check, X, ArrowLeft, ArrowRight } from "lucide-react";
import { cn } from "@/design-system/lib/utils";

const SPECIALTIES = [
  { value: "individual_therapy", label: "Individual Therapy" },
  { value: "group_practice", label: "Group Practice" },
  { value: "psychiatry", label: "Psychiatry" },
  { value: "counseling_center", label: "Counseling Center" },
  { value: "substance_abuse", label: "Substance Abuse" },
  { value: "child_adolescent", label: "Child/Adolescent" },
  { value: "couples_family", label: "Couples/Family" },
] as const;

const US_STATES = [
  { value: "AL", label: "Alabama" },
  { value: "AK", label: "Alaska" },
  { value: "AZ", label: "Arizona" },
  { value: "AR", label: "Arkansas" },
  { value: "CA", label: "California" },
  { value: "CO", label: "Colorado" },
  { value: "CT", label: "Connecticut" },
  { value: "DE", label: "Delaware" },
  { value: "FL", label: "Florida" },
  { value: "GA", label: "Georgia" },
  { value: "HI", label: "Hawaii" },
  { value: "ID", label: "Idaho" },
  { value: "IL", label: "Illinois" },
  { value: "IN", label: "Indiana" },
  { value: "IA", label: "Iowa" },
  { value: "KS", label: "Kansas" },
  { value: "KY", label: "Kentucky" },
  { value: "LA", label: "Louisiana" },
  { value: "ME", label: "Maine" },
  { value: "MD", label: "Maryland" },
  { value: "MA", label: "Massachusetts" },
  { value: "MI", label: "Michigan" },
  { value: "MN", label: "Minnesota" },
  { value: "MS", label: "Mississippi" },
  { value: "MO", label: "Missouri" },
  { value: "MT", label: "Montana" },
  { value: "NE", label: "Nebraska" },
  { value: "NV", label: "Nevada" },
  { value: "NH", label: "New Hampshire" },
  { value: "NJ", label: "New Jersey" },
  { value: "NM", label: "New Mexico" },
  { value: "NY", label: "New York" },
  { value: "NC", label: "North Carolina" },
  { value: "ND", label: "North Dakota" },
  { value: "OH", label: "Ohio" },
  { value: "OK", label: "Oklahoma" },
  { value: "OR", label: "Oregon" },
  { value: "PA", label: "Pennsylvania" },
  { value: "RI", label: "Rhode Island" },
  { value: "SC", label: "South Carolina" },
  { value: "SD", label: "South Dakota" },
  { value: "TN", label: "Tennessee" },
  { value: "TX", label: "Texas" },
  { value: "UT", label: "Utah" },
  { value: "VT", label: "Vermont" },
  { value: "VA", label: "Virginia" },
  { value: "WA", label: "Washington" },
  { value: "WV", label: "West Virginia" },
  { value: "WI", label: "Wisconsin" },
  { value: "WY", label: "Wyoming" },
  { value: "DC", label: "District of Columbia" },
] as const;

interface PasswordRequirement {
  label: string;
  test: (password: string) => boolean;
}

const PASSWORD_REQUIREMENTS: PasswordRequirement[] = [
  { label: "At least 12 characters", test: (p) => p.length >= 12 },
  { label: "One uppercase letter", test: (p) => /[A-Z]/.test(p) },
  { label: "One lowercase letter", test: (p) => /[a-z]/.test(p) },
  { label: "One number", test: (p) => /[0-9]/.test(p) },
  { label: "One special character (!@#$%^&*)", test: (p) => /[!@#$%^&*(),.?":{}|<>]/.test(p) },
];

function PasswordStrengthIndicator({ password }: { password: string }) {
  const passedCount = PASSWORD_REQUIREMENTS.filter((req) => req.test(password)).length;
  const strength = passedCount / PASSWORD_REQUIREMENTS.length;

  const getStrengthColor = () => {
    if (strength <= 0.2) return "bg-destructive";
    if (strength <= 0.4) return "bg-destructive/70";
    if (strength <= 0.6) return "bg-warning";
    if (strength <= 0.8) return "bg-warning-muted";
    return "bg-success";
  };

  const getStrengthLabel = () => {
    if (strength <= 0.2) return "Very Weak";
    if (strength <= 0.4) return "Weak";
    if (strength <= 0.6) return "Fair";
    if (strength <= 0.8) return "Good";
    return "Strong";
  };

  if (!password) return null;

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <div className="h-2 flex-1 rounded-full bg-muted overflow-hidden">
          <div
            className={cn("h-full transition-all duration-300", getStrengthColor())}
            style={{ width: `${strength * 100}%` }}
          />
        </div>
        <span className="text-xs font-medium text-muted-foreground min-w-[60px]">
          {getStrengthLabel()}
        </span>
      </div>
      <ul className="space-y-1">
        {PASSWORD_REQUIREMENTS.map((req) => {
          const passed = req.test(password);
          return (
            <li
              key={req.label}
              className={cn(
                "flex items-center gap-2 text-xs transition-colors",
                passed ? "text-success" : "text-muted-foreground"
              )}
            >
              {passed ? (
                <Check className="h-3 w-3" />
              ) : (
                <X className="h-3 w-3" />
              )}
              {req.label}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function StepIndicator({ currentStep, totalSteps }: { currentStep: number; totalSteps: number }) {
  return (
    <div className="flex items-center justify-center gap-2">
      {Array.from({ length: totalSteps }, (_, i) => (
        <div
          key={i}
          className={cn(
            "h-2 rounded-full transition-all duration-300",
            i + 1 === currentStep
              ? "w-8 bg-primary"
              : i + 1 < currentStep
                ? "w-2 bg-primary"
                : "w-2 bg-muted"
          )}
        />
      ))}
    </div>
  );
}

export default function SignupPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Step 1: Account fields
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Step 2: Practice fields
  const [practiceName, setPracticeName] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [state, setState] = useState("");

  // Legal checkboxes
  const [acceptBAA, setAcceptBAA] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);

  // Validation
  const isPasswordValid = PASSWORD_REQUIREMENTS.every((req) => req.test(password));
  const passwordsMatch = password === confirmPassword && confirmPassword !== "";
  const isStep1Valid =
    fullName.trim() !== "" &&
    email.trim() !== "" &&
    email.includes("@") &&
    isPasswordValid &&
    passwordsMatch;

  const isStep2Valid =
    practiceName.trim() !== "" &&
    specialty !== "" &&
    state !== "" &&
    acceptBAA &&
    acceptTerms &&
    acceptPrivacy;

  const handleStep1Submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isStep1Valid) {
      setStep(2);
      setError(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isStep2Valid) return;

    setError(null);
    setIsLoading(true);

    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.toLowerCase().trim(),
          password,
          practiceName: practiceName.trim(),
          specialty,
          state,
          acceptBAA,
          acceptTerms,
          acceptPrivacy,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Failed to create account. Please try again.");
        setIsLoading(false);
        return;
      }

      // Success - redirect to home or login
      router.push("/login?registered=true");
    } catch {
      setError("Network error. Please check your connection and try again.");
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      {/* Header with Tebra branding */}
      <header className="flex items-center justify-center py-6 bg-teal/10">
        <Link href="/" className="flex items-center gap-2">
          <svg viewBox="0 0 100 30" className="h-8 w-auto" aria-label="Tebra">
            <text
              x="50"
              y="22"
              textAnchor="middle"
              fontFamily="Arial"
              fontWeight="bold"
              fontSize="24"
              fill="currentColor"
              className="text-primary"
            >
              tebra
            </text>
          </svg>
          <span className="sr-only">Tebra Mental Health</span>
        </Link>
      </header>

      {/* Main content */}
      <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6 lg:px-8">
        <div className="w-full max-w-md space-y-8">
          {/* Card container */}
          <div className="rounded-2xl bg-card p-6 shadow-lg sm:p-8">
            {/* Step indicator */}
            <div className="mb-6">
              <StepIndicator currentStep={step} totalSteps={2} />
            </div>

            <div className="space-y-2 text-center">
              <h1 className="text-2xl font-bold tracking-tight text-foreground-strong">
                {step === 1 ? "Create your account" : "Set up your practice"}
              </h1>
              <p className="text-sm text-muted-foreground">
                {step === 1
                  ? "Step 1 of 2: Account information"
                  : "Step 2 of 2: Practice details"}
              </p>
            </div>

            {/* Error alert */}
            {error && (
              <Alert variant="destructive" className="mt-6">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            {/* Step 1: Account Form */}
            {step === 1 && (
              <form onSubmit={handleStep1Submit} className="mt-8 space-y-6">
                <div className="space-y-4">
                  {/* Full name */}
                  <div className="space-y-2">
                    <Label htmlFor="fullName">Full name</Label>
                    <Input
                      id="fullName"
                      name="fullName"
                      type="text"
                      autoComplete="name"
                      required
                      placeholder="Dr. Jane Smith"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="h-12"
                    />
                  </div>

                  {/* Email */}
                  <div className="space-y-2">
                    <Label htmlFor="email">Email address</Label>
                    <Input
                      id="email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      placeholder="you@practice.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="h-12"
                    />
                  </div>

                  {/* Password */}
                  <div className="space-y-2">
                    <Label htmlFor="password">Password</Label>
                    <div className="relative">
                      <Input
                        id="password"
                        name="password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        required
                        placeholder="Create a strong password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="h-12 pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                      </button>
                    </div>
                    <PasswordStrengthIndicator password={password} />
                  </div>

                  {/* Confirm password */}
                  <div className="space-y-2">
                    <Label htmlFor="confirmPassword">Confirm password</Label>
                    <div className="relative">
                      <Input
                        id="confirmPassword"
                        name="confirmPassword"
                        type={showConfirmPassword ? "text" : "password"}
                        autoComplete="new-password"
                        required
                        placeholder="Confirm your password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className={cn(
                          "h-12 pr-10",
                          confirmPassword &&
                            (passwordsMatch ? "border-success" : "border-destructive")
                        )}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
                        aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="h-5 w-5" />
                        ) : (
                          <Eye className="h-5 w-5" />
                        )}
                      </button>
                    </div>
                    {confirmPassword && !passwordsMatch && (
                      <p className="text-xs text-destructive">Passwords do not match</p>
                    )}
                  </div>
                </div>

                <Button type="submit" size="lg" className="w-full h-12" disabled={!isStep1Valid}>
                  Continue
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </form>
            )}

            {/* Step 2: Practice Form */}
            {step === 2 && (
              <form onSubmit={handleSubmit} className="mt-8 space-y-6">
                <div className="space-y-4">
                  {/* Practice name */}
                  <div className="space-y-2">
                    <Label htmlFor="practiceName">Practice name</Label>
                    <Input
                      id="practiceName"
                      name="practiceName"
                      type="text"
                      required
                      placeholder="Mindful Wellness Center"
                      value={practiceName}
                      onChange={(e) => setPracticeName(e.target.value)}
                      disabled={isLoading}
                      className="h-12"
                    />
                  </div>

                  {/* Specialty */}
                  <div className="space-y-2">
                    <Label htmlFor="specialty">Specialty</Label>
                    <Select value={specialty} onValueChange={setSpecialty} disabled={isLoading}>
                      <SelectTrigger id="specialty" className="h-12">
                        <SelectValue placeholder="Select your specialty" />
                      </SelectTrigger>
                      <SelectContent>
                        {SPECIALTIES.map((s) => (
                          <SelectItem key={s.value} value={s.value}>
                            {s.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* State */}
                  <div className="space-y-2">
                    <Label htmlFor="state">State</Label>
                    <Select value={state} onValueChange={setState} disabled={isLoading}>
                      <SelectTrigger id="state" className="h-12">
                        <SelectValue placeholder="Select your state" />
                      </SelectTrigger>
                      <SelectContent>
                        {US_STATES.map((s) => (
                          <SelectItem key={s.value} value={s.value}>
                            {s.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Legal checkboxes */}
                  <div className="space-y-3 pt-4 border-t">
                    <div className="flex items-start gap-3">
                      <Checkbox
                        id="acceptBAA"
                        checked={acceptBAA}
                        onCheckedChange={(checked) => setAcceptBAA(checked === true)}
                        disabled={isLoading}
                        className="mt-1"
                      />
                      <Label htmlFor="acceptBAA" className="text-sm font-normal leading-relaxed">
                        I accept the{" "}
                        <Link
                          href="/baa"
                          target="_blank"
                          className="font-medium text-teal-dark hover:text-teal-dark-hover underline"
                        >
                          Business Associate Agreement (BAA)
                        </Link>
                        <span className="text-destructive ml-1">*</span>
                      </Label>
                    </div>

                    <div className="flex items-start gap-3">
                      <Checkbox
                        id="acceptTerms"
                        checked={acceptTerms}
                        onCheckedChange={(checked) => setAcceptTerms(checked === true)}
                        disabled={isLoading}
                        className="mt-1"
                      />
                      <Label htmlFor="acceptTerms" className="text-sm font-normal leading-relaxed">
                        I agree to the{" "}
                        <Link
                          href="/terms"
                          target="_blank"
                          className="font-medium text-teal-dark hover:text-teal-dark-hover underline"
                        >
                          Terms of Service
                        </Link>
                        <span className="text-destructive ml-1">*</span>
                      </Label>
                    </div>

                    <div className="flex items-start gap-3">
                      <Checkbox
                        id="acceptPrivacy"
                        checked={acceptPrivacy}
                        onCheckedChange={(checked) => setAcceptPrivacy(checked === true)}
                        disabled={isLoading}
                        className="mt-1"
                      />
                      <Label
                        htmlFor="acceptPrivacy"
                        className="text-sm font-normal leading-relaxed"
                      >
                        I have read the{" "}
                        <Link
                          href="/privacy"
                          target="_blank"
                          className="font-medium text-teal-dark hover:text-teal-dark-hover underline"
                        >
                          Privacy Policy
                        </Link>
                        <span className="text-destructive ml-1">*</span>
                      </Label>
                    </div>
                  </div>
                </div>

                <div className="flex gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    className="h-12"
                    onClick={() => setStep(1)}
                    disabled={isLoading}
                  >
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Back
                  </Button>
                  <Button
                    type="submit"
                    size="lg"
                    className="flex-1 h-12"
                    disabled={isLoading || !isStep2Valid}
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Creating account...
                      </>
                    ) : (
                      "Create Account"
                    )}
                  </Button>
                </div>
              </form>
            )}

            {/* Sign in link */}
            <p className="mt-6 text-center text-sm text-muted-foreground">
              Already have an account?{" "}
              <Link
                href="/login"
                className="font-medium text-teal-dark hover:text-teal-dark-hover transition-colors"
              >
                Sign in
              </Link>
            </p>
          </div>

          {/* Footer note */}
          <p className="text-center text-xs text-muted-foreground">
            Your data is protected by HIPAA-compliant security measures.
          </p>
        </div>
      </main>
    </div>
  );
}
