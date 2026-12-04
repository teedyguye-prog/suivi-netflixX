"use client";

import React, { useState } from "react";

interface FcfaInputProps {
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
}

export function FcfaInput({
  value,
  onChange,
  disabled,
  placeholder = "0",
  className = "",
}: FcfaInputProps) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState("");

  const displayValue = focused
    ? draft
    : value === 0
      ? ""
      : String(Math.round(value));

  return (
    <input
      type="text"
      inputMode="numeric"
      autoComplete="off"
      disabled={disabled}
      placeholder={placeholder}
      value={displayValue}
      onFocus={() => {
        setDraft(value === 0 ? "" : String(Math.round(value)));
        setFocused(true);
      }}
      onBlur={() => {
        setFocused(false);
      }}
      onChange={(e) => {
        const digits = e.target.value.replace(/[^\d]/g, "");
        setDraft(digits);
        const parsed = digits === "" ? 0 : parseInt(digits, 10);
        onChange(Number.isFinite(parsed) ? parsed : 0);
      }}
      className={className}
    />
  );
}
