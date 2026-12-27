"use client";

import { ErrorFallback } from "@/components/ui/ErrorFallback";

interface AppErrorProps {
  error: unknown;
  retry: () => void;
}

export default function AppError({ error, retry }: AppErrorProps) {
  return <ErrorFallback error={error} retry={retry} />;
}
