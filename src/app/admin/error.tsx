"use client";

import { ErrorFallback } from "@/components/ui/ErrorFallback";

interface AdminErrorProps {
  error: unknown;
  retry: () => void;
}

export default function AdminError({ error, retry }: AdminErrorProps) {
  return <ErrorFallback error={error} retry={retry} />;
}
