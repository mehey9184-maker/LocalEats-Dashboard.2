import React, { useState,useRef,useEffect } from "react";
import { ArrowLeft, Eye, EyeOff, AlertCircle, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { firebaseSignUp, firebaseSignInWithGoogle } from "../lib/firebase";
import { User } from "../types";
import { isNetworkOrTimeout, formatAuthError } from "../utils/errorHandler";
import {useMerchantAuthFlight} from "../hooks/useMerchantAuthFlight";
import {MERCHANT_PASSWORD_MIN_LENGTH,formatMerchantSignupPhone,validateMerchantSignup,type MerchantSignupErrors} from "../utils/merchantSignupValidation";

export interface SignUpProps {
  onSignInClick: () => void;
  onSuccess: (user: User) => void;
}

export const SignUp: React.FC<SignUpProps> = ({ onSignInClick, onSuccess }) => {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const {action,loading,isBusy,tryBegin,finish}=useMerchantAuthFlight();
  const [fieldErrors,setFieldErrors]=useState<MerchantSignupErrors>({});
  const [existingAccount,setExistingAccount]=useState(false);
  const refs={name:useRef<HTMLInputElement>(null),phone:useRef<HTMLInputElement>(null),email:useRef<HTMLInputElement>(null),password:useRef<HTMLInputElement>(null)};
  const clearField=(field:keyof MerchantSignupErrors)=>setFieldErrors(previous=>({...previous,[field]:undefined}));
  const pendingProviderFocus=useRef<"email"|"password"|null>(null);
  useEffect(()=>{
    if(loading||!pendingProviderFocus.current)return;
    const field=pendingProviderFocus.current;
    pendingProviderFocus.current=null;
    (field==="email"?refs.email:refs.password).current?.focus();
  },[loading,refs.email,refs.password]);
  const [error, setError] = useState<string | null>(null);

  const handleSignUp = async (e?: React.FormEvent) => {
    if(e)e.preventDefault();
    if(isBusy())return;
    setError(null);
    setExistingAccount(false);
    const errors=validateMerchantSignup({name,phone,email,password});
    setFieldErrors(errors);
    const first=(["name","phone","email","password"] as const).find(field=>errors[field]);
    if(first){refs[first].current?.focus();return;}
    if(!tryBegin("signup"))return;

    try {
      const signedUser = await firebaseSignUp(email.trim(), password, {
        full_name: name.trim(),
        phone: phone,
      });
      toast.success("Account created successfully!");
      onSuccess(signedUser);
    } catch (err: unknown) {
      console.warn("Sign up error:", err);
      const errorObj = err as { code?: string; message?: string };
      const code = errorObj?.code || "";

      if (code === "auth/email-already-in-use") {
        setExistingAccount(true);
        setFieldErrors({email:"This email is already registered."});pendingProviderFocus.current="email";
      } else if (code === "auth/weak-password") {
        setFieldErrors({password:"Your password does not meet the account requirements. Try a longer password."});pendingProviderFocus.current="password";
      } else if (isNetworkOrTimeout(err) || code === "auth/network-request-failed") {
        setError("We couldn't create your account because the network connection failed. Please check your connection and try again.");
      } else {
        setError(formatAuthError(err, true));
      }
    } finally {
      finish();
    }
  };

  const handleGoogleSignIn = async () => {
    if(!tryBegin("google"))return;
    setError(null);
    setExistingAccount(false);
    setFieldErrors({});
    try {
      const user = await firebaseSignInWithGoogle();
      onSuccess(user);
      toast.success("Signed up with Google!");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Google authentication cancelled or failed.");
    } finally {
      finish();
    }
  };

  return (
    <div className="min-h-screen bg-surface font-body text-on-surface antialiased">
      <header className="fixed top-0 w-full z-50 bg-[#faf9f8]/70 backdrop-blur-xl flex items-center justify-between px-6 h-16 w-full max-w-screen-xl mx-auto">
        <div className="text-2xl font-black text-[#a73400] tracking-tight font-headline">
          LocalEats
        </div>
        <button
          onClick={onSignInClick}
          disabled={loading}
          className="flex items-center gap-2 text-primary hover:opacity-80 transition-opacity"
        >
          <ArrowLeft size={20} />
          <span className="font-medium text-body-md">Back</span>
        </button>
      </header>

      <main
        className="min-h-screen pt-16 flex items-center justify-center bg-cover bg-center"
        style={{
          backgroundImage:
            "linear-gradient(to bottom, rgba(250, 249, 248, 0.8), rgba(250, 249, 248, 0.95))",
        }}
      >
        <div className="w-full max-w-lg px-6 py-12">
          <div className="bg-surface-container-lowest/80 backdrop-blur-2xl p-8 md:p-12 rounded-[2.5rem] shadow-[0_8px_24px_-4_rgba(167,52,0,0.12)]">
            <div className="mb-10 text-center md:text-left">
              <h1 className="font-headline text-4xl font-extrabold text-on-surface tracking-tight mb-3">
                Create Account
              </h1>
              <p className="text-on-surface-variant font-medium">
                Join the community celebrating authentic local flavors.
              </p>
            </div>

            <form noValidate className="space-y-6" onSubmit={handleSignUp}>
              {error && (
                <div role="alert" className="p-4 bg-error-container/80 text-error text-sm rounded-2xl font-medium border border-error/20 flex flex-col gap-2">
                  <div className="flex items-start gap-2">
                    <AlertCircle size={18} className="shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>

                </div>
              )}

              <div className="space-y-2">
                <label
                  className="block text-sm font-semibold text-on-surface ml-1"
                  htmlFor="name"
                >
                  Full Name
                </label>
                <input
                  className="w-full h-14 px-6 rounded-xl bg-surface-container-low border-none focus:ring-2 focus:ring-primary/40 focus:bg-surface-container-lowest transition-all placeholder:text-on-secondary-container/50 font-medium"
                  id="name" ref={refs.name} disabled={loading} autoComplete="name"
                  aria-invalid={Boolean(fieldErrors.name)} aria-describedby={fieldErrors.name?"signup-name-error":undefined}
                  placeholder="John Doe"
                  type="text"
                  value={name}
                  onChange={(e) => {setName(e.target.value);clearField("name");}}
                  required
                />
                {fieldErrors.name&&<p id="signup-name-error" role="alert" className="ml-1 text-sm text-error font-medium">{fieldErrors.name}</p>}
              </div>

              <div className="space-y-2">
                <label
                  className="block text-sm font-semibold text-on-surface ml-1"
                  htmlFor="phone"
                >
                  Phone Number
                </label>
                <input
                  className="w-full h-14 px-6 rounded-xl bg-surface-container-low border-none focus:ring-2 focus:ring-primary/40 focus:bg-surface-container-lowest transition-all placeholder:text-on-secondary-container/50 font-medium"
                  id="phone" ref={refs.phone} disabled={loading} autoComplete="tel"
                  aria-invalid={Boolean(fieldErrors.phone)} aria-describedby={fieldErrors.phone?"signup-phone-error":undefined}
                  placeholder="+27 82 123 4567"
                  type="tel"
                  value={phone}
                  onChange={(e) => {setPhone(formatMerchantSignupPhone(e.target.value));clearField("phone");}}
                  required
                />
                {fieldErrors.phone&&<p id="signup-phone-error" role="alert" className="ml-1 text-sm text-error font-medium">{fieldErrors.phone}</p>}
              </div>

              <div className="space-y-2">
                <label
                  className="block text-sm font-semibold text-on-surface ml-1"
                  htmlFor="email"
                >
                  Email Address
                </label>
                <input
                  className="w-full h-14 px-6 rounded-xl bg-surface-container-low border-none focus:ring-2 focus:ring-primary/40 focus:bg-surface-container-lowest transition-all placeholder:text-on-secondary-container/50 font-medium"
                  id="email" ref={refs.email} disabled={loading} autoComplete="email"
                  aria-invalid={Boolean(fieldErrors.email)} aria-describedby={fieldErrors.email?"signup-email-error":undefined}
                  placeholder="name@example.com"
                  type="email"
                  value={email}
                  onChange={(e) => {setEmail(e.target.value);setExistingAccount(false);clearField("email");}}
                  required
                />
                {fieldErrors.email&&<p id="signup-email-error" role="alert" className="ml-1 text-sm text-error font-medium">{fieldErrors.email}</p>}
                {existingAccount && <button type="button" disabled={loading} onClick={onSignInClick} className="min-h-11 px-2 text-sm font-bold text-primary underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">Sign in to your account</button>}
              </div>

              <div className="space-y-2">
                <label
                  className="block text-sm font-semibold text-on-surface ml-1"
                  htmlFor="password"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    className="w-full h-14 pl-6 pr-14 rounded-xl bg-surface-container-low border-none focus:ring-2 focus:ring-primary/40 focus:bg-surface-container-lowest transition-all placeholder:text-on-secondary-container/50 font-medium"
                    id="password" ref={refs.password} disabled={loading} autoComplete="new-password"
                  aria-invalid={Boolean(fieldErrors.password)} aria-describedby={fieldErrors.password?"signup-password-error":undefined}
                    placeholder={`At least ${MERCHANT_PASSWORD_MIN_LENGTH} characters`}
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => {setPassword(e.target.value);clearField("password");}}
                    required
                    minLength={MERCHANT_PASSWORD_MIN_LENGTH}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center justify-center h-11 w-11 rounded-lg text-on-surface-variant hover:text-primary transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                    aria-label="Show password" aria-pressed={showPassword}
                    title={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>

                {fieldErrors.password&&<p id="signup-password-error" role="alert" className="ml-1 text-sm text-error font-medium">{fieldErrors.password}</p>}
                <p className="mt-2 text-xs text-on-surface-variant font-medium">
                  {password.length>=MERCHANT_PASSWORD_MIN_LENGTH
                    ? <span className="flex items-center gap-1"><CheckCircle2 size={12}/>Minimum length met. Longer is better.</span>
                    : "Use at least 6 characters. A longer password is recommended."}
                </p>
              </div>

              <button
                className="w-full h-14 bg-gradient-to-br from-primary to-primary-container text-on-primary font-bold text-lg rounded-full shadow-[0_8px_24px_-4px_rgba(167,52,0,0.25)] hover:scale-[0.98] active:scale-95 transition-all duration-200 mt-4 disabled:opacity-50"
                type="submit"
                disabled={loading}
              >
                {action==="signup" ? "Creating Account..." : "Create Account"}
              </button>
            </form>

            <div className="mt-8">
              <div className="relative flex items-center justify-center mb-6">
                <div className="flex-grow border-t border-outline-variant/30"></div>
                <span className="mx-4 text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                  Or continue with
                </span>
                <div className="flex-grow border-t border-outline-variant/30"></div>
              </div>
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-3 h-14 bg-surface-container-low hover:bg-surface-container-high rounded-xl font-bold text-sm text-on-surface transition-colors border border-outline-variant/20"
                >
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      fill="#4285F4"
                    />
                    <path
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      fill="#34A853"
                    />
                    <path
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                      fill="#FBBC05"
                    />
                    <path
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      fill="#EA4335"
                    />
                  </svg>
                  <span>{action==="google"?"Connecting to Google…":"Continue with Google"}</span>
                </button>
              </div>
            </div>

            <div className="mt-8 text-center">
              <p className="text-on-surface-variant font-medium text-sm">
                Already have an account?
                <button
                  onClick={onSignInClick}
                  disabled={loading}
                  className="text-primary font-bold ml-1 hover:underline transition-all"
                >
                  Sign In
                </button>
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
