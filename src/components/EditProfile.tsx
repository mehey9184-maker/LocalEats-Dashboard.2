import React, { useState } from "react";
import {
  ArrowLeft,
  User as UserIcon,
} from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const validateImageFile = (file: File): { isValid: boolean; error?: string } => {
  const validTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
  if (!validTypes.includes(file.type)) {
    return {
      isValid: false,
      error: "Invalid file type. Please upload a JPEG, PNG, WEBP, or GIF image.",
    };
  }
  const maxSize = 5 * 1024 * 1024; // 5MB
  if (file.size > maxSize) {
    return {
      isValid: false,
      error: "File size exceeds 5MB limit. Please choose a smaller image.",
    };
  }
  return { isValid: true };
};

export interface ProfileData {
  fullName: string;
  email: string;
  phone: string;
  avatarUrl?: string;
  marketing?: boolean;
  darkMode?: boolean;
}

export interface EditProfileProps {
  onBack: () => void;
  initialData: ProfileData;
}

export const EditProfile: React.FC<EditProfileProps> = ({onBack,initialData}) => {
  const formData={
    fullName:initialData.fullName||"",email:initialData.email||"",
    phone:initialData.phone||"",avatarUrl:initialData.avatarUrl||"",
  };
  const [failedAvatarUrl,setFailedAvatarUrl]=useState<string|null>(null);

  return (
    <div className="min-h-screen bg-surface font-body text-on-surface pb-24 selection:bg-primary/10 selection:text-primary">
      <header className="fixed top-0 w-full z-50 bg-surface/70 backdrop-blur-xl shadow-sm shadow-primary/5">
        <div className="flex items-center justify-between px-6 h-16 w-full max-w-screen-xl mx-auto">
          <div className="flex items-center gap-4">
            <button
              type="button" aria-label="Back to dashboard" onClick={onBack}
              className="active:scale-95 transition-transform duration-200 hover:opacity-80 p-2 rounded-full hover:bg-surface-container-low cursor-pointer"
            >
              <ArrowLeft className="text-primary" size={24} />
            </button>
            <h1 className="font-headline text-lg font-bold tracking-tight text-on-surface">
              My Account
            </h1>
          </div>
        </div>
        <div className="bg-surface-container-low h-[1px] w-full absolute bottom-0 opacity-15"></div>
      </header>

      <main className="pt-24 px-6 max-w-2xl mx-auto space-y-10">
        <section className="flex flex-col items-center">
          <div className="relative group rounded-full p-1.5">
            <div className="w-32 h-32 rounded-full overflow-hidden ring-4 ring-surface-container-lowest shadow-lg bg-surface-container-low flex items-center justify-center relative">
              {formData.avatarUrl && failedAvatarUrl !== formData.avatarUrl ? (
                <img
                  alt="Profile"
                  className="w-full h-full object-cover"
                  src={formData.avatarUrl}
                  onError={() => setFailedAvatarUrl(formData.avatarUrl)}
                />
              ) : (
                <div
                  className="w-full h-full flex items-center justify-center bg-primary"
                  style={{
                    background:
                      "radial-gradient(circle at 30% 30%, #ff9d4d 0%, #f58220 100%)",
                  }}
                >
                  {formData.fullName.trim() ? (
                    <span className="text-4xl font-black text-white tracking-wider" aria-label="Default profile initials">
                      {formData.fullName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}
                    </span>
                  ) : (
                    <UserIcon
                      size={64}
                      className="text-white drop-shadow-md"
                      strokeWidth={1.5}
                    />
                  )}
                </div>
              )}
            </div>
          </div>
          <p className="mt-4 text-xs text-on-surface-variant">Account profile photo</p>
        </section>

        <p role="status" className="rounded-xl bg-surface-container-low p-4 text-sm text-on-surface-variant">
          Profile updates are unavailable until account editing is supported. You can view your account details and continue to your shop.
        </p>


        <section className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-xl font-bold tracking-tight text-on-surface">
              Personal Information
            </h2>
            <span className="text-xs font-label text-primary font-bold tracking-widest uppercase px-2 py-1 bg-primary/10 rounded-full">
              Account Owner
            </span>
          </div>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="block text-sm font-medium text-on-surface-variant px-1">
                Full Name
              </label>
              <input
                className="w-full bg-surface-container-low border-none rounded-xl px-4 py-3.5 focus:ring-2 focus:ring-primary/40 focus:bg-surface-container-lowest transition-all text-on-surface"
                type="text"
                aria-label="Full name" readOnly value={formData.fullName}
                placeholder="Your full name"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-medium text-on-surface-variant px-1">
                Login Email Address
              </label>
              <input
                className="w-full bg-surface-container-low border-none rounded-xl px-4 py-3.5 focus:ring-2 focus:ring-primary/40 focus:bg-surface-container-lowest transition-all text-on-surface"
                type="email"
                aria-label="Login email address" readOnly value={formData.email}
                placeholder="your.email@example.com"
              />
            </div>
            <div className="space-y-2">
              <label className="flex items-center justify-between text-sm font-medium text-on-surface-variant px-1">
                <span>Personal Phone Number</span>
                {!formData.phone && (
                  <span className="flex items-center gap-1 text-[10px] text-on-surface-variant/60 font-medium">
                    Optional
                  </span>
                )}
              </label>
              <input
                className={cn(
                  "w-full border-none rounded-xl px-4 py-3.5 focus:ring-2 transition-all text-on-surface bg-surface-container-low focus:ring-primary/40 focus:bg-surface-container-lowest"
                )}
                type="tel"
                aria-label="Personal phone number" readOnly value={formData.phone}
                placeholder="e.g. +27 82 123 4567"
              />
              <p className="text-[10px] text-on-surface-variant/60 px-1 italic">
                Personal contact for account recovery and owner communications.
              </p>
            </div>
          </div>
        </section>

        <div className="pt-6 pb-12">
          <button type="button" onClick={onBack}
            className="w-full text-on-primary font-headline font-extrabold text-lg py-5 rounded-full shadow-lg bg-gradient-to-br from-primary to-primary-container">
            Continue to dashboard
          </button>
        </div>
      </main>
    </div>
  );
};
