"use client";

import { useParams, useRouter } from 'next/navigation';
import { getVerticalConfig, isValidVertical, type VerticalConfig } from '@/config/verticals';

interface UseVerticalResult {
  vertical: string;
  verticalConfig: VerticalConfig | null;
  isValid: boolean;
}

export function useVertical(): UseVerticalResult {
  const params = useParams();
  const router = useRouter();
  
  const vertical = (params?.vertical as string) || 'rv';
  const isValid = isValidVertical(vertical);
  const verticalConfig = getVerticalConfig(vertical);
  
  return {
    vertical,
    verticalConfig,
    isValid,
  };
}
