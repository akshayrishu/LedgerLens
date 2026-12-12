"use client";

import { useState, useEffect, useCallback } from "react";
import {
  ReturnPeriodOption,
  getStoredClient,
  setStoredClient,
  getStoredPeriod,
  setStoredPeriod,
} from "./period-utils";

interface UseReturnPeriodOptions {
  initialClient?: string;
  initialPeriod?: string;
  allowCustomPeriod?: boolean;
}

export function useReturnPeriod({
  initialClient = "Alpha CA Firm",
  initialPeriod = "Oct 2026",
  allowCustomPeriod = false,
}: UseReturnPeriodOptions = {}) {
  const [selectedClient, setSelectedClientState] = useState<string>(initialClient);
  const [selectedPeriod, setSelectedPeriodState] = useState<string>(initialPeriod);

  // Sync persisted client & period after mount to avoid SSR hydration mismatch
  useEffect(() => {
    const storedClient = getStoredClient();
    const storedPeriod = getStoredPeriod();
    if (storedClient) {
      setSelectedClientState(storedClient);
    }
    if (storedPeriod) {
      setSelectedPeriodState(storedPeriod);
    }
  }, []);

  const [clients, setClients] = useState<string[]>([initialClient]);
  const [periods, setPeriods] = useState<ReturnPeriodOption[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchPeriods = useCallback(
    async (clientOverride?: string) => {
      const targetClient = clientOverride ?? selectedClient;
      setLoading(true);
      setError(null);

      try {
        const params = new URLSearchParams();
        if (targetClient) params.set("clientName", targetClient);

        const res = await fetch(`/api/return-periods?${params.toString()}`, {
          cache: "no-store",
        });

        if (!res.ok) {
          throw new Error("Failed to load available return periods");
        }

        const data = await res.json();
        const discoveredClients: string[] = data.clients || [initialClient];
        const discoveredPeriods: ReturnPeriodOption[] = data.periods || [];

        setClients(discoveredClients);
        setPeriods(discoveredPeriods);

        // If current selectedClient is not in discoveredClients, fall back to first discovered client
        if (
          discoveredClients.length > 0 &&
          !discoveredClients.includes(targetClient)
        ) {
          const fallbackClient = discoveredClients[0];
          setSelectedClientState(fallbackClient);
          setStoredClient(fallbackClient);
        }

        // Validate selectedPeriod against discovered periods
        if (discoveredPeriods.length > 0) {
          const periodExists = discoveredPeriods.some(
            (p) => p.period === selectedPeriod
          );
          if (!periodExists && !allowCustomPeriod) {
            const fallbackPeriod = discoveredPeriods[0].period;
            setSelectedPeriodState(fallbackPeriod);
            setStoredPeriod(fallbackPeriod);
          }
        }
      } catch (err: any) {
        console.error("useReturnPeriod error:", err);
        setError(err?.message || "Failed to load return periods");
      } finally {
        setLoading(false);
      }
    },
    [selectedClient, selectedPeriod, initialClient, allowCustomPeriod]
  );

  useEffect(() => {
    fetchPeriods();
  }, [selectedClient]);

  const setSelectedClient = useCallback((client: string) => {
    setSelectedClientState(client);
    setStoredClient(client);
  }, []);

  const setSelectedPeriod = useCallback((period: string) => {
    setSelectedPeriodState(period);
    setStoredPeriod(period);
  }, []);

  return {
    selectedClient,
    setSelectedClient,
    selectedPeriod,
    setSelectedPeriod,
    clients,
    periods,
    loading,
    error,
    refreshPeriods: () => fetchPeriods(selectedClient),
  };
}
