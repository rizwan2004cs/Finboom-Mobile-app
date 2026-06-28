import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from "react"
import AsyncStorage from "@react-native-async-storage/async-storage"
import { createClient } from "@/supabase/client"
import { CURRENCIES } from "@/lib/constants"

interface ExchangeRates {
  [targetCurrency: string]: number // e.g. { USD: 0.012, EUR: 0.011 } — rates from INR
}

// Fallback rates (fetched 2026-05-11) used when Supabase has no data yet
const FALLBACK_RATES: ExchangeRates = {
  INR: 1,
  USD: 0.010540505,
  EUR: 0.0089653319,
  GBP: 0.0077558458,
  SGD: 0.013380803,
  AED: 0.038709981,
  AUD: 0.014577836,
  CAD: 0.014425999,
  JPY: 1.65653032,
  CHF: 0.0082101551,
}

const RATES_CACHE_KEY = "finboom-exchange-rates"
const CURRENCY_KEY = "finboom-currency"
const API_BASE = process.env.EXPO_PUBLIC_API_BASE_URL ?? ""

interface CurrencyContextValue {
  currency: string
  symbol: string
  setCurrency: (code: string) => void
  convert: (amountInINR: number) => number
  toINR: (amount: number, fromCurrency: string) => number
  formatCurrency: (amount: number) => string
  formatCompact: (amount: number) => string
  refreshRates: () => Promise<void>
  loading: boolean
  lastUpdated: string | null
}

const CurrencyContext = createContext<CurrencyContextValue | null>(null)

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const [currency, setCurrencyState] = useState("INR")
  const [rates, setRates] = useState<ExchangeRates>(FALLBACK_RATES)
  const [loading, setLoading] = useState(true)
  const [lastUpdated, setLastUpdated] = useState<string | null>(null)

  // Load saved currency + cached rates (for offline) on mount
  useEffect(() => {
    AsyncStorage.getItem(CURRENCY_KEY).then((saved) => {
      if (saved) setCurrencyState(saved)
    }).catch(() => {})

    AsyncStorage.getItem(RATES_CACHE_KEY).then((raw) => {
      if (!raw) return
      try {
        const parsed = JSON.parse(raw) as { rates: ExchangeRates; lastUpdated: string | null }
        if (parsed.rates) {
          setRates(parsed.rates)
          setLastUpdated(parsed.lastUpdated ?? null)
        }
      } catch {
        // ignore corrupt cache
      }
    }).catch(() => {})
  }, [])

  // Fetch rates from Supabase, then cache to AsyncStorage for offline use
  const loadRatesFromDB = useCallback(async () => {
    setLoading(true)
    try {
      const supabase = createClient()
      const { data } = await supabase
        .from("exchange_rates")
        .select("target_currency, rate, fetched_at")
        .eq("base_currency", "INR")

      if (data && data.length > 0) {
        const map: ExchangeRates = {}
        let latest = ""
        for (const row of data) {
          map[row.target_currency] = Number(row.rate)
          if (row.fetched_at > latest) latest = row.fetched_at
        }
        map["INR"] = 1
        setRates(map)
        setLastUpdated(latest)
        AsyncStorage.setItem(
          RATES_CACHE_KEY,
          JSON.stringify({ rates: map, lastUpdated: latest })
        ).catch(() => {})
      }
    } catch {
      // offline / network error — keep cached or fallback rates
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadRatesFromDB()
  }, [loadRatesFromDB])

  const refreshRates = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/exchange-rates/refresh`, { method: "POST" })
      if (res.ok) {
        await loadRatesFromDB()
      }
    } catch {
      // Network error or offline — silently ignore
    }
  }, [loadRatesFromDB])

  const setCurrency = useCallback((code: string) => {
    setCurrencyState(code)
    AsyncStorage.setItem(CURRENCY_KEY, code).catch(() => {})
  }, [])

  const rate = rates[currency] || 1

  const convert = useCallback((amountInINR: number) => amountInINR * rate, [rate])

  const toINR = useCallback(
    (amount: number, fromCurrency: string) => {
      const r = rates[fromCurrency]
      return r && r > 0 ? amount / r : amount
    },
    [rates]
  )

  const currencyInfo = CURRENCIES.find((c) => c.code === currency) || CURRENCIES[0]
  const symbol = currencyInfo.symbol

  const formatCompact = useCallback(
    (amount: number) => {
      const converted = amount * rate
      if (currency === "INR") {
        if (converted >= 10000000) return `${symbol}${(converted / 10000000).toFixed(2)} Cr`
        if (converted >= 100000) return `${symbol}${(converted / 100000).toFixed(2)} L`
        if (converted >= 1000) return `${symbol}${(converted / 1000).toFixed(1)}K`
        return `${symbol}${converted.toLocaleString("en-IN")}`
      }
      if (Math.abs(converted) >= 1_000_000_000) return `${symbol}${(converted / 1_000_000_000).toFixed(2)}B`
      if (Math.abs(converted) >= 1_000_000) return `${symbol}${(converted / 1_000_000).toFixed(2)}M`
      if (Math.abs(converted) >= 1_000) return `${symbol}${(converted / 1_000).toFixed(1)}K`
      return `${symbol}${converted.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`
    },
    [rate, currency, symbol]
  )

  const formatCurrency = useCallback(
    (amount: number) => {
      const converted = amount * rate
      if (currency === "INR") {
        return `${symbol}${converted.toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
      }
      return `${symbol}${converted.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`
    },
    [rate, currency, symbol]
  )

  return (
    <CurrencyContext.Provider
      value={{ currency, symbol, setCurrency, convert, toINR, formatCurrency, formatCompact, refreshRates, loading, lastUpdated }}
    >
      {children}
    </CurrencyContext.Provider>
  )
}

export function useCurrency() {
  const ctx = useContext(CurrencyContext)
  if (!ctx) throw new Error("useCurrency must be used within CurrencyProvider")
  return ctx
}
